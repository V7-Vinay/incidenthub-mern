
import mongoose from "mongoose";

const incidentSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: [true, "Project ID is required"]
        },

        title: {
            type: String,
            required: [true, "Title is required"],
            trim: true,
            minlength: [1, "Title cannot be empty"],
            maxlength: [200, "Title cannot exceed 200 characters"]
        },

        description: {
            type: String,
            required: [true, "Description is required"],
            trim: true,
            minlength: [1, "Description cannot be empty"],
            maxlength: [5000, "Description cannot exceed 5000 characters"]
        },

        severity: {
            type: String,
            enum: ["critical", "high", "medium", "low"],
            required: true
        },

        status: {
            type: String,
            enum: ["open", "in_progress", "resolved", "closed"],
            required: true,
            default: "open"
        },

        category: {
            type: String,
            enum: [
                "infrastructure",
                "application",
                "database",
                "network",
                "security",
                "other"
            ],
            required: true
        },

        affectedService: {
            type: String,
            required: [true, "Affected service is required"],
            trim: true,
            minlength: [1, "Affected service cannot be empty"],
            maxlength: [150, "Affected service cannot exceed 150 characters"]
        },

        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        assignedTo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        resolvedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Indexes
incidentSchema.index({
    projectId: 1,
    status: 1,
    severity: 1,
    createdAt: -1
});
incidentSchema.index({ projectId: 1, createdAt: -1 });
incidentSchema.index({ projectId: 1, assignedTo: 1 });
incidentSchema.index({
    status: 1,
    severity: 1,
    createdAt: -1
});

incidentSchema.index({ assignedTo: 1 });
incidentSchema.index({ reportedBy: 1 });
incidentSchema.index({ createdAt: -1 });

const Incident = mongoose.model("Incident", incidentSchema);

export default Incident;