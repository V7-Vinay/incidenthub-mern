const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = require("../src/config/database");

describe("Database Configuration", () => {
    const originalUri = process.env.MONGODB_URI;
    const originalDbName = process.env.MONGODB_DB_NAME;

    afterEach(async () => {
        process.env.MONGODB_URI = originalUri;
        if (originalDbName === undefined) {
            delete process.env.MONGODB_DB_NAME;
        } else {
            process.env.MONGODB_DB_NAME = originalDbName;
        }

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    });

    test("throws descriptive error when MONGODB_URI is missing or empty", async () => {
        delete process.env.MONGODB_URI;
        process.env.MONGODB_DB_NAME = "incidenthub";

        await expect(connectDB()).rejects.toThrow(
            "Missing required environment variable: MONGODB_URI"
        );

        process.env.MONGODB_URI = "   ";
        await expect(connectDB()).rejects.toThrow(
            "Missing required environment variable: MONGODB_URI"
        );
    });

    test("throws descriptive error when MONGODB_DB_NAME is missing or empty", async () => {
        process.env.MONGODB_URI = originalUri;
        delete process.env.MONGODB_DB_NAME;

        await expect(connectDB()).rejects.toThrow(
            "Missing required environment variable: MONGODB_DB_NAME"
        );

        process.env.MONGODB_DB_NAME = "   ";
        await expect(connectDB()).rejects.toThrow(
            "Missing required environment variable: MONGODB_DB_NAME"
        );
    });

    test("connects successfully to the database specified by MONGODB_DB_NAME", async () => {
        const targetDbName = originalDbName || "incidenthub";
        process.env.MONGODB_URI = originalUri;
        process.env.MONGODB_DB_NAME = targetDbName;

        await connectDB();

        expect(mongoose.connection.readyState).toBe(1);
        expect(mongoose.connection.name).toBe(targetDbName);
    });
});
