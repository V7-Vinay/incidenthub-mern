import mongoose from "mongoose";

const projectInvitationSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        email: {
            type: String,
            required: [true, "Invitation email is required"],
            lowercase: true,
            trim: true
        },

        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        tokenHash: {
            type: String,
            required: true,
            unique: true
        },

        expiresAt: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["pending", "accepted", "declined", "revoked", "expired"],
            default: "pending"
        },

        respondedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

projectInvitationSchema.index({ projectId: 1, email: 1, status: 1 });
projectInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const ProjectInvitation = mongoose.model(
    "ProjectInvitation",
    projectInvitationSchema
);

export default ProjectInvitation;
