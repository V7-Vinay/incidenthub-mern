import { describe, test, expect, beforeAll, afterAll } from "@jest/globals";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import User from "../src/models/User.js";
import Incident from "../src/models/Incident.js";
import Project from "../src/models/Project.js";
import { getTestDatabaseConfig } from "./helpers/testDbConfig.js";

dotenv.config();

describe("Phase 1 Model Validation & Security", () => {
    const createdUserIds = [];
    const createdIncidentIds = [];
    let baseUser;
    let baseProject;

    beforeAll(async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        await mongoose.connect(testUri, { dbName: testDbName });
        await Promise.all([User.init(), Project.init(), Incident.init()]);

        baseUser = await User.create({
            name: "Base Engineer",
            email: `base_${Date.now()}@incidenthub.com`,
            password: "ValidPassword123",
            role: "engineer"
        });
        createdUserIds.push(baseUser._id);

        baseProject = await Project.create({
            name: "Base Test Project",
            createdBy: baseUser._id
        });
    });

    afterAll(async () => {
        if (createdIncidentIds.length > 0) {
            await Incident.deleteMany({ _id: { $in: createdIncidentIds } });
        }
        if (baseProject?._id) {
            await Project.deleteOne({ _id: baseProject._id });
        }
        if (createdUserIds.length > 0) {
            await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
    });

    describe("User Model", () => {
        test("valid user can be created and email is normalized", async () => {
            const rawEmail = `  Test.User_${Date.now()}@IncidentHub.COM  `;
            const user = await User.create({
                name: "  Alice Engineer  ",
                email: rawEmail,
                password: "SecurePassword123",
                role: "engineer"
            });
            createdUserIds.push(user._id);

            expect(user._id).toBeDefined();
            expect(user.name).toBe("Alice Engineer");
            expect(user.email).toBe(rawEmail.trim().toLowerCase());
            expect(user.isActive).toBe(true);
        });

        test("invalid email is rejected", async () => {
            await expect(
                User.create({
                    name: "Bad Email User",
                    email: "not-an-email",
                    password: "SecurePassword123",
                    role: "engineer"
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("duplicate email is rejected", async () => {
            await expect(
                User.create({
                    name: "Duplicate User",
                    email: baseUser.email.toUpperCase(),
                    password: "AnotherPassword123",
                    role: "admin"
                })
            ).rejects.toMatchObject({ code: 11000 });
        });

        test("password is stored as bcrypt hash, excluded from normal queries, and works with bcrypt.compare()", async () => {
            const plainPassword = "MySecretPassword123";
            const user = await User.create({
                name: "Hash Check User",
                email: `hash_${Date.now()}@incidenthub.com`,
                password: plainPassword,
                role: "admin"
            });
            createdUserIds.push(user._id);

            const normalQueryUser = await User.findById(user._id);
            expect(normalQueryUser.password).toBeUndefined();

            const userWithPassword = await User.findById(user._id).select("+password");
            expect(userWithPassword.password).toBeDefined();
            expect(userWithPassword.password).not.toBe(plainPassword);
            expect(userWithPassword.password).toMatch(/^\$2[aby]\$\d{2}\$/);

            const isMatch = await bcrypt.compare(plainPassword, userWithPassword.password);
            expect(isMatch).toBe(true);

            const isWrongMatch = await bcrypt.compare("WrongPassword123", userWithPassword.password);
            expect(isWrongMatch).toBe(false);
        });

        test("updating an unrelated user field does not hash the password again", async () => {
            const plainPassword = "OriginalPassword123";
            const user = await User.create({
                name: "Update Check User",
                email: `update_${Date.now()}@incidenthub.com`,
                password: plainPassword,
                role: "engineer"
            });
            createdUserIds.push(user._id);

            const beforeUpdate = await User.findById(user._id).select("+password");
            const originalHash = beforeUpdate.password;

            beforeUpdate.name = "Updated Name";
            await beforeUpdate.save();

            const afterUpdate = await User.findById(user._id).select("+password");
            expect(afterUpdate.name).toBe("Updated Name");
            expect(afterUpdate.password).toBe(originalHash);

            const isMatch = await bcrypt.compare(plainPassword, afterUpdate.password);
            expect(isMatch).toBe(true);
        });

        test("insufficient password length is rejected", async () => {
            await expect(
                User.create({
                    name: "Short Pass User",
                    email: `short_${Date.now()}@incidenthub.com`,
                    password: "short",
                    role: "engineer"
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });
    });

    describe("Incident Model", () => {
        test("valid incident can be created with default status", async () => {
            const incident = await Incident.create({
                projectId: baseProject._id,
                title: "  API Gateway Latency  ",
                description: "  High p99 latency on /api/v1/incidents  ",
                severity: "high",
                category: "infrastructure",
                affectedService: "API Gateway",
                reportedBy: baseUser._id
            });
            createdIncidentIds.push(incident._id);

            expect(incident._id).toBeDefined();
            expect(incident.title).toBe("API Gateway Latency");
            expect(incident.description).toBe("High p99 latency on /api/v1/incidents");
            expect(incident.status).toBe("open");
        });

        test("missing title is rejected", async () => {
            await expect(
                Incident.create({
                    description: "Valid description",
                    severity: "medium",
                    category: "application",
                    affectedService: "Web App",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("missing description is rejected", async () => {
            await expect(
                Incident.create({
                    title: "Valid title",
                    severity: "medium",
                    category: "application",
                    affectedService: "Web App",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("missing status (null) is rejected", async () => {
            await expect(
                Incident.create({
                    title: "Missing status test",
                    description: "Testing explicit null status",
                    severity: "low",
                    status: null,
                    category: "other",
                    affectedService: "Auth Service",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("invalid status is rejected", async () => {
            await expect(
                Incident.create({
                    title: "Invalid status test",
                    description: "Testing invalid status enum",
                    severity: "low",
                    status: "archived",
                    category: "other",
                    affectedService: "Auth Service",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("whitespace-only title is rejected", async () => {
            await expect(
                Incident.create({
                    title: "   \t\n  ",
                    description: "Valid description",
                    severity: "medium",
                    category: "network",
                    affectedService: "Load Balancer",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("whitespace-only description is rejected", async () => {
            await expect(
                Incident.create({
                    title: "Valid title",
                    description: "   \t\n  ",
                    severity: "medium",
                    category: "network",
                    affectedService: "Load Balancer",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("excessively long title is rejected", async () => {
            await expect(
                Incident.create({
                    title: "a".repeat(201),
                    description: "Valid description",
                    severity: "low",
                    category: "application",
                    affectedService: "Web App",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });

        test("excessively long description is rejected", async () => {
            await expect(
                Incident.create({
                    title: "Valid title",
                    description: "a".repeat(5001),
                    severity: "low",
                    category: "application",
                    affectedService: "Web App",
                    reportedBy: baseUser._id
                })
            ).rejects.toThrow(mongoose.Error.ValidationError);
        });
    });
});
