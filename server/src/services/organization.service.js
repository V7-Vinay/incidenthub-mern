import Organization from "../models/Organization.js";
import OrganizationMember from "../models/OrganizationMember.js";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { runInOptionalTransaction } from "../utils/transaction.utils.js";

const createOrganization = async ({ name }, actor) => {
    const org = await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        const [created] = await Organization.create(
            [{ name, createdBy: actor.id }],
            opts
        );
        await OrganizationMember.create(
            [
                {
                    organizationId: created._id,
                    userId: actor.id,
                    role: "admin"
                }
            ],
            opts
        );
        return created;
    });

    return org;
};

const listMyOrganizations = async (actor) => {
    const memberships = await OrganizationMember.find({
        userId: actor.id
    }).populate("organizationId", "name createdBy createdAt");

    return memberships
        .filter((m) => Boolean(m.organizationId))
        .map((m) => ({
            ...m.organizationId.toObject(),
            myRole: m.role
        }));
};

const addOrganizationMember = async (organizationId, { email, userId }, actor) => {
    const org = await Organization.findById(organizationId);
    if (!org) {
        throw new AppError("Organization not found", 404);
    }

    const actorMembership = await OrganizationMember.findOne({
        organizationId: org._id,
        userId: actor.id
    });
    if (!actorMembership || actorMembership.role !== "admin") {
        throw new AppError(
            "Only an organization admin can add organization members",
            403
        );
    }

    const targetUser = userId
        ? await User.findById(userId).select("name email role isActive")
        : await User.findOne({ email: email.trim().toLowerCase() }).select(
              "name email role isActive"
          );

    if (!targetUser || !targetUser.isActive) {
        throw new AppError("Active target user not found", 404);
    }

    const existing = await OrganizationMember.findOne({
        organizationId: org._id,
        userId: targetUser._id
    });
    if (existing) {
        throw new AppError(
            "User is already a member of this organization",
            409
        );
    }

    const membership = await OrganizationMember.create({
        organizationId: org._id,
        userId: targetUser._id,
        role: "member"
    });

    return membership;
};

export {
    createOrganization,
    listMyOrganizations,
    addOrganizationMember
};
