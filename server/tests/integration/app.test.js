import { jest, describe, test, expect, beforeEach } from "@jest/globals";
import request from "supertest";

jest.unstable_mockModule("mongoose", () => {
    class MockSchema {
        index() {}
        pre() {}
        static Types = { ObjectId: "ObjectId", Mixed: "Mixed" };
    }
    return {
        default: {
            Schema: MockSchema,
            model: () => ({}),
            connection: {
                readyState: 1
            }
        }
    };
});

const { default: mongoose } = await import("mongoose");
const { default: app } = await import("../../src/app.js");

describe("Express Application & Security Middleware", () => {
    beforeEach(() => {
        mongoose.connection.readyState = 1;
    });

    describe("Application Initialization & Routing", () => {
        test("exports a valid Express application", () => {
            expect(app).toBeDefined();
            expect(typeof app).toBe("function");
        });

        test("registers /api/v1/health route", async () => {
            const res = await request(app).get("/api/v1/health");

            expect(res.status).toBe(200);
            expect(res.body.success).toBe(true);
        });

        test("returns 404 JSON for unknown root and API routes", async () => {
            const rootRes = await request(app).get("/unknown-route");
            expect(rootRes.status).toBe(404);
            expect(rootRes.body).toMatchObject({
                success: false,
                message: expect.stringContaining("Route not found")
            });

            const apiRes = await request(app).get("/api/v1/nonexistent");
            expect(apiRes.status).toBe(404);
            expect(apiRes.body).toMatchObject({
                success: false,
                message: expect.stringContaining("Route not found")
            });
        });
    });

    describe("Security Headers & CORS", () => {
        test("includes Helmet security headers and omits X-Powered-By", async () => {
            const res = await request(app).get("/api/v1/health");

            expect(res.headers["x-powered-by"]).toBeUndefined();
            expect(res.headers["x-content-type-options"]).toBe("nosniff");
        });

        test("allows configured frontend origin with credentials", async () => {
            const res = await request(app)
                .get("/api/v1/health")
                .set("Origin", "http://localhost:5173");

            expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
            expect(res.headers["access-control-allow-credentials"]).toBe("true");
        });

        test("rejects disallowed CORS origins", async () => {
            const res = await request(app)
                .get("/api/v1/health")
                .set("Origin", "http://malicious.example.com");

            expect(res.headers["access-control-allow-origin"]).toBeUndefined();
        });

        test("handles CORS OPTIONS preflight requests", async () => {
            const res = await request(app)
                .options("/api/v1/health")
                .set("Origin", "http://localhost:5173")
                .set("Access-Control-Request-Method", "GET");

            expect(res.status).toBe(204);
            expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
            expect(res.headers["access-control-allow-methods"]).toContain("GET");
        });
    });

    describe("Body Parsing & Error Handling Order", () => {
        test("parses valid JSON bodies", async () => {
            const res = await request(app)
                .post("/api/v1/nonexistent")
                .set("Content-Type", "application/json")
                .send({ sample: "data" });

            expect(res.status).toBe(404);
        });

        test("returns 400 for malformed JSON bodies", async () => {
            const res = await request(app)
                .post("/api/v1/health")
                .set("Content-Type", "application/json")
                .send("{invalid-json");

            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({
                success: false,
                message: "Malformed JSON in request body"
            });
        });

        test("returns 413 for oversized JSON payloads (>100kb)", async () => {
            const largePayload = JSON.stringify({ data: "x".repeat(110 * 1024) });

            const res = await request(app)
                .post("/api/v1/health")
                .set("Content-Type", "application/json")
                .send(largePayload);

            expect(res.status).toBe(413);
            expect(res.body).toMatchObject({
                success: false,
                message: "Request payload is too large"
            });
        });
    });

    describe("Rate Limiting", () => {
        test("enforces API rate limit when request threshold is exceeded", async () => {
            const originalMax = process.env.RATE_LIMIT_MAX;
            process.env.RATE_LIMIT_MAX = "2";
            jest.resetModules();

            const { default: isolatedApp } = await import("../../src/app.js");

            const r1 = await request(isolatedApp).get("/api/v1/health");
            const r2 = await request(isolatedApp).get("/api/v1/health");
            const r3 = await request(isolatedApp).get("/api/v1/health");

            expect(r1.status).toBe(200);
            expect(r2.status).toBe(200);
            expect(r3.status).toBe(429);
            expect(r3.body).toEqual({
                success: false,
                message: "Too many requests, please try again later."
            });

            if (originalMax === undefined) {
                delete process.env.RATE_LIMIT_MAX;
            } else {
                process.env.RATE_LIMIT_MAX = originalMax;
            }
            jest.resetModules();
        });
    });

    describe("Trusted Proxy Configuration", () => {
        test("keeps trust proxy disabled by default and sets hops when TRUST_PROXY > 0", async () => {
            expect(app.get("trust proxy")).toBe(false);

            const originalTrustProxy = process.env.TRUST_PROXY;
            process.env.TRUST_PROXY = "1";
            jest.resetModules();

            const { default: proxiedApp } = await import("../../src/app.js");
            expect(proxiedApp.get("trust proxy")).toBe(1);

            if (originalTrustProxy === undefined) {
                delete process.env.TRUST_PROXY;
            } else {
                process.env.TRUST_PROXY = originalTrustProxy;
            }
            jest.resetModules();
        });
    });
});
