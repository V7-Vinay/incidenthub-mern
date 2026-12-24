import mongoose from "mongoose";

const organizationMemberSchema = new mongoose.Schema(
    {
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Organization",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        role: {
            type: String,
            enum: ["admin", "member"],
            required: true,
            default: "member"
        },

        joinedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

organizationMemberSchema.index(
    { organizationId: 1, userId: 1 },
    { unique: true }
);
organizationMemberSchema.index({ userId: 1 });

const OrganizationMember = mongoose.model(
    "OrganizationMember",
    organizationMemberSchema
);

export default OrganizationMember;
