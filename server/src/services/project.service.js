import crypto from "crypto";
import mongoose from "mongoose";
import Project from "../models/Project.js";
import ProjectMember from "../models/ProjectMember.js";
import ProjectInvitation from "../models/ProjectInvitation.js";
import OrganizationMember from "../models/OrganizationMember.js";
import Incident from "../models/Incident.js";
import Activity from "../models/Activity.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { hashToken } from "../utils/token.utils.js";
import { runInOptionalTransaction } from "../utils/transaction.utils.js";
import { env } from "../config/env.js";

const SAFE_USER_FIELDS = "name email role isActive";
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Verifies the project exists and the actor holds a ProjectMember record.
 * Organization-level roles do not silently bypass project membership.
 */
const assertProjectAccess = async (projectId, actor) => {
    const project = await Project.findById(projectId);
    if (!project) {
        throw new AppError("Project not found", 404);
    }

    const membership = await ProjectMember.findOne({
        projectId: project._id,
        userId: actor.id
    });

    if (!membership) {
        throw new AppError("You do not have access to this project", 403);
    }

    return { project, membership };
};

/**
 * Verifies the actor holds the project_head role in the target project.
 */
const assertProjectHead = async (projectId, actor) => {
    const { project, membership } = await assertProjectAccess(projectId, actor);

    if (membership.role === "project_head") {
        return { project, membership };
    }

    throw new AppError(
        "Only the project head can perform this action",
        403
    );
};

/**
 * Returns all Project IDs the user belongs to via ProjectMember.
 */
const getAccessibleProjectIds = async (userId) => {
    const memberships = await ProjectMember.find({ userId }).select("projectId");
    return memberships.map((m) => m.projectId);
};

const createProject = async (
    { name, description = "", organizationId = null },
    actor
) => {
    let resolvedOrgId = null;

    if (organizationId) {
        const orgMembership = await OrganizationMember.findOne({
            organizationId,
            userId: actor.id
        });
        if (!orgMembership) {
            throw new AppError(
                "You do not belong to the specified organization",
                403
            );
        }
        resolvedOrgId = organizationId;
    } else {
        const actorOrgMembership = await OrganizationMember.findOne({
            userId: actor.id
        });
        if (actorOrgMembership) {
            resolvedOrgId = actorOrgMembership.organizationId;
        }
    }

    const createdProject = await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        const [project] = await Project.create(
            [
                {
                    name,
                    description,
                    createdBy: actor.id,
                    organizationId: resolvedOrgId
                }
            ],
            opts
        );

        await ProjectMember.create(
            [
                {
                    projectId: project._id,
                    userId: actor.id,
                    role: "project_head"
                }
            ],
            opts
        );

        return project;
    });

    return getProjectById(createdProject._id, actor);
};

const listProjects = async (actor) => {
    const memberships = await ProjectMember.find({ userId: actor.id });
    const roleByProjectId = new Map(
        memberships.map((m) => [m.projectId.toString(), m.role])
    );

    const projectIds = memberships.map((m) => m.projectId);
    if (projectIds.length === 0) {
        return [];
    }

    const projects = await Project.find({ _id: { $in: projectIds } })
        .sort({ isArchived: 1, createdAt: -1 })
        .populate("createdBy", SAFE_USER_FIELDS);

    const [memberCounts, incidentCounts] = await Promise.all([
        ProjectMember.aggregate([
            { $match: { projectId: { $in: projectIds } } },
            { $group: { _id: "$projectId", count: { $sum: 1 } } }
        ]),
        Incident.aggregate([
            { $match: { projectId: { $in: projectIds } } },
            { $group: { _id: "$projectId", count: { $sum: 1 } } }
        ])
    ]);

    const memberCountMap = new Map(
        memberCounts.map((c) => [c._id.toString(), c.count])
    );
    const incidentCountMap = new Map(
        incidentCounts.map((c) => [c._id.toString(), c.count])
    );

    return projects.map((p) => {
        const pid = p._id.toString();
        return {
            ...p.toObject(),
            myRole: roleByProjectId.get(pid) || "member",
            memberCount: memberCountMap.get(pid) || 0,
            incidentCount: incidentCountMap.get(pid) || 0
        };
    });
};

const getProjectById = async (projectId, actor) => {
    const { project, membership } = await assertProjectAccess(projectId, actor);

    const populatedProject = await Project.findById(project._id).populate(
        "createdBy",
        SAFE_USER_FIELDS
    );

    const members = await ProjectMember.find({ projectId: project._id })
        .sort({ role: -1, joinedAt: 1 })
        .populate("userId", SAFE_USER_FIELDS);

    const [recentIncidents, incidentCount] = await Promise.all([
        Incident.find({ projectId: project._id })
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("reportedBy", SAFE_USER_FIELDS)
            .populate("assignedTo", SAFE_USER_FIELDS),
        Incident.countDocuments({ projectId: project._id })
    ]);

    const recentIncidentIds = recentIncidents.map((i) => i._id);
    const recentActivity =
        recentIncidentIds.length > 0
            ? await Activity.find({ incidentId: { $in: recentIncidentIds } })
                  .sort({ createdAt: -1 })
                  .limit(10)
                  .populate("performedBy", SAFE_USER_FIELDS)
            : [];

    return {
        project: {
            ...populatedProject.toObject(),
            myRole: membership.role,
            memberCount: members.length,
            incidentCount
        },
        members: members.map((m) => ({
            id: m._id.toString(),
            user: m.userId,
            role: m.role,
            joinedAt: m.joinedAt
        })),
        recentIncidents,
        recentActivity
    };
};

const updateProject = async (projectId, payload, actor) => {
    const { project } = await assertProjectHead(projectId, actor);

    if (payload.name === undefined && payload.description === undefined) {
        throw new AppError("No valid project update fields provided", 400);
    }

    if (payload.name !== undefined) {
        project.name = payload.name;
    }
    if (payload.description !== undefined) {
        project.description = payload.description;
    }

    await project.save();
    return getProjectById(project._id, actor);
};

const archiveProject = async (projectId, actor) => {
    const { project } = await assertProjectHead(projectId, actor);

    if (project.isArchived) {
        throw new AppError("Project is already archived", 400);
    }

    project.isArchived = true;
    await project.save();

    return Project.findById(project._id).populate("createdBy", SAFE_USER_FIELDS);
};

const createInvitation = async (projectId, { email, userId }, actor) => {
    const { project } = await assertProjectHead(projectId, actor);

    if (project.isArchived) {
        throw new AppError(
            "Cannot invite members to an archived project",
            400
        );
    }

    let normalizedEmail = email?.trim().toLowerCase() || "";
    let existingUser = null;

    if (userId) {
        existingUser = await User.findById(userId).select(SAFE_USER_FIELDS);
        if (!existingUser) {
            throw new AppError("Target user not found", 404);
        }
        if (!existingUser.isActive) {
            throw new AppError("Cannot invite an inactive user", 400);
        }
        normalizedEmail = existingUser.email.toLowerCase();
    } else if (normalizedEmail) {
        existingUser = await User.findOne({ email: normalizedEmail });
    }

    if (project.organizationId) {
        if (!existingUser) {
            throw new AppError(
                "User does not belong to this project's organization",
                403
            );
        }
        const orgMember = await OrganizationMember.findOne({
            organizationId: project.organizationId,
            userId: existingUser._id
        });
        if (!orgMember) {
            throw new AppError(
                "User does not belong to this project's organization",
                403
            );
        }
    }

    if (existingUser) {
        const existingMember = await ProjectMember.findOne({
            projectId: project._id,
            userId: existingUser._id
        });
        if (existingMember) {
            throw new AppError(
                "User is already a member of this project",
                409
            );
        }
    }

    const existingPending = await ProjectInvitation.findOne({
        projectId: project._id,
        email: normalizedEmail,
        status: "pending",
        expiresAt: { $gt: new Date() }
    });

    if (existingPending) {
        throw new AppError(
            "A pending invitation already exists for this email",
            409
        );
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

    const invitation = await ProjectInvitation.create({
        projectId: project._id,
        email: normalizedEmail,
        invitedBy: actor.id,
        tokenHash,
        expiresAt,
        status: "pending"
    });

    const invitationUrl = `${env.clientUrl}/invitations/${rawToken}`;

    return {
        invitation: {
            id: invitation._id.toString(),
            projectId: project._id.toString(),
            email: invitation.email,
            status: invitation.status,
            expiresAt: invitation.expiresAt,
            createdAt: invitation.createdAt
        },
        invitationUrl
    };
};

const listProjectInvitations = async (projectId, actor) => {
    await assertProjectHead(projectId, actor);

    const invitations = await ProjectInvitation.find({
        projectId,
        status: "pending",
        expiresAt: { $gt: new Date() }
    })
        .select("-tokenHash")
        .sort({ createdAt: -1 })
        .populate("invitedBy", SAFE_USER_FIELDS);

    return invitations;
};

const revokeInvitation = async (projectId, invitationId, actor) => {
    await assertProjectHead(projectId, actor);

    const invitation = await ProjectInvitation.findOne({
        _id: invitationId,
        projectId
    });

    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.status !== "pending") {
        throw new AppError("Only pending invitations can be revoked", 400);
    }

    invitation.status = "revoked";
    invitation.respondedAt = new Date();
    await invitation.save();
};

const removeProjectMember = async (projectId, targetUserId, actor) => {
    const { project } = await assertProjectHead(projectId, actor);

    if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
        throw new AppError("Invalid userId format", 400);
    }

    const membership = await ProjectMember.findOne({
        projectId: project._id,
        userId: targetUserId
    });

    if (!membership) {
        throw new AppError("User is not a member of this project", 404);
    }

    if (membership.role === "project_head") {
        const headCount = await ProjectMember.countDocuments({
            projectId: project._id,
            role: "project_head"
        });
        if (headCount <= 1) {
            throw new AppError("Cannot remove the final project head", 400);
        }
    }

    await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};

        const activeIncidents = await Incident.find(
            {
                projectId: project._id,
                assignedTo: targetUserId,
                status: { $in: ["open", "in_progress"] }
            },
            "_id",
            opts
        );

        if (activeIncidents.length > 0) {
            const activeIds = activeIncidents.map((inc) => inc._id);

            await Incident.updateMany(
                { _id: { $in: activeIds } },
                { $set: { assignedTo: null } },
                opts
            );

            await Activity.insertMany(
                activeIds.map((incidentId) => ({
                    incidentId,
                    performedBy: actor.id,
                    action: "ENGINEER_ASSIGNED",
                    description: "Unassigned because member was removed from project",
                    metadata: {
                        projectId: project._id.toString(),
                        from: targetUserId.toString(),
                        to: null,
                        reason: "member_removed"
                    }
                })),
                opts
            );
        }

        await ProjectMember.deleteOne({ _id: membership._id }, opts);
    });
};

const validateInvitationToken = async (rawToken) => {
    const tokenHash = hashToken(rawToken);

    const invitation = await ProjectInvitation.findOne({ tokenHash })
        .select("-tokenHash")
        .populate("projectId", "name description isArchived")
        .populate("invitedBy", SAFE_USER_FIELDS);

    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.status === "pending" && invitation.expiresAt <= new Date()) {
        invitation.status = "expired";
        await invitation.save();
        throw new AppError("Invitation has expired", 410);
    }

    if (invitation.status !== "pending") {
        throw new AppError(
            `Invitation is no longer valid (status: ${invitation.status})`,
            invitation.status === "expired" ? 410 : 400
        );
    }

    if (!invitation.projectId || invitation.projectId.isArchived) {
        throw new AppError("Target project is archived or unavailable", 400);
    }

    return invitation;
};

const acceptInvitationToken = async (rawToken, actor) => {
    const tokenHash = hashToken(rawToken);

    const invitation = await ProjectInvitation.findOne({ tokenHash });
    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.status === "pending" && invitation.expiresAt <= new Date()) {
        invitation.status = "expired";
        await invitation.save();
        throw new AppError("Invitation has expired", 410);
    }

    if (invitation.status !== "pending") {
        throw new AppError(
            `Invitation is no longer valid (status: ${invitation.status})`,
            invitation.status === "expired" ? 410 : 400
        );
    }

    if (actor.email.toLowerCase() !== invitation.email.toLowerCase()) {
        throw new AppError(
            "This invitation was issued for a different email address",
            403
        );
    }

    const project = await Project.findById(invitation.projectId);
    if (!project || project.isArchived) {
        throw new AppError("Target project is archived or unavailable", 400);
    }

    if (project.organizationId) {
        const orgMember = await OrganizationMember.findOne({
            organizationId: project.organizationId,
            userId: actor.id
        });
        if (!orgMember) {
            throw new AppError(
                "You do not belong to this project's organization",
                403
            );
        }
    }

    await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};

        const claimedInvitation = await ProjectInvitation.findOneAndUpdate(
            { _id: invitation._id, status: "pending" },
            { $set: { status: "accepted", respondedAt: new Date() } },
            { returnDocument: "after", ...opts }
        );

        if (!claimedInvitation) {
            throw new AppError("Invitation has already been processed", 400);
        }

        const existingMember = await ProjectMember.findOne(
            { projectId: project._id, userId: actor.id },
            null,
            opts
        );

        if (!existingMember) {
            await ProjectMember.create(
                [
                    {
                        projectId: project._id,
                        userId: actor.id,
                        role: "member"
                    }
                ],
                opts
            );
        }
    });

    return getProjectById(project._id, actor);
};

const getAvailableProjectUsers = async (projectId, queryParams, actor) => {
    const { project } = await assertProjectHead(projectId, actor);

    const search = queryParams.search?.trim() || "";
    const invitationFilter = queryParams.invitationStatus || "all";
    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 8;

    const currentMembers = await ProjectMember.find({ projectId }).select(
        "userId"
    );
    const excludedUserIds = currentMembers.map((m) => m.userId);

    const userFilter = {
        _id: { $nin: excludedUserIds },
        isActive: true
    };

    if (project.organizationId) {
        const orgMembers = await OrganizationMember.find({
            organizationId: project.organizationId
        }).select("userId");
        const orgUserIds = orgMembers.map((m) => m.userId);
        userFilter._id = { $in: orgUserIds, $nin: excludedUserIds };
    }

    if (search) {
        const regex = new RegExp(escapeRegex(search), "i");
        userFilter.$or = [{ name: regex }, { email: regex }];
    }

    const [candidateUsers, projectInvitations] = await Promise.all([
        User.find(userFilter).select(SAFE_USER_FIELDS).sort({ name: 1 }),
        ProjectInvitation.find({
            projectId,
            status: { $in: ["pending", "declined", "accepted"] }
        }).sort({ createdAt: -1 })
    ]);

    const latestInvByEmail = new Map();
    for (const inv of projectInvitations) {
        const key = inv.email.toLowerCase();
        if (!latestInvByEmail.has(key)) {
            latestInvByEmail.set(key, inv);
        }
    }

    let enriched = candidateUsers.map((u) => {
        const latestInv = latestInvByEmail.get(u.email.toLowerCase()) || null;
        let invitationStatus = latestInv ? latestInv.status : "none";
        if (
            invitationStatus === "pending" &&
            latestInv.expiresAt <= new Date()
        ) {
            invitationStatus = "none";
        }
        return {
            id: u._id.toString(),
            name: u.name,
            email: u.email,
            role: u.role,
            invitationStatus,
            pendingInvitationId:
                invitationStatus === "pending" ? latestInv._id.toString() : null
        };
    });

    if (invitationFilter !== "all") {
        enriched = enriched.filter((u) => u.invitationStatus === invitationFilter);
    }

    const total = enriched.length;
    const totalPages = Math.ceil(total / limit) || 0;
    const start = (page - 1) * limit;

    return {
        users: enriched.slice(start, start + limit),
        pagination: {
            page,
            limit,
            total,
            totalPages
        }
    };
};

const listIncomingProjectInvitations = async (actor) =>
    ProjectInvitation.find({
        email: actor.email.toLowerCase(),
        status: "pending",
        expiresAt: { $gt: new Date() }
    })
        .select("-tokenHash")
        .sort({ createdAt: -1 })
        .populate("projectId", "name description isArchived")
        .populate("invitedBy", SAFE_USER_FIELDS);

const respondToProjectInvitationById = async (invitationId, action, actor) => {
    const invitation = await ProjectInvitation.findById(invitationId);
    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.email.toLowerCase() !== actor.email.toLowerCase()) {
        throw new AppError(
            "This invitation was issued for a different email address",
            403
        );
    }

    if (invitation.status === "pending" && invitation.expiresAt <= new Date()) {
        invitation.status = "expired";
        await invitation.save();
        throw new AppError("Invitation has expired", 410);
    }

    if (invitation.status !== "pending") {
        throw new AppError("Invitation has already been processed", 400);
    }

    const project = await Project.findById(invitation.projectId);
    if (!project || project.isArchived) {
        throw new AppError("Target project is archived or unavailable", 400);
    }

    if (project.organizationId) {
        const orgMember = await OrganizationMember.findOne({
            organizationId: project.organizationId,
            userId: actor.id
        });
        if (!orgMember) {
            throw new AppError(
                "You do not belong to this project's organization",
                403
            );
        }
    }

    let finalStatus;
    if (action === "accept") {
        await runInOptionalTransaction(async (session) => {
            const opts = session ? { session } : {};

            const claimedInvitation = await ProjectInvitation.findOneAndUpdate(
                { _id: invitation._id, status: "pending" },
                { $set: { status: "accepted", respondedAt: new Date() } },
                { returnDocument: "after", ...opts }
            );

            if (!claimedInvitation) {
                throw new AppError("Invitation has already been processed", 400);
            }

            const existing = await ProjectMember.findOne(
                { projectId: project._id, userId: actor.id },
                null,
                opts
            );
            if (!existing) {
                await ProjectMember.create(
                    [
                        {
                            projectId: project._id,
                            userId: actor.id,
                            role: "member"
                        }
                    ],
                    opts
                );
            }
            finalStatus = claimedInvitation.status;
        });
    } else {
        const claimedInvitation = await ProjectInvitation.findOneAndUpdate(
            { _id: invitation._id, status: "pending" },
            { $set: { status: "declined", respondedAt: new Date() } },
            { returnDocument: "after" }
        );
        if (!claimedInvitation) {
            throw new AppError("Invitation has already been processed", 400);
        }
        finalStatus = claimedInvitation.status;
    }

    return {
        status: finalStatus,
        projectId: project._id.toString()
    };
};

export {
    assertProjectAccess,
    assertProjectHead,
    getAccessibleProjectIds,
    createProject,
    listProjects,
    getProjectById,
    updateProject,
    archiveProject,
    createInvitation,
    listProjectInvitations,
    revokeInvitation,
    removeProjectMember,
    validateInvitationToken,
    acceptInvitationToken,
    getAvailableProjectUsers,
    listIncomingProjectInvitations,
    respondToProjectInvitationById
};
