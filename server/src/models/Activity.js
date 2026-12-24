import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
    {
        incidentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Incident",
            required: true
        },

        performedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        action: {
            type: String,
            enum: [
                "INCIDENT_CREATED",
                "INCIDENT_UPDATED",
                "STATUS_CHANGED",
                "SEVERITY_CHANGED",
                "ENGINEER_ASSIGNED",
                "COMMENT_ADDED",
                "INCIDENT_RESOLVED",
                "INCIDENT_CLOSED"
            ],
            required: true
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        }
    },
    {
        timestamps: true
    }
);

// Index
activitySchema.index({
    incidentId: 1,
    createdAt: -1
});

const Activity = mongoose.model("Activity", activitySchema);

export default Activity;