import { jest, describe, test, expect, afterEach } from "@jest/globals";
import mongoose from "mongoose";
import dotenv from "dotenv";
import connectDB from "../src/config/database.js";
import { getTestDatabaseConfig } from "./helpers/testDbConfig.js";

dotenv.config();

const restoreEnvVar = (key, originalValue) => {
    if (originalValue === undefined) {
        delete process.env[key];
    } else {
        process.env[key] = originalValue;
    }
};

describe("Database Configuration", () => {
    const originalUri = process.env.MONGODB_URI;
    const originalDbName = process.env.MONGODB_DB_NAME;
    const originalTestUri = process.env.MONGODB_TEST_URI;
    const originalTestDbName = process.env.MONGODB_TEST_DB_NAME;

    afterEach(async () => {
        restoreEnvVar("MONGODB_URI", originalUri);
        restoreEnvVar("MONGODB_DB_NAME", originalDbName);
        restoreEnvVar("MONGODB_TEST_URI", originalTestUri);
        restoreEnvVar("MONGODB_TEST_DB_NAME", originalTestDbName);
        jest.restoreAllMocks();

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

    test("connects successfully to the isolated test database specified by MONGODB_TEST_URI", async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        process.env.MONGODB_URI = testUri;
        process.env.MONGODB_DB_NAME = testDbName;

        await connectDB();

        expect(mongoose.connection.readyState).toBe(1);
        expect(mongoose.connection.name).toBe(testDbName);
    });

    test("fails safely when MONGODB_TEST_URI is missing or targets a non-test database", () => {
        delete process.env.MONGODB_TEST_URI;
        expect(() => getTestDatabaseConfig()).toThrow(
            "Missing required environment variable: MONGODB_TEST_URI"
        );

        process.env.MONGODB_TEST_URI = "mongodb://localhost:27017";
        process.env.MONGODB_DB_NAME = "incidenthub";
        process.env.MONGODB_TEST_DB_NAME = "incidenthub";
        expect(() => getTestDatabaseConfig()).toThrow(
            "Refusing to run database tests against the development database"
        );

        process.env.MONGODB_TEST_DB_NAME = "production_db";
        expect(() => getTestDatabaseConfig()).toThrow(
            "Refusing to run database tests against a non-test database"
        );
    });

    test("passes bounded serverSelectionTimeoutMS and connectTimeoutMS to mongoose.connect", async () => {
        process.env.MONGODB_URI = "mongodb://localhost:27017";
        process.env.MONGODB_DB_NAME = "incidenthub_test";
        const connectSpy = jest
            .spyOn(mongoose, "connect")
            .mockResolvedValueOnce(mongoose);

        await connectDB();

        expect(connectSpy).toHaveBeenCalledWith(
            "mongodb://localhost:27017",
            expect.objectContaining({
                dbName: "incidenthub_test",
                serverSelectionTimeoutMS: expect.any(Number),
                connectTimeoutMS: expect.any(Number)
            })
        );
    });

    test("restoreEnvVar deletes env vars that were originally undefined", () => {
        process.env.__TEMP_TEST_VAR__ = "temporary";
        restoreEnvVar("__TEMP_TEST_VAR__", undefined);
        expect(process.env.__TEMP_TEST_VAR__).toBeUndefined();
        expect("__TEMP_TEST_VAR__" in process.env).toBe(false);
    });
});
