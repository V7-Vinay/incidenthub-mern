import { jest, describe, test, expect, afterEach } from "@jest/globals";
import mongoose from "mongoose";
import connectDB from "../src/config/database.js";
import initializeDatabase from "../src/config/initDatabase.js";
import User from "../src/models/User.js";
import Incident from "../src/models/Incident.js";
import Comment from "../src/models/Comment.js";
import Activity from "../src/models/Activity.js";
import RefreshTokenSession from "../src/models/RefreshTokenSession.js";
import Team from "../src/models/Team.js";
import TeamInvitation from "../src/models/TeamInvitation.js";
import Project from "../src/models/Project.js";
import ProjectMember from "../src/models/ProjectMember.js";
import ProjectInvitation from "../src/models/ProjectInvitation.js";
import Organization from "../src/models/Organization.js";
import OrganizationMember from "../src/models/OrganizationMember.js";

describe("Database Connection Failures & Initialization Safety", () => {
    const originalUri = process.env.MONGODB_URI;
    const originalDbName = process.env.MONGODB_DB_NAME;

    afterEach(() => {
        process.env.MONGODB_URI = originalUri;
        process.env.MONGODB_DB_NAME = originalDbName;
        jest.restoreAllMocks();
    });

    test("connectDB logs error and rethrows without calling process.exit when mongoose.connect fails", async () => {
        process.env.MONGODB_URI = "mongodb://localhost:27017";
        process.env.MONGODB_DB_NAME = "incidenthub_test";

        jest.spyOn(mongoose, "connect").mockRejectedValueOnce(new Error("Connection refused"));
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const exitSpy = jest.spyOn(process, "exit").mockImplementation(() => {});

        await expect(connectDB()).rejects.toThrow("Connection refused");

        expect(errorSpy).toHaveBeenCalledWith("MongoDB connection failed:", "Connection refused");
        expect(exitSpy).not.toHaveBeenCalled();
    });

    test("initializeDatabase ignores NamespaceExists (code 48) and creates indexes", async () => {
        jest.spyOn(console, "log").mockImplementation(() => {});

        const existingError = new Error("NamespaceExists");
        existingError.code = 48;

        for (const model of [
            User,
            Incident,
            Comment,
            Activity,
            RefreshTokenSession,
            Team,
            TeamInvitation,
            Project,
            ProjectMember,
            ProjectInvitation,
            Organization,
            OrganizationMember
        ]) {
            jest.spyOn(model, "createCollection").mockRejectedValueOnce(existingError);
            jest.spyOn(model, "createIndexes").mockResolvedValueOnce([]);
        }

        await expect(initializeDatabase()).resolves.toBeUndefined();
    });

    test("initializeDatabase rethrows unexpected errors", async () => {
        jest.spyOn(console, "error").mockImplementation(() => {});
        jest.spyOn(User, "createCollection").mockRejectedValueOnce(new Error("Disk full"));

        await expect(initializeDatabase()).rejects.toThrow("Disk full");
    });
});
