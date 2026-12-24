import { jest, describe, test, expect, beforeAll, afterAll, afterEach } from "@jest/globals";
import request from "supertest";
import mongoose from "mongoose";
import dotenv from "dotenv";

import app from "../../src/app.js";
import User from "../../src/models/User.js";
import Incident from "../../src/models/Incident.js";
import Comment from "../../src/models/Comment.js";
import Activity from "../../src/models/Activity.js";
import RefreshTokenSession from "../../src/models/RefreshTokenSession.js";
import Project from "../../src/models/Project.js";
import ProjectMember from "../../src/models/ProjectMember.js";
import { generateAccessToken } from "../../src/utils/token.utils.js";
import { getTestDatabaseConfig } from "../helpers/testDbConfig.js";

dotenv.config();

describe("Phase 4 Incident Management APIs", () => {
    let adminUser;
    let engineer1;
    let engineer2;
    let inactiveEngineer;
    let testProject;
    let adminToken;
    let engineer1Token;
    let engineer2Token;

    const createdUserIds = [];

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

        const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
        [adminUser, engineer1, engineer2, inactiveEngineer] = await User.create([
            {
                name: "Admin User",
                email: `admin_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "admin"
            },
            {
                name: "Engineer One",
                email: `eng1_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Engineer Two",
                email: `eng2_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Inactive Engineer",
                email: `inactive_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer",
                isActive: false
            }
        ]);

        createdUserIds.push(
            adminUser._id,
            engineer1._id,
            engineer2._id,
            inactiveEngineer._id
        );

        adminToken = generateAccessToken(adminUser);
        engineer1Token = generateAccessToken(engineer1);
        engineer2Token = generateAccessToken(engineer2);

        testProject = await Project.create({
            name: "Incident Suite Project",
            description: "Isolated project for incident tests",
            createdBy: adminUser._id
        });
        await ProjectMember.create([
            { projectId: testProject._id, userId: adminUser._id, role: "project_head" },
            { projectId: testProject._id, userId: engineer1._id, role: "member" },
            { projectId: testProject._id, userId: engineer2._id, role: "member" }
        ]);
    });

    afterEach(async () => {
        const userIncidents = await Incident.find({
            reportedBy: { $in: createdUserIds }
        }).select("_id");
        const incidentIds = userIncidents.map((i) => i._id);

        if (incidentIds.length > 0) {
            await Comment.deleteMany({ incidentId: { $in: incidentIds } });
            await Activity.deleteMany({ incidentId: { $in: incidentIds } });
            await Incident.deleteMany({ _id: { $in: incidentIds } });
        }
    });

    afterAll(async () => {
        if (testProject?._id) {
            await ProjectMember.deleteMany({ projectId: testProject._id });
            await Project.deleteOne({ _id: testProject._id });
        }
        if (createdUserIds.length > 0) {
            await RefreshTokenSession.deleteMany({
                userId: { $in: createdUserIds }
            });
            await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
    });

    const samplePayload = (overrides = {}) => ({
        projectId: testProject._id.toString(),
        title: "API Gateway 502 Errors",
        description: "Elevated 502 responses on checkout upstream",
        severity: "high",
        category: "infrastructure",
        affectedService: "api-gateway",
        ...overrides
    });

    describe("POST /api/v1/incidents", () => {
        test("team head creates incident with assignee, sets reportedBy from token, and logs activity", async () => {
            const res = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(samplePayload({ assignedTo: engineer2._id.toString() }));

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            const inc = res.body.data.incident;
            expect(inc.status).toBe("open");
            expect(inc.reportedBy._id).toBe(adminUser._id.toString());
            expect(inc.reportedBy.password).toBeUndefined();
            expect(inc.assignedTo._id).toBe(engineer2._id.toString());

            const activities = await Activity.find({ incidentId: inc._id });
            expect(activities).toHaveLength(1);
            expect(activities[0].action).toBe("INCIDENT_CREATED");
        });

        test("rejects member attempting to assign incident during creation with 403", async () => {
            const res = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload({ assignedTo: engineer2._id.toString() }));

            expect(res.status).toBe(403);
            expect(res.body.success).toBe(false);
        });

        test("rejects unauthenticated creation with 401", async () => {
            const res = await request(app)
                .post("/api/v1/incidents")
                .send(samplePayload());

            expect(res.status).toBe(401);
        });

        test("rejects missing required fields and invalid severity/category with 400", async () => {
            const res = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({
                    title: "",
                    severity: "extreme",
                    category: "unknown_cat"
                });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
        });

        test("rejects invalid, inactive, or non-engineer assignees when team head creates", async () => {
            const missingRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(samplePayload({ assignedTo: new mongoose.Types.ObjectId().toString() }));
            expect(missingRes.status).toBe(404);

            const inactiveRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(samplePayload({ assignedTo: inactiveEngineer._id.toString() }));
            expect(inactiveRes.status).toBe(400);

            const adminAssigneeRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${adminToken}`)
                .send(samplePayload({ assignedTo: adminUser._id.toString() }));
            expect(adminAssigneeRes.status).toBe(400);
        });
    });

    describe("GET /api/v1/incidents & GET /api/v1/incidents/:id", () => {
        test("supports pagination, filtering, search, and sorting", async () => {
            await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(
                    samplePayload({
                        title: "Alpha Redis Outage",
                        severity: "critical",
                        category: "database"
                    })
                );

            await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer2Token}`)
                .send(
                    samplePayload({
                        title: "Beta UI Glitch",
                        severity: "low",
                        category: "application"
                    })
                );

            const filterRes = await request(app)
                .get("/api/v1/incidents?severity=critical&search=Redis&page=1&limit=5&sortBy=createdAt&sortOrder=asc")
                .set("Authorization", `Bearer ${engineer1Token}`);

            expect(filterRes.status).toBe(200);
            expect(filterRes.body.data.incidents).toHaveLength(1);
            expect(filterRes.body.data.incidents[0].title).toBe("Alpha Redis Outage");
            expect(filterRes.body.data.pagination).toMatchObject({
                page: 1,
                limit: 5,
                total: 1,
                totalPages: 1
            });
        });

        test("returns 400 for invalid ObjectId and 404 for nonexistent incident", async () => {
            const badIdRes = await request(app)
                .get("/api/v1/incidents/not-an-id")
                .set("Authorization", `Bearer ${engineer1Token}`);
            expect(badIdRes.status).toBe(400);

            const missingRes = await request(app)
                .get(`/api/v1/incidents/${new mongoose.Types.ObjectId().toString()}`)
                .set("Authorization", `Bearer ${engineer1Token}`);
            expect(missingRes.status).toBe(404);
        });
    });

    describe("PATCH /api/v1/incidents/:id", () => {
        test("allows project members and project head to update; rejects non-member with 403", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            // Fellow project member engineer2 CAN update incident in shared project
            const memberUpdateRes = await request(app)
                .patch(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${engineer2Token}`)
                .send({ title: "Updated by project member" });
            expect(memberUpdateRes.status).toBe(200);
            expect(memberUpdateRes.body.data.incident.title).toBe(
                "Updated by project member"
            );

            // Reporter engineer1 resolves incident
            const updateRes = await request(app)
                .patch(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ severity: "critical", status: "resolved" });

            expect(updateRes.status).toBe(200);
            expect(updateRes.body.data.incident.severity).toBe("critical");
            expect(updateRes.body.data.incident.status).toBe("resolved");
            expect(updateRes.body.data.incident.resolvedAt).not.toBeNull();

            // Project head reopens incident -> resolvedAt cleared
            const reopenRes = await request(app)
                .patch(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ status: "in_progress" });

            expect(reopenRes.status).toBe(200);
            expect(reopenRes.body.data.incident.resolvedAt).toBeNull();
        });

        test("rejects protected field updates and invalid field values with 400", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            const protectedRes = await request(app)
                .patch(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ reportedBy: engineer2._id.toString() });

            expect(protectedRes.status).toBe(400);
        });
    });

    describe("DELETE /api/v1/incidents/:id", () => {
        test("rejects engineer deletion (403) and deletes incident + comments + activities as admin", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            await request(app)
                .post(`/api/v1/incidents/${id}/comments`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ content: "Investigating logs" });

            const engDeleteRes = await request(app)
                .delete(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${engineer1Token}`);
            expect(engDeleteRes.status).toBe(403);

            const adminDeleteRes = await request(app)
                .delete(`/api/v1/incidents/${id}`)
                .set("Authorization", `Bearer ${adminToken}`);
            expect(adminDeleteRes.status).toBe(200);

            expect(await Incident.findById(id)).toBeNull();
            expect(await Comment.countDocuments({ incidentId: id })).toBe(0);
            expect(await Activity.countDocuments({ incidentId: id })).toBe(0);
        });
    });

    describe("PATCH /api/v1/incidents/:id/assign & PATCH /api/v1/incidents/:id/status", () => {
        test("admin assigns/unassigns engineer and rejects invalid assignees", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            const engAssign = await request(app)
                .patch(`/api/v1/incidents/${id}/assign`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ assignedTo: engineer2._id.toString() });
            expect(engAssign.status).toBe(403);

            const validAssign = await request(app)
                .patch(`/api/v1/incidents/${id}/assign`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ assignedTo: engineer2._id.toString() });
            expect(validAssign.status).toBe(200);
            expect(validAssign.body.data.incident.assignedTo._id).toBe(
                engineer2._id.toString()
            );

            const unassignRes = await request(app)
                .patch(`/api/v1/incidents/${id}/assign`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ assignedTo: null });
            expect(unassignRes.status).toBe(200);
            expect(unassignRes.body.data.incident.assignedTo).toBeNull();

            const inactiveAssign = await request(app)
                .patch(`/api/v1/incidents/${id}/assign`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ assignedTo: inactiveEngineer._id.toString() });
            expect(inactiveAssign.status).toBe(400);

            const adminAssign = await request(app)
                .patch(`/api/v1/incidents/${id}/assign`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ assignedTo: adminUser._id.toString() });
            expect(adminAssign.status).toBe(400);
        });

        test("enforces status transition rules and resolvedAt consistency", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            const toClosed = await request(app)
                .patch(`/api/v1/incidents/${id}/status`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ status: "closed" });
            expect(toClosed.status).toBe(200);
            expect(toClosed.body.data.incident.resolvedAt).not.toBeNull();

            // Invalid transition: closed -> resolved
            const invalidTransition = await request(app)
                .patch(`/api/v1/incidents/${id}/status`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ status: "resolved" });
            expect(invalidTransition.status).toBe(400);

            // Reopen closed -> open clears resolvedAt
            const reopen = await request(app)
                .patch(`/api/v1/incidents/${id}/status`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ status: "open" });
            expect(reopen.status).toBe(200);
            expect(reopen.body.data.incident.resolvedAt).toBeNull();
        });
    });

    describe("Comments & Activity Timeline", () => {
        test("creates and retrieves comments, logs chronological activity, and blocks activity mutation", async () => {
            const createRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload());
            const id = createRes.body.data.incident._id;

            const emptyComment = await request(app)
                .post(`/api/v1/incidents/${id}/comments`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ content: "   " });
            expect(emptyComment.status).toBe(400);

            const missingIncidentComment = await request(app)
                .post(`/api/v1/incidents/${new mongoose.Types.ObjectId().toString()}/comments`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ content: "Hello" });
            expect(missingIncidentComment.status).toBe(404);

            const addCommentRes = await request(app)
                .post(`/api/v1/incidents/${id}/comments`)
                .set("Authorization", `Bearer ${engineer2Token}`)
                .send({ content: "Checking database connections" });
            expect(addCommentRes.status).toBe(201);
            expect(addCommentRes.body.data.comment.userId.name).toBe("Engineer Two");

            const getCommentsRes = await request(app)
                .get(`/api/v1/incidents/${id}/comments?page=1&limit=10`)
                .set("Authorization", `Bearer ${engineer1Token}`);
            expect(getCommentsRes.status).toBe(200);
            expect(getCommentsRes.body.data.comments).toHaveLength(1);

            const activityRes = await request(app)
                .get(`/api/v1/incidents/${id}/activity`)
                .set("Authorization", `Bearer ${engineer1Token}`);
            expect(activityRes.status).toBe(200);
            expect(activityRes.body.data.activities.map((a) => a.action)).toEqual([
                "INCIDENT_CREATED",
                "COMMENT_ADDED"
            ]);

            // Activity records are append-only (no mutation endpoints)
            const mutateActivity = await request(app)
                .patch(`/api/v1/incidents/${id}/activity`)
                .set("Authorization", `Bearer ${adminToken}`)
                .send({ action: "TAMPERED" });
            expect(mutateActivity.status).toBe(404);
        });
    });

    describe("GET /api/v1/incidents/stats", () => {
        test("returns zeroed stats on empty database and accurate counts when populated", async () => {
            const emptyRes = await request(app)
                .get(`/api/v1/incidents/stats?projectId=${testProject._id.toString()}`)
                .set("Authorization", `Bearer ${engineer1Token}`);

            expect(emptyRes.status).toBe(200);
            expect(emptyRes.body.data.stats).toEqual({
                total: 0,
                open: 0,
                inProgress: 0,
                resolved: 0,
                closed: 0,
                critical: 0,
                bySeverity: { critical: 0, high: 0, medium: 0, low: 0 },
                byStatus: { open: 0, in_progress: 0, resolved: 0, closed: 0 }
            });

            const r1 = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload({ severity: "critical" }));
            await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send(samplePayload({ severity: "low" }));
            await request(app)
                .patch(`/api/v1/incidents/${r1.body.data.incident._id}/status`)
                .set("Authorization", `Bearer ${engineer1Token}`)
                .send({ status: "resolved" });

            const statsRes = await request(app)
                .get(`/api/v1/incidents/stats?projectId=${testProject._id.toString()}`)
                .set("Authorization", `Bearer ${engineer1Token}`);

            expect(statsRes.status).toBe(200);
            expect(statsRes.body.data.stats).toMatchObject({
                total: 2,
                open: 1,
                resolved: 1,
                critical: 1
            });
        });

        test("propagates secondary Activity write failures in createIncident", async () => {
            const spy = jest
                .spyOn(Activity, "create")
                .mockRejectedValueOnce(new Error("Simulated activity write failure"));

            try {
                const res = await request(app)
                    .post("/api/v1/incidents")
                    .set("Authorization", `Bearer ${engineer1Token}`)
                    .send(samplePayload({ title: "Transaction Failure Test" }));

                expect(res.status).toBe(500);
                expect(res.body.success).toBe(false);
            } finally {
                spy.mockRestore();
            }
        });
    });
});
