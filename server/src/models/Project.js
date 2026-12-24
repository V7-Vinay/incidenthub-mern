import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Project name is required"],
            trim: true,
            minlength: [1, "Project name cannot be empty"],
            maxlength: [120, "Project name cannot exceed 120 characters"]
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: [2000, "Project description cannot exceed 2000 characters"]
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Organization",
            default: null
        },

        isArchived: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

projectSchema.index({ createdBy: 1 });
projectSchema.index({ isArchived: 1, createdAt: -1 });

const Project = mongoose.model("Project", projectSchema);

export default Project;
