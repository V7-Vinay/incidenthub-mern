import mongoose from "mongoose";

const teamInvitationSchema = new mongoose.Schema(
    {
        teamId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Team",
            required: true
        },

        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        invitedUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        invitedEmail: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },

        status: {
            type: String,
            enum: ["pending", "accepted", "declined", "cancelled"],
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

teamInvitationSchema.index({ teamId: 1, invitedUser: 1, status: 1 });
teamInvitationSchema.index({ invitedUser: 1, status: 1 });

const TeamInvitation = mongoose.model("TeamInvitation", teamInvitationSchema);

export default TeamInvitation;
