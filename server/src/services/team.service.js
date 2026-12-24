import Team from "../models/Team.js";
import TeamInvitation from "../models/TeamInvitation.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";

const SAFE_USER_FIELDS = "name email role isActive createdAt";

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds or provisions a Team for an admin (Team Head).
 */
const ensureTeamForHead = async (headUser) => {
    let team = await Team.findOne({ headId: headUser.id });
    if (!team) {
        team = await Team.create({
            name: `${headUser.name.split(" ")[0]}'s Incident Team`,
            headId: headUser.id,
            members: []
        });
    }
    return team;
};

const getMyTeam = async (actor) => {
    if (actor.role === "admin") {
        const team = await ensureTeamForHead(actor);
        const populated = await Team.findById(team._id)
            .populate("headId", SAFE_USER_FIELDS)
            .populate("members", SAFE_USER_FIELDS);
        return { team: populated, isTeamHead: true };
    }

    const team = await Team.findOne({ members: actor.id })
        .populate("headId", SAFE_USER_FIELDS)
        .populate("members", SAFE_USER_FIELDS);

    return { team: team || null, isTeamHead: false };
};

const getAvailableUsers = async (actor, queryParams) => {
    const team = await ensureTeamForHead(actor);

    const search = queryParams.search?.trim() || "";
    const membershipFilter = queryParams.membership || "all";
    const invitationFilter = queryParams.invitationStatus || "all";
    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 10;

    const excludedIds = [actor.id, ...team.members.map((m) => m.toString())];

    const userFilter = {
        _id: { $nin: excludedIds },
        isActive: true
    };

    if (search) {
        const regex = new RegExp(escapeRegex(search), "i");
        userFilter.$or = [{ name: regex }, { email: regex }];
    }

    const [candidateUsers, otherTeams, teamInvitations] = await Promise.all([
        User.find(userFilter)
            .select(SAFE_USER_FIELDS)
            .sort({ name: 1 }),
        Team.find({ _id: { $ne: team._id } }).select("name headId members"),
        TeamInvitation.find({
            teamId: team._id,
            status: { $in: ["pending", "declined", "accepted"] }
        }).sort({ createdAt: -1 })
    ]);

    const otherTeamByUserId = new Map();
    for (const other of otherTeams) {
        if (other.headId) {
            otherTeamByUserId.set(other.headId.toString(), other.name);
        }
        for (const memberId of other.members || []) {
            otherTeamByUserId.set(memberId.toString(), other.name);
        }
    }

    const latestInvitationByUserId = new Map();
    for (const inv of teamInvitations) {
        const uid = inv.invitedUser.toString();
        if (!latestInvitationByUserId.has(uid)) {
            latestInvitationByUserId.set(uid, inv);
        }
    }

    let enriched = candidateUsers.map((u) => {
        const uid = u._id.toString();
        const otherTeamName = otherTeamByUserId.get(uid) || null;
        const latestInv = latestInvitationByUserId.get(uid) || null;
        const invitationStatus = latestInv ? latestInv.status : "none";

        return {
            id: uid,
            name: u.name,
            email: u.email,
            role: u.role,
            teamMembership: {
                inCurrentTeam: false,
                otherTeamName
            },
            invitationStatus,
            pendingInvitationId:
                invitationStatus === "pending" ? latestInv._id.toString() : null
        };
    });

    if (membershipFilter === "no_team") {
        enriched = enriched.filter((u) => !u.teamMembership.otherTeamName);
    } else if (membershipFilter === "in_other_team") {
        enriched = enriched.filter((u) => Boolean(u.teamMembership.otherTeamName));
    }

    if (invitationFilter !== "all") {
        enriched = enriched.filter((u) => u.invitationStatus === invitationFilter);
    }

    const total = enriched.length;
    const totalPages = Math.ceil(total / limit) || 0;
    const start = (page - 1) * limit;
    const paginated = enriched.slice(start, start + limit);

    return {
        users: paginated,
        pagination: {
            page,
            limit,
            total,
            totalPages
        }
    };
};

const sendInvitation = async (actor, targetUserId) => {
    if (targetUserId === actor.id) {
        throw new AppError("You cannot invite yourself to your own team", 400);
    }

    const team = await ensureTeamForHead(actor);

    const targetUser = await User.findById(targetUserId).select(SAFE_USER_FIELDS);
    if (!targetUser) {
        throw new AppError("Target user not found", 404);
    }
    if (!targetUser.isActive) {
        throw new AppError("Cannot invite an inactive user", 400);
    }

    const isAlreadyMember = team.members.some(
        (m) => m.toString() === targetUser._id.toString()
    );
    if (isAlreadyMember) {
        throw new AppError("User is already a member of your team", 409);
    }

    const existingPending = await TeamInvitation.findOne({
        teamId: team._id,
        invitedUser: targetUser._id,
        status: "pending"
    });
    if (existingPending) {
        throw new AppError(
            "A pending invitation already exists for this user",
            409
        );
    }

    const invitation = await TeamInvitation.create({
        teamId: team._id,
        invitedBy: actor.id,
        invitedUser: targetUser._id,
        invitedEmail: targetUser.email,
        status: "pending"
    });

    return TeamInvitation.findById(invitation._id)
        .populate("invitedUser", SAFE_USER_FIELDS)
        .populate("invitedBy", SAFE_USER_FIELDS)
        .populate("teamId", "name");
};

const listPendingInvitations = async (actor) => {
    const team = await ensureTeamForHead(actor);

    return TeamInvitation.find({
        teamId: team._id,
        status: "pending"
    })
        .sort({ createdAt: -1 })
        .populate("invitedUser", SAFE_USER_FIELDS)
        .populate("invitedBy", SAFE_USER_FIELDS);
};

const cancelInvitation = async (actor, invitationId) => {
    const team = await ensureTeamForHead(actor);

    const invitation = await TeamInvitation.findOne({
        _id: invitationId,
        teamId: team._id
    });

    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.status !== "pending") {
        throw new AppError("Only pending invitations can be cancelled", 400);
    }

    invitation.status = "cancelled";
    invitation.respondedAt = new Date();
    await invitation.save();
};

const removeMember = async (actor, memberId) => {
    const team = await ensureTeamForHead(actor);

    const exists = team.members.some((m) => m.toString() === memberId);
    if (!exists) {
        throw new AppError("User is not a member of your team", 404);
    }

    team.members = team.members.filter((m) => m.toString() !== memberId);
    await team.save();

    return Team.findById(team._id)
        .populate("headId", SAFE_USER_FIELDS)
        .populate("members", SAFE_USER_FIELDS);
};

const listIncomingInvitations = async (actor) =>
    TeamInvitation.find({
        invitedUser: actor.id,
        status: "pending"
    })
        .sort({ createdAt: -1 })
        .populate("teamId", "name")
        .populate("invitedBy", SAFE_USER_FIELDS);

const respondToInvitation = async (actor, invitationId, action) => {
    const invitation = await TeamInvitation.findById(invitationId);
    if (!invitation) {
        throw new AppError("Invitation not found", 404);
    }

    if (invitation.invitedUser.toString() !== actor.id) {
        throw new AppError(
            "You do not have permission to respond to this invitation",
            403
        );
    }

    if (invitation.status !== "pending") {
        throw new AppError("Invitation has already been processed", 400);
    }

    if (action === "accept") {
        await Team.updateOne(
            { _id: invitation.teamId },
            { $addToSet: { members: actor.id } }
        );
        invitation.status = "accepted";
    } else {
        invitation.status = "declined";
    }

    invitation.respondedAt = new Date();
    await invitation.save();

    return TeamInvitation.findById(invitation._id)
        .populate("teamId", "name")
        .populate("invitedBy", SAFE_USER_FIELDS);
};

export {
    getMyTeam,
    getAvailableUsers,
    sendInvitation,
    listPendingInvitations,
    cancelInvitation,
    removeMember,
    listIncomingInvitations,
    respondToInvitation
};
