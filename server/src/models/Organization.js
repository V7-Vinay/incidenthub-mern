import mongoose from "mongoose";

const organizationSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, "Organization name is required"],
            trim: true,
            minlength: [1, "Organization name cannot be empty"],
            maxlength: [120, "Organization name cannot exceed 120 characters"]
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

organizationSchema.index({ createdBy: 1 });

const Organization = mongoose.model("Organization", organizationSchema);

export default Organization;
