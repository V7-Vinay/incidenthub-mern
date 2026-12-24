import { jest, describe, test, expect, beforeAll, afterAll, afterEach } from "@jest/globals";
import request from "supertest";
import mongoose from "mongoose";
import dotenv from "dotenv";

import app from "../../src/app.js";
import User from "../../src/models/User.js";
import Project from "../../src/models/Project.js";
import ProjectMember from "../../src/models/ProjectMember.js";
import ProjectInvitation from "../../src/models/ProjectInvitation.js";
import Incident from "../../src/models/Incident.js";
import Activity from "../../src/models/Activity.js";
import Comment from "../../src/models/Comment.js";
import Organization from "../../src/models/Organization.js";
import OrganizationMember from "../../src/models/OrganizationMember.js";
import { migrateProjectHeadRole } from "../../src/scripts/migrateProjectHeadRole.js";
import { generateAccessToken } from "../../src/utils/token.utils.js";
import { getTestDatabaseConfig } from "../helpers/testDbConfig.js";

dotenv.config();
jest.setTimeout(15000);

describe("Project, Membership, Invitation & Project-Scoped Incident APIs", () => {
    let head1;
    let head2;
    let member1;
    let outsider;

    let head1Token;
    let head2Token;
    let member1Token;
    let outsiderToken;

    const createdUserIds = [];

    beforeAll(async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        await mongoose.connect(testUri, { dbName: testDbName });
        await Promise.all([
            User.init(),
            Organization.init(),
            OrganizationMember.init(),
            Project.init(),
            ProjectMember.init(),
            ProjectInvitation.syncIndexes(),
            Incident.init(),
            Activity.init(),
            Comment.init()
        ]);

        const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
        [head1, head2, member1, outsider] = await User.create([
            {
                name: "Head One",
                email: `phead1_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Head Two",
                email: `phead2_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Project Member",
                email: `pmember_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Outsider User",
                email: `poutsider_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            }
        ]);

        createdUserIds.push(head1._id, head2._id, member1._id, outsider._id);

        head1Token = generateAccessToken(head1);
        head2Token = generateAccessToken(head2);
        member1Token = generateAccessToken(member1);
        outsiderToken = generateAccessToken(outsider);
    });

    afterEach(async () => {
        const projects = await Project.find({
            createdBy: { $in: createdUserIds }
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
            await ProjectInvitation.deleteMany({ projectId: { $in: projectIds } });
            await ProjectMember.deleteMany({ projectId: { $in: projectIds } });
            await Project.deleteMany({ _id: { $in: projectIds } });
        }
        const orgs = await Organization.find({
            createdBy: { $in: createdUserIds }
        }).select("_id");
        if (orgs.length > 0) {
            const orgIds = orgs.map((o) => o._id);
            await OrganizationMember.deleteMany({ organizationId: { $in: orgIds } });
            await Organization.deleteMany({ _id: { $in: orgIds } });
        }
    });

    afterAll(async () => {
        if (createdUserIds.length > 0) {
            await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
    });

    describe("Project CRUD & Access Control", () => {
        test("creator becomes project_head; only accessible projects are listed; project_head can update, archive, and cannot remove final project_head", async () => {
            const createRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({
                    name: "Core Payments",
                    description: "Payment processing services"
                });

            expect(createRes.status).toBe(201);
            const projectId = createRes.body.data.project._id;
            expect(createRes.body.data.project.myRole).toBe("project_head");
            expect(createRes.body.data.members).toHaveLength(1);
            expect(createRes.body.data.members[0].role).toBe("project_head");

            // Final project_head cannot remove themselves
            const removeSelfRes = await request(app)
                .delete(`/api/v1/projects/${projectId}/members/${head1._id.toString()}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(removeSelfRes.status).toBe(400);

            // Outsider cannot see or access head1's project
            const outsiderList = await request(app)
                .get("/api/v1/projects")
                .set("Authorization", `Bearer ${outsiderToken}`);
            expect(outsiderList.body.data.projects).toHaveLength(0);

            const outsiderGet = await request(app)
                .get(`/api/v1/projects/${projectId}`)
                .set("Authorization", `Bearer ${outsiderToken}`);
            expect(outsiderGet.status).toBe(403);

            // Team head updates project
            const patchRes = await request(app)
                .patch(`/api/v1/projects/${projectId}`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Core Payments v2" });
            expect(patchRes.status).toBe(200);
            expect(patchRes.body.data.project.name).toBe("Core Payments v2");

            // Team head archives project
            const archiveRes = await request(app)
                .delete(`/api/v1/projects/${projectId}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(archiveRes.status).toBe(200);
            expect(archiveRes.body.data.project.isArchived).toBe(true);
        });
    });

    describe("Invitations & Membership Lifecycle", () => {
        test("invite by email, duplicate check, token validation, email mismatch, accept, multiple projects, and member removal", async () => {
            const p1Res = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Project Alpha" });
            const project1Id = p1Res.body.data.project._id;

            const p2Res = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head2Token}`)
                .send({ name: "Project Beta" });
            const project2Id = p2Res.body.data.project._id;

            // Unauthorized member cannot create invitation
            const unauthInvite = await request(app)
                .post(`/api/v1/projects/${project1Id}/invitations`)
                .set("Authorization", `Bearer ${outsiderToken}`)
                .send({ email: member1.email });
            expect(unauthInvite.status).toBe(403);

            // Team head invites member1
            const inviteRes = await request(app)
                .post(`/api/v1/projects/${project1Id}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });

            expect(inviteRes.status).toBe(201);
            const invitationUrl = inviteRes.body.data.invitationUrl;
            const rawToken = invitationUrl.split("/invitations/")[1];
            expect(rawToken).toBeTruthy();

            // Stored token is hashed, not raw
            const storedInv = await ProjectInvitation.findById(
                inviteRes.body.data.invitation.id
            );
            expect(storedInv.tokenHash).not.toBe(rawToken);

            // Duplicate pending invitation rejected
            const dupInvite = await request(app)
                .post(`/api/v1/projects/${project1Id}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            expect(dupInvite.status).toBe(409);

            // Validate token endpoint
            const validateRes = await request(app).get(
                `/api/v1/invitations/${rawToken}`
            );
            expect(validateRes.status).toBe(200);
            expect(validateRes.body.data.invitation.email).toBe(member1.email);

            // Email mismatch rejected (outsider tries to accept member1's invite)
            const mismatchRes = await request(app)
                .post(`/api/v1/invitations/${rawToken}/accept`)
                .set("Authorization", `Bearer ${outsiderToken}`);
            expect(mismatchRes.status).toBe(403);

            // member1 accepts invitation to Project Alpha
            const acceptRes = await request(app)
                .post(`/api/v1/invitations/${rawToken}/accept`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(acceptRes.status).toBe(200);
            expect(acceptRes.body.data.project._id).toBe(project1Id);

            // head2 also invites member1 to Project Beta -> multiple memberships
            const invite2Res = await request(app)
                .post(`/api/v1/projects/${project2Id}/invitations`)
                .set("Authorization", `Bearer ${head2Token}`)
                .send({ email: member1.email });
            const rawToken2 = invite2Res.body.data.invitationUrl.split("/invitations/")[1];
            await request(app)
                .post(`/api/v1/invitations/${rawToken2}/accept`)
                .set("Authorization", `Bearer ${member1Token}`);

            const memberProjects = await request(app)
                .get("/api/v1/projects")
                .set("Authorization", `Bearer ${member1Token}`);
            expect(memberProjects.body.data.projects).toHaveLength(2);

            // Remove member1 from Project Alpha -> loses access immediately
            const removeRes = await request(app)
                .delete(`/api/v1/projects/${project1Id}/members/${member1._id.toString()}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(removeRes.status).toBe(200);

            const afterRemovalGet = await request(app)
                .get(`/api/v1/projects/${project1Id}`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(afterRemovalGet.status).toBe(403);
        });

        test("rejects expired invitation with 410", async () => {
            const pRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Expiry Test Project" });
            const projectId = pRes.body.data.project._id;

            const inviteRes = await request(app)
                .post(`/api/v1/projects/${projectId}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            const rawToken = inviteRes.body.data.invitationUrl.split("/invitations/")[1];

            await ProjectInvitation.updateOne(
                { _id: inviteRes.body.data.invitation.id },
                { expiresAt: new Date(Date.now() - 60000) }
            );

            const expiredGet = await request(app).get(
                `/api/v1/invitations/${rawToken}`
            );
            expect(expiredGet.status).toBe(410);
        });
    });

    describe("Project-Scoped Incident Isolation", () => {
        test("isolates incidents, assignment, comments, activity, and stats by project", async () => {
            const p1 = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Isolated A" });
            const p1Id = p1.body.data.project._id;

            const p2 = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head2Token}`)
                .send({ name: "Isolated B" });
            const p2Id = p2.body.data.project._id;

            // Add member1 to Project A only
            const inv = await request(app)
                .post(`/api/v1/projects/${p1Id}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            const rawToken = inv.body.data.invitationUrl.split("/invitations/")[1];
            await request(app)
                .post(`/api/v1/invitations/${rawToken}/accept`)
                .set("Authorization", `Bearer ${member1Token}`);

            // Create incident in Project A
            const incARes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${member1Token}`)
                .send({
                    projectId: p1Id,
                    title: "Project A Outage",
                    description: "Database connection drop",
                    severity: "critical",
                    category: "database",
                    affectedService: "orders-db"
                });
            expect(incARes.status).toBe(201);
            const incAId = incARes.body.data.incident._id;

            // Create incident in Project B
            await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${head2Token}`)
                .send({
                    projectId: p2Id,
                    title: "Project B Warning",
                    description: "Disk usage elevated",
                    severity: "low",
                    category: "infrastructure",
                    affectedService: "storage"
                });

            // Cross-project access: head2 cannot view, comment, or stats Project A
            const crossGet = await request(app)
                .get(`/api/v1/incidents/${incAId}`)
                .set("Authorization", `Bearer ${head2Token}`);
            expect(crossGet.status).toBe(403);

            const crossComment = await request(app)
                .post(`/api/v1/incidents/${incAId}/comments`)
                .set("Authorization", `Bearer ${head2Token}`)
                .send({ content: "Cross-project intrusion" });
            expect(crossComment.status).toBe(403);

            const crossStats = await request(app)
                .get(`/api/v1/incidents/stats?projectId=${p1Id}`)
                .set("Authorization", `Bearer ${head2Token}`);
            expect(crossStats.status).toBe(403);

            // Team head1 assigns member1 inside Project A, rejects outsider (not a member)
            const badAssign = await request(app)
                .patch(`/api/v1/incidents/${incAId}/assign`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ assignedTo: outsider._id.toString() });
            expect(badAssign.status).toBe(400);

            const goodAssign = await request(app)
                .patch(`/api/v1/incidents/${incAId}/assign`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ assignedTo: member1._id.toString() });
            expect(goodAssign.status).toBe(200);

            // Stats for Project A only show Project A's 1 critical incident
            const statsA = await request(app)
                .get(`/api/v1/incidents/stats?projectId=${p1Id}`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(statsA.status).toBe(200);
            expect(statsA.body.data.stats.total).toBe(1);
            expect(statsA.body.data.stats.critical).toBe(1);
        });

        test("enforces organization membership on project invitations and supports idempotent role migration", async () => {
            const orgRes = await request(app)
                .post("/api/v1/organizations")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Acme Engineering" });
            expect(orgRes.status).toBe(201);
            const orgId = orgRes.body.data.organization._id;

            await request(app)
                .post(`/api/v1/organizations/${orgId}/members`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });

            const projRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Org Scoped Project", organizationId: orgId });
            expect(projRes.status).toBe(201);
            const projId = projRes.body.data.project._id;

            // Outsider is NOT in the organization -> rejected (403)
            const nonOrgInvite = await request(app)
                .post(`/api/v1/projects/${projId}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: outsider.email });
            expect(nonOrgInvite.status).toBe(403);

            // member1 IS in the organization -> allowed (201)
            const orgInvite = await request(app)
                .post(`/api/v1/projects/${projId}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            expect(orgInvite.status).toBe(201);

            // Migration idempotency check
            await ProjectMember.collection.updateOne(
                { projectId: new mongoose.Types.ObjectId(projId), userId: head1._id },
                { $set: { role: "team_head" } }
            );
            const firstRun = await migrateProjectHeadRole();
            expect(firstRun.modifiedCount).toBe(1);
            const secondRun = await migrateProjectHeadRole();
            expect(secondRun.modifiedCount).toBe(0);
        });

        test("archived project makes incidents read-only while allowing reads", async () => {
            const projRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Archive Test Project" });
            expect(projRes.status).toBe(201);
            const projId = projRes.body.data.project._id;

            const incRes = await request(app)
                .post("/api/v1/incidents")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({
                    projectId: projId,
                    title: "Pre-archive incident",
                    description: "Created before archiving",
                    severity: "medium",
                    category: "application",
                    affectedService: "api"
                });
            expect(incRes.status).toBe(201);
            const incId = incRes.body.data.incident._id;

            const archiveRes = await request(app)
                .delete(`/api/v1/projects/${projId}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(archiveRes.status).toBe(200);

            // Mutations are blocked
            const patchRes = await request(app)
                .patch(`/api/v1/incidents/${incId}`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ title: "Edited" });
            expect(patchRes.status).toBe(400);

            const statusRes = await request(app)
                .patch(`/api/v1/incidents/${incId}/status`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ status: "in_progress" });
            expect(statusRes.status).toBe(400);

            const commentRes = await request(app)
                .post(`/api/v1/incidents/${incId}/comments`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ content: "Blocked comment" });
            expect(commentRes.status).toBe(400);

            const deleteRes = await request(app)
                .delete(`/api/v1/incidents/${incId}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(deleteRes.status).toBe(400);

            // Reads remain allowed
            const getRes = await request(app)
                .get(`/api/v1/incidents/${incId}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(getRes.status).toBe(200);

            const listCommRes = await request(app)
                .get(`/api/v1/incidents/${incId}/comments`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(listCommRes.status).toBe(200);

            const listActRes = await request(app)
                .get(`/api/v1/incidents/${incId}/activity`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(listActRes.status).toBe(200);
        });

        test("removing a project member unassigns active incidents, preserves resolved/closed, logs activity, and revokes access", async () => {
            const projRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Member Removal Cleanup Project" });
            expect(projRes.status).toBe(201);
            const projId = projRes.body.data.project._id;

            // Cannot remove the final project head
            const removeHeadRes = await request(app)
                .delete(`/api/v1/projects/${projId}/members/${head1._id}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(removeHeadRes.status).toBe(400);

            // Invite and accept member1
            const invRes = await request(app)
                .post(`/api/v1/projects/${projId}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            expect(invRes.status).toBe(201);
            const rawToken = invRes.body.data.invitationUrl.split("/invitations/")[1];

            const acceptRes = await request(app)
                .post(`/api/v1/invitations/${rawToken}/accept`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(acceptRes.status).toBe(200);

            const createAssignedIncident = async (title, targetStatus) => {
                const res = await request(app)
                    .post("/api/v1/incidents")
                    .set("Authorization", `Bearer ${head1Token}`)
                    .send({
                        projectId: projId,
                        title,
                        description: `Test ${title}`,
                        severity: "high",
                        category: "application",
                        affectedService: "api",
                        assignedTo: member1._id.toString()
                    });
                expect(res.status).toBe(201);
                const incId = res.body.data.incident._id;

                if (targetStatus !== "open") {
                    const stRes = await request(app)
                        .patch(`/api/v1/incidents/${incId}/status`)
                        .set("Authorization", `Bearer ${head1Token}`)
                        .send({ status: targetStatus });
                    expect(stRes.status).toBe(200);
                }
                return incId;
            };

            const openId = await createAssignedIncident("Open Inc", "open");
            const inProgId = await createAssignedIncident("InProg Inc", "in_progress");
            const resolvedId = await createAssignedIncident("Resolved Inc", "resolved");
            const closedId = await createAssignedIncident("Closed Inc", "closed");

            // Remove member1
            const removeRes = await request(app)
                .delete(`/api/v1/projects/${projId}/members/${member1._id}`)
                .set("Authorization", `Bearer ${head1Token}`);
            expect(removeRes.status).toBe(200);

            // Active incidents unassigned; resolved/closed preserved
            const [openInc, inProgInc, resolvedInc, closedInc] = await Promise.all([
                Incident.findById(openId),
                Incident.findById(inProgId),
                Incident.findById(resolvedId),
                Incident.findById(closedId)
            ]);
            expect(openInc.assignedTo).toBeNull();
            expect(inProgInc.assignedTo).toBeNull();
            expect(resolvedInc.assignedTo.toString()).toBe(member1._id.toString());
            expect(closedInc.assignedTo.toString()).toBe(member1._id.toString());

            // Activity logged for unassigned active incidents
            const openActivities = await Activity.find({
                incidentId: openId,
                action: "ENGINEER_ASSIGNED",
                "metadata.reason": "member_removed"
            });
            expect(openActivities).toHaveLength(1);
            expect(openActivities[0].metadata.to).toBeNull();

            // Removed member loses project & incident access (403)
            const deniedProj = await request(app)
                .get(`/api/v1/projects/${projId}`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(deniedProj.status).toBe(403);

            const deniedInc = await request(app)
                .get(`/api/v1/incidents/${openId}`)
                .set("Authorization", `Bearer ${member1Token}`);
            expect(deniedInc.status).toBe(403);
        });

        test("handles concurrent invitation acceptance atomically without duplicate membership", async () => {
            const projRes = await request(app)
                .post("/api/v1/projects")
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ name: "Concurrent Invite Project" });
            const projId = projRes.body.data.project._id;

            const invRes = await request(app)
                .post(`/api/v1/projects/${projId}/invitations`)
                .set("Authorization", `Bearer ${head1Token}`)
                .send({ email: member1.email });
            const rawToken = invRes.body.data.invitationUrl.split("/invitations/")[1];

            const [resA, resB] = await Promise.all([
                request(app)
                    .post(`/api/v1/invitations/${rawToken}/accept`)
                    .set("Authorization", `Bearer ${member1Token}`),
                request(app)
                    .post(`/api/v1/invitations/${rawToken}/accept`)
                    .set("Authorization", `Bearer ${member1Token}`)
            ]);

            const statuses = [resA.status, resB.status].sort((a, b) => a - b);
            expect(statuses).toEqual([200, 400]);

            const memberships = await ProjectMember.find({
                projectId: projId,
                userId: member1._id
            });
            expect(memberships).toHaveLength(1);
        });
    });
});
