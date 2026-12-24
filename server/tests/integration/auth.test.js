import { describe, test, expect, beforeAll, afterAll, afterEach } from "@jest/globals";
import request from "supertest";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

import app from "../../src/app.js";
import User from "../../src/models/User.js";
import RefreshTokenSession from "../../src/models/RefreshTokenSession.js";
import { env } from "../../src/config/env.js";
import { getTestDatabaseConfig } from "../helpers/testDbConfig.js";

dotenv.config();

const extractCookieValue = (setCookieHeaders, cookieName) => {
    if (!Array.isArray(setCookieHeaders)) {
        return null;
    }
    const target = setCookieHeaders.find((c) => c.startsWith(`${cookieName}=`));
    if (!target) {
        return null;
    }
    return target.split(";")[0].slice(cookieName.length + 1);
};

describe("Phase 3 Authentication API Integration", () => {
    const createdUserIds = [];

    beforeAll(async () => {
        const { testUri, testDbName } = getTestDatabaseConfig();
        await mongoose.connect(testUri, { dbName: testDbName });
        await Promise.all([User.init(), RefreshTokenSession.init()]);
    });

    afterEach(async () => {
        if (createdUserIds.length > 0) {
            await RefreshTokenSession.deleteMany({
                userId: { $in: createdUserIds }
            });
            await User.deleteMany({ _id: { $in: createdUserIds } });
            createdUserIds.length = 0;
        }
    });

    afterAll(async () => {
        await mongoose.disconnect();
    });

    const registerTestUser = async (overrides = {}) => {
        const payload = {
            name: "Test Engineer",
            email: `eng_${Date.now()}_${Math.random().toString(36).slice(2)}@incidenthub.com`,
            password: "StrongPassword123",
            ...overrides
        };
        const res = await request(app).post("/api/v1/auth/register").send(payload);
        if (res.body?.data?.user?.id) {
            createdUserIds.push(res.body.data.user.id);
        }
        return { res, payload };
    };

    describe("POST /api/v1/auth/register", () => {
        test("registers a new user with default engineer role and omits password", async () => {
            const { res, payload } = await registerTestUser({
                email: `  NEW.User_${Date.now()}@IncidentHub.COM  `
            });

            expect(res.status).toBe(201);
            expect(res.body.success).toBe(true);
            expect(res.body.data.user.role).toBe("engineer");
            expect(res.body.data.user.email).toBe(payload.email.trim().toLowerCase());
            expect(res.body.data.user.password).toBeUndefined();
        });

        test("rejects duplicate email registration with 409", async () => {
            const { payload } = await registerTestUser();
            const dupRes = await request(app)
                .post("/api/v1/auth/register")
                .send(payload);

            expect(dupRes.status).toBe(409);
            expect(dupRes.body.success).toBe(false);
        });

        test("rejects invalid email with 400", async () => {
            const res = await request(app).post("/api/v1/auth/register").send({
                name: "Bad Email",
                email: "not-an-email",
                password: "StrongPassword123"
            });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.errors).toBeDefined();
        });

        test("rejects weak password with 400", async () => {
            const res = await request(app).post("/api/v1/auth/register").send({
                name: "Weak Pass",
                email: `weak_${Date.now()}@incidenthub.com`,
                password: "weak"
            });

            expect(res.status).toBe(400);
            expect(res.body.success).toBe(false);
            expect(res.body.errors).toBeDefined();
        });

        test("ignores attempted administrator self-registration and assigns engineer role", async () => {
            const { res } = await registerTestUser({ role: "admin" });

            expect(res.status).toBe(201);
            expect(res.body.data.user.role).toBe("engineer");
        });
    });

    describe("POST /api/v1/auth/login", () => {
        test("logs in valid user, returns accessToken without password, sets httpOnly cookie, and stores only hashed token", async () => {
            const { payload } = await registerTestUser();

            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
            expect(loginRes.body.data.accessToken).toBeDefined();
            expect(loginRes.body.data.user.password).toBeUndefined();

            const setCookies = loginRes.headers["set-cookie"];
            expect(setCookies).toBeDefined();
            const rawRefreshToken = extractCookieValue(
                setCookies,
                env.refreshTokenCookieName
            );
            expect(rawRefreshToken).toBeTruthy();
            expect(setCookies[0]).toContain("HttpOnly");

            const sessions = await RefreshTokenSession.find({
                userId: loginRes.body.data.user.id
            });
            expect(sessions).toHaveLength(1);
            expect(sessions[0].tokenHash).not.toBe(rawRefreshToken);
            expect(sessions[0].tokenHash).toHaveLength(64);
        });

        test("returns generic 401 for incorrect password", async () => {
            const { payload } = await registerTestUser();

            const res = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: "WrongPassword123"
            });

            expect(res.status).toBe(401);
            expect(res.body).toEqual({
                success: false,
                message: "Invalid email or password"
            });
        });

        test("returns identical generic 401 for nonexistent user", async () => {
            const res = await request(app).post("/api/v1/auth/login").send({
                email: `missing_${Date.now()}@incidenthub.com`,
                password: "SomePassword123"
            });

            expect(res.status).toBe(401);
            expect(res.body).toEqual({
                success: false,
                message: "Invalid email or password"
            });
        });
    });

    describe("POST /api/v1/auth/refresh", () => {
        test("rotates refresh token, revokes old session, and issues new access token", async () => {
            const { payload } = await registerTestUser();
            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            const firstCookie = extractCookieValue(
                loginRes.headers["set-cookie"],
                env.refreshTokenCookieName
            );

            const refreshRes = await request(app)
                .post("/api/v1/auth/refresh")
                .set("Cookie", [`${env.refreshTokenCookieName}=${firstCookie}`]);

            expect(refreshRes.status).toBe(200);
            expect(refreshRes.body.data.accessToken).toBeDefined();

            const secondCookie = extractCookieValue(
                refreshRes.headers["set-cookie"],
                env.refreshTokenCookieName
            );
            expect(secondCookie).toBeTruthy();
            expect(secondCookie).not.toBe(firstCookie);

            const sessions = await RefreshTokenSession.find({
                userId: loginRes.body.data.user.id
            }).sort({ createdAt: 1 });
            expect(sessions).toHaveLength(2);
            expect(sessions[0].isRevoked).toBe(true);
            expect(sessions[1].isRevoked).toBe(false);
        });

        test("detects reuse of a rotated/revoked refresh token and revokes active user sessions", async () => {
            const { payload } = await registerTestUser();
            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            const firstCookie = extractCookieValue(
                loginRes.headers["set-cookie"],
                env.refreshTokenCookieName
            );

            // Rotate once
            await request(app)
                .post("/api/v1/auth/refresh")
                .set("Cookie", [`${env.refreshTokenCookieName}=${firstCookie}`]);

            // Replay old token
            const reuseRes = await request(app)
                .post("/api/v1/auth/refresh")
                .set("Cookie", [`${env.refreshTokenCookieName}=${firstCookie}`]);

            expect(reuseRes.status).toBe(401);
            expect(reuseRes.body.success).toBe(false);

            const activeSessions = await RefreshTokenSession.find({
                userId: loginRes.body.data.user.id,
                isRevoked: false
            });
            expect(activeSessions).toHaveLength(0);
        });

        test("rejects expired refresh token with 401", async () => {
            const { payload } = await registerTestUser();
            const user = await User.findOne({ email: payload.email });

            const expiredToken = jwt.sign(
                { sub: user._id.toString(), jti: "expired-id", type: "refresh" },
                env.jwtSecret,
                { expiresIn: "-10s" }
            );

            const res = await request(app)
                .post("/api/v1/auth/refresh")
                .set("Cookie", [`${env.refreshTokenCookieName}=${expiredToken}`]);

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
        });

        test("rejects invalid refresh token with 401", async () => {
            const res = await request(app)
                .post("/api/v1/auth/refresh")
                .set("Cookie", [`${env.refreshTokenCookieName}=invalid.jwt.token`]);

            expect(res.status).toBe(401);
            expect(res.body.success).toBe(false);
        });

        test("handles concurrent refresh requests atomically with only one valid rotation", async () => {
            const { payload } = await registerTestUser();
            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            const firstCookie = extractCookieValue(
                loginRes.headers["set-cookie"],
                env.refreshTokenCookieName
            );

            const [resA, resB] = await Promise.all([
                request(app)
                    .post("/api/v1/auth/refresh")
                    .set("Cookie", [`${env.refreshTokenCookieName}=${firstCookie}`]),
                request(app)
                    .post("/api/v1/auth/refresh")
                    .set("Cookie", [`${env.refreshTokenCookieName}=${firstCookie}`])
            ]);

            const statuses = [resA.status, resB.status].sort((a, b) => a - b);
            expect(statuses).toEqual([200, 401]);

            const sessions = await RefreshTokenSession.find({
                userId: loginRes.body.data.user.id
            });
            // Original session + at most 1 replacement session (never 2 replacements)
            expect(sessions).toHaveLength(2);
            expect(sessions.filter((s) => s.replacedByTokenHash !== null)).toHaveLength(1);
        });
    });

    describe("POST /api/v1/auth/logout", () => {
        test("revokes session, clears cookie, and handles repeated logout safely", async () => {
            const { payload } = await registerTestUser();
            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            const cookie = extractCookieValue(
                loginRes.headers["set-cookie"],
                env.refreshTokenCookieName
            );

            const logoutRes1 = await request(app)
                .post("/api/v1/auth/logout")
                .set("Cookie", [`${env.refreshTokenCookieName}=${cookie}`]);

            expect(logoutRes1.status).toBe(200);
            expect(logoutRes1.body.success).toBe(true);
            expect(logoutRes1.headers["set-cookie"][0]).toContain(
                `${env.refreshTokenCookieName}=;`
            );

            const activeSessions = await RefreshTokenSession.find({
                userId: loginRes.body.data.user.id,
                isRevoked: false
            });
            expect(activeSessions).toHaveLength(0);

            // Repeated logout is idempotent
            const logoutRes2 = await request(app)
                .post("/api/v1/auth/logout")
                .set("Cookie", [`${env.refreshTokenCookieName}=${cookie}`]);

            expect(logoutRes2.status).toBe(200);
            expect(logoutRes2.body.success).toBe(true);
        });
    });

    describe("GET /api/v1/auth/me (Authentication Middleware)", () => {
        test("rejects missing, invalid, and expired access tokens with 401", async () => {
            const missingRes = await request(app).get("/api/v1/auth/me");
            expect(missingRes.status).toBe(401);

            const invalidRes = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", "Bearer invalid.token.here");
            expect(invalidRes.status).toBe(401);

            const { payload } = await registerTestUser();
            const user = await User.findOne({ email: payload.email });
            const expiredAccess = jwt.sign(
                { sub: user._id.toString(), role: user.role, type: "access" },
                env.jwtSecret,
                { expiresIn: "-5s" }
            );

            const expiredRes = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${expiredAccess}`);
            expect(expiredRes.status).toBe(401);
        });

        test("returns safe profile for valid authenticated request", async () => {
            const { payload } = await registerTestUser();
            const loginRes = await request(app).post("/api/v1/auth/login").send({
                email: payload.email,
                password: payload.password
            });

            const meRes = await request(app)
                .get("/api/v1/auth/me")
                .set("Authorization", `Bearer ${loginRes.body.data.accessToken}`);

            expect(meRes.status).toBe(200);
            expect(meRes.body.success).toBe(true);
            expect(meRes.body.data.user.email).toBe(payload.email.toLowerCase());
            expect(meRes.body.data.user.password).toBeUndefined();
        });
    });
});
