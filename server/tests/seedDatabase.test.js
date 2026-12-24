import { jest, describe, test, expect, beforeAll, afterAll } from "@jest/globals";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

import {
    DEMO_USERS,
    DEMO_PROJECTS,
    DEMO_INCIDENTS,
    assertSafeProductionExecution,
    seedDatabase
} from "../src/scripts/seedDatabase.js";
import User from "../src/models/User.js";
import Project from "../src/models/Project.js";
import ProjectMember from "../src/models/ProjectMember.js";
import Incident from "../src/models/Incident.js";
import Comment from "../src/models/Comment.js";
import Activity from "../src/models/Activity.js";
import { getTestDatabaseConfig } from "./helpers/testDbConfig.js";

dotenv.config();
jest.setTimeout(20000);

describe("Demo Database Seed Script", () => {
    const demoEmails = DEMO_USERS.map((u) => u.email.toLowerCase());

    const cleanupDemoData = async () => {
        const users = await User.find({ email: { $in: demoEmails } }).select("_id");
        const userIds = users.map((u) => u._id);

        if (userIds.length > 0) {
            const projects = await Project.find({
                createdBy: { $in: userIds },
                name: { $in: DEMO_PROJECTS.map((p) => p.name) }
            }).select("_id");
            const projectIds = projects.map((p) => p._id);

            if (projectIds.length > 0) {
                const incidents = await Incident.find({
                    projectId: { $in: projectIds }
                }).select("_id");
                const incidentIds = incidents.map((i) => i._id);

                if (incidentIds.length > 0) {
                    await Comment.deleteMany({ incidentId: { $in: incidentIds } });
                    await Activity.deleteMany({ incidentId: { $in: incidentIds } });
                    await Incident.deleteMany({ _id: { $in: incidentIds } });
                }

                await ProjectMember.deleteMany({ projectId: { $in: projectIds } });
                await Project.deleteMany({ _id: { $in: projectIds } });
            }

            await User.deleteMany({ _id: { $in: userIds } });
        }
    };

    beforeAll(async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        await mongoose.connect(testUri, { dbName: testDbName });
        await Promise.all([
            User.init(),
            Project.init(),
            ProjectMember.init(),
            Incident.init(),
            Comment.init(),
            Activity.init()
        ]);
        await cleanupDemoData();
    });

    afterAll(async () => {
        await cleanupDemoData();
        await mongoose.disconnect();
    });

    test("blocks execution in production without explicit confirmation", () => {
        const origNodeEnv = process.env.NODE_ENV;
        const origConfirm = process.env.SEED_CONFIRM_PRODUCTION;

        try {
            process.env.NODE_ENV = "production";
            delete process.env.SEED_CONFIRM_PRODUCTION;

            expect(() => assertSafeProductionExecution(["node", "seed.js"])).toThrow(
                "Refusing to run seed script in NODE_ENV=production"
            );

            expect(() =>
                assertSafeProductionExecution(["node", "seed.js", "--confirm-production"])
            ).not.toThrow();

            process.env.SEED_CONFIRM_PRODUCTION = "true";
            expect(() => assertSafeProductionExecution(["node", "seed.js"])).not.toThrow();
        } finally {
            process.env.NODE_ENV = origNodeEnv;
            if (origConfirm === undefined) {
                delete process.env.SEED_CONFIRM_PRODUCTION;
            } else {
                process.env.SEED_CONFIRM_PRODUCTION = origConfirm;
            }
        }
    });

    test("seeds 10 users, 3 projects, memberships, 18 incidents, comments, and activities idempotently", async () => {
        const firstRun = await seedDatabase();

        expect(firstRun.usersCreated).toBe(10);
        expect(firstRun.projectsCreated).toBe(3);
        expect(firstRun.incidentsCreated).toBe(DEMO_INCIDENTS.length);
        expect(firstRun.commentsCreated).toBeGreaterThan(0);
        expect(firstRun.activitiesCreated).toBeGreaterThanOrEqual(DEMO_INCIDENTS.length);

        const users = await User.find({ email: { $in: demoEmails } }).select("+password");
        expect(users).toHaveLength(10);
        for (const u of users) {
            expect(u.role).toBe("engineer");
            expect(u.password).not.toBe("DemoPass123!");
            expect(await bcrypt.compare("DemoPass123!", u.password)).toBe(true);
        }

        const userIds = users.map((u) => u._id);
        const projects = await Project.find({
            createdBy: { $in: userIds },
            name: { $in: DEMO_PROJECTS.map((p) => p.name) }
        });
        expect(projects).toHaveLength(3);

        // Verify memberships per project
        const backendProj = projects.find((p) => p.name === "IncidentHub Backend");
        const frontendProj = projects.find((p) => p.name === "IncidentHub Frontend");
        const infraProj = projects.find((p) => p.name === "Infrastructure Monitoring");

        const [backendMembers, frontendMembers, infraMembers] = await Promise.all([
            ProjectMember.find({ projectId: backendProj._id }),
            ProjectMember.find({ projectId: frontendProj._id }),
            ProjectMember.find({ projectId: infraProj._id })
        ]);
        expect(backendMembers).toHaveLength(5); // 1 head + 4 members
        expect(frontendMembers).toHaveLength(5); // 1 head + 4 members
        expect(infraMembers).toHaveLength(7); // 1 head + 6 members

        // Verify incidents, comments, and activities
        const projectIds = projects.map((p) => p._id);
        const incidents = await Incident.find({ projectId: { $in: projectIds } });
        expect(incidents).toHaveLength(18);

        for (const inc of incidents) {
            const reporterMember = await ProjectMember.findOne({
                projectId: inc.projectId,
                userId: inc.reportedBy
            });
            expect(reporterMember).not.toBeNull();

            if (inc.assignedTo) {
                const assigneeMember = await ProjectMember.findOne({
                    projectId: inc.projectId,
                    userId: inc.assignedTo
                });
                expect(assigneeMember).not.toBeNull();
            }

            const incActivities = await Activity.find({ incidentId: inc._id });
            expect(incActivities.length).toBeGreaterThanOrEqual(1);
        }

        const comments = await Comment.find({
            incidentId: { $in: incidents.map((i) => i._id) }
        });
        expect(comments.length).toBeGreaterThanOrEqual(6);

        // Run a second time: verify idempotency (0 new records)
        const secondRun = await seedDatabase();
        expect(secondRun).toEqual({
            usersCreated: 0,
            usersExisting: 10,
            projectsCreated: 0,
            projectsExisting: 3,
            membershipsCreated: 0,
            incidentsCreated: 0,
            incidentsExisting: 18,
            commentsCreated: 0,
            activitiesCreated: 0
        });
    });
});
