import mongoose from "mongoose";

const refreshTokenSessionSchema = new mongoose.Schema(
    {
        userId: {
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

        isRevoked: {
            type: Boolean,
            default: false
        },

        revokedAt: {
            type: Date,
            default: null
        },

        replacedByTokenHash: {
            type: String,
            default: null
        }
    },
    {
        timestamps: true
    }
);

refreshTokenSessionSchema.index({ userId: 1 });
refreshTokenSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RefreshTokenSession = mongoose.model(
    "RefreshTokenSession",
    refreshTokenSessionSchema
);

export default RefreshTokenSession;
