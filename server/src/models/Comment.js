const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema(
    {
        incidentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Incident",
            required: true
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 2000
        }
    },
    {
        timestamps: true
    }
);

// Index
commentSchema.index({
    incidentId: 1,
    createdAt: -1
});

const Comment = mongoose.model("Comment", commentSchema);

module.exports = Comment;