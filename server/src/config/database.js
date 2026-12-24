import mongoose from "mongoose";
import { env } from "./env.js";

/**
 * Establishes the Mongoose connection with bounded selection and connect timeouts.
 * Propagates connection errors to the caller so the lifecycle controller can handle shutdown.
 */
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
            dbName,
            serverSelectionTimeoutMS: env.mongoServerSelectionTimeoutMs,
            connectTimeoutMS: env.mongoConnectTimeoutMs
        });

        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        throw error;
    }
};

export default connectDB;
