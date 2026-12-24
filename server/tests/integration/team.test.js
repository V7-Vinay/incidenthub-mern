import { describe, test, expect, beforeAll, afterAll, afterEach } from "@jest/globals";
import request from "supertest";
import mongoose from "mongoose";
import dotenv from "dotenv";

import app from "../../src/app.js";
import User from "../../src/models/User.js";
import Team from "../../src/models/Team.js";
import TeamInvitation from "../../src/models/TeamInvitation.js";
import { generateAccessToken } from "../../src/utils/token.utils.js";
import { getTestDatabaseConfig } from "../helpers/testDbConfig.js";

dotenv.config();

describe("Team Registered User Directory & Invitations API", () => {
    let headAdmin;
    let otherAdmin;
    let eng1;
    let eng2;
    let inactiveEng;

    let headToken;
    let otherAdminToken;
    let eng1Token;
    let eng2Token;

    const createdUserIds = [];

    beforeAll(async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        await mongoose.connect(testUri, { dbName: testDbName });
        await Promise.all([
            User.init(),
            Team.init(),
            TeamInvitation.init()
        ]);

        const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
        [headAdmin, otherAdmin, eng1, eng2, inactiveEng] = await User.create([
            {
                name: "Head Admin",
                email: `head_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "admin"
            },
            {
                name: "Other Lead",
                email: `other_lead_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "admin"
            },
            {
                name: "Alice Engineer",
                email: `alice_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Bob Engineer",
                email: `bob_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer"
            },
            {
                name: "Inactive User",
                email: `inactive_${suffix}@incidenthub.com`,
                password: "Password123",
                role: "engineer",
                isActive: false
            }
        ]);

        createdUserIds.push(
            headAdmin._id,
            otherAdmin._id,
            eng1._id,
            eng2._id,
            inactiveEng._id
        );

        headToken = generateAccessToken(headAdmin);
        otherAdminToken = generateAccessToken(otherAdmin);
        eng1Token = generateAccessToken(eng1);
        eng2Token = generateAccessToken(eng2);
    });

    afterEach(async () => {
        const teams = await Team.find({
            headId: { $in: [headAdmin._id, otherAdmin._id] }
        }).select("_id");
        const teamIds = teams.map((t) => t._id);

        if (teamIds.length > 0) {
            await TeamInvitation.deleteMany({ teamId: { $in: teamIds } });
            await Team.deleteMany({ _id: { $in: teamIds } });
        }
    });

    afterAll(async () => {
        if (createdUserIds.length > 0) {
            await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
    });

    test("Team Head retrieves available registered users excluding self and inactive users, without passwords", async () => {
        const res = await request(app)
            .get(`/api/v1/teams/available-users?search=Alice`)
            .set("Authorization", `Bearer ${headToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        const users = res.body.data.users;
        expect(users).toHaveLength(1);
        expect(users[0].name).toBe("Alice Engineer");
        expect(users[0].password).toBeUndefined();
        expect(users[0].invitationStatus).toBe("none");
    });

    test("rejects non-Team Head (engineer) from directory and invitation management endpoints with 403", async () => {
        const dirRes = await request(app)
            .get("/api/v1/teams/available-users")
            .set("Authorization", `Bearer ${eng1Token}`);
        expect(dirRes.status).toBe(403);

        const invRes = await request(app)
            .post("/api/v1/teams/invitations")
            .set("Authorization", `Bearer ${eng1Token}`)
            .send({ userId: eng2._id.toString() });
        expect(invRes.status).toBe(403);
    });

    test("full invitation flow: invite, duplicate prevention, incoming view, accept, exclude from directory, remove member", async () => {
        // 1. Invite eng1
        const inviteRes = await request(app)
            .post("/api/v1/teams/invitations")
            .set("Authorization", `Bearer ${headToken}`)
            .send({ userId: eng1._id.toString() });

        expect(inviteRes.status).toBe(201);
        expect(inviteRes.body.data.invitation.status).toBe("pending");
        const invitationId = inviteRes.body.data.invitation._id;

        // 2. Duplicate pending invitation rejected (409)
        const dupRes = await request(app)
            .post("/api/v1/teams/invitations")
            .set("Authorization", `Bearer ${headToken}`)
            .send({ userId: eng1._id.toString() });
        expect(dupRes.status).toBe(409);

        // 3. Directory shows invitationStatus: "pending" for eng1
        const dirPending = await request(app)
            .get("/api/v1/teams/available-users?invitationStatus=pending")
            .set("Authorization", `Bearer ${headToken}`);
        expect(dirPending.status).toBe(200);
        expect(dirPending.body.data.users.map((u) => u.id)).toContain(eng1._id.toString());

        // 4. eng1 sees incoming invitation
        const incomingRes = await request(app)
            .get("/api/v1/teams/invitations/incoming")
            .set("Authorization", `Bearer ${eng1Token}`);
        expect(incomingRes.status).toBe(200);
        expect(incomingRes.body.data.invitations).toHaveLength(1);

        // 5. eng1 accepts invitation
        const acceptRes = await request(app)
            .patch(`/api/v1/teams/invitations/${invitationId}/respond`)
            .set("Authorization", `Bearer ${eng1Token}`)
            .send({ action: "accept" });
        expect(acceptRes.status).toBe(200);
        expect(acceptRes.body.data.invitation.status).toBe("accepted");

        // 6. eng1 is now excluded from headAdmin's available users
        const dirAfterAccept = await request(app)
            .get("/api/v1/teams/available-users?limit=100")
            .set("Authorization", `Bearer ${headToken}`);
        expect(dirAfterAccept.body.data.users.map((u) => u.id)).not.toContain(
            eng1._id.toString()
        );

        // 7. eng1 appears in another Team Head's directory with otherTeamName
        const otherDir = await request(app)
            .get("/api/v1/teams/available-users?membership=in_other_team&limit=100")
            .set("Authorization", `Bearer ${otherAdminToken}`);
        const foundInOther = otherDir.body.data.users.find(
            (u) => u.id === eng1._id.toString()
        );
        expect(foundInOther).toBeDefined();
        expect(foundInOther.teamMembership.otherTeamName).toContain("Incident Team");

        // 8. headAdmin removes eng1 from team
        const removeRes = await request(app)
            .delete(`/api/v1/teams/members/${eng1._id.toString()}`)
            .set("Authorization", `Bearer ${headToken}`);
        expect(removeRes.status).toBe(200);
        expect(removeRes.body.data.team.members).toHaveLength(0);
    });

    test("decline allows re-invite and cancel removes pending invitation", async () => {
        const inv1 = await request(app)
            .post("/api/v1/teams/invitations")
            .set("Authorization", `Bearer ${headToken}`)
            .send({ userId: eng2._id.toString() });

        await request(app)
            .patch(`/api/v1/teams/invitations/${inv1.body.data.invitation._id}/respond`)
            .set("Authorization", `Bearer ${eng2Token}`)
            .send({ action: "decline" });

        const dirDeclined = await request(app)
            .get("/api/v1/teams/available-users?invitationStatus=declined")
            .set("Authorization", `Bearer ${headToken}`);
        expect(dirDeclined.body.data.users.map((u) => u.id)).toContain(eng2._id.toString());

        // Re-invite after decline succeeds
        const inv2 = await request(app)
            .post("/api/v1/teams/invitations")
            .set("Authorization", `Bearer ${headToken}`)
            .send({ userId: eng2._id.toString() });
        expect(inv2.status).toBe(201);

        // Cancel pending invitation
        const cancelRes = await request(app)
            .delete(`/api/v1/teams/invitations/${inv2.body.data.invitation._id}`)
            .set("Authorization", `Bearer ${headToken}`);
        expect(cancelRes.status).toBe(200);
    });
});
