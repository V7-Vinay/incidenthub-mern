const mongoose = require("mongoose");

const connectDB = async () => {
    const mongoUri = process.env.MONGODB_URI?.trim();
    const dbName = process.env.MONGODB_DB_NAME?.trim();

    if (!mongoUri) {
        throw new Error(
            "Missing required environment variable: MONGODB_URI"
        );
    }

    if (!dbName) {
        throw new Error(
            "Missing required environment variable: MONGODB_DB_NAME"
        );
    }

    try {
        await mongoose.connect(mongoUri, {
            dbName
        });

        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;