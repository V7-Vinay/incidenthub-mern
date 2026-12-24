import { jest, describe, test, expect, afterEach } from "@jest/globals";
import express from "express";
import request from "supertest";
import AppError from "../../src/utils/AppError.js";

const buildTestApp = (errorHandler, routeTrigger) => {
    const app = express();
    app.get("/trigger", routeTrigger);
    app.use(errorHandler);
    return app;
};

describe("Error Handling Middleware", () => {
    const originalNodeEnv = process.env.NODE_ENV;

    afterEach(() => {
        if (originalNodeEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = originalNodeEnv;
        }
        jest.restoreAllMocks();
        jest.resetModules();
    });

    test("handles custom AppError with statusCode and field errors", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            next(
                new AppError("Resource not found", 404, [
                    { field: "id", message: "No matching record" }
                ])
            );
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(404);
        expect(res.body).toMatchObject({
            success: false,
            message: "Resource not found",
            errors: [{ field: "id", message: "No matching record" }]
        });
    });

    test("handles Mongoose ValidationError with 400 and field errors", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            const err = new Error("Validation failed");
            err.name = "ValidationError";
            err.errors = {
                email: { path: "email", message: "Email is required" },
                role: { path: "role", message: "Role is invalid" }
            };
            next(err);
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Validation failed",
            errors: [
                { field: "email", message: "Email is required" },
                { field: "role", message: "Role is invalid" }
            ]
        });
    });

    test("handles Mongoose CastError with 400", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            const err = new Error("Cast to ObjectId failed");
            err.name = "CastError";
            err.path = "incidentId";
            next(err);
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Invalid value for incidentId"
        });
    });

    test("handles MongoDB duplicate-key error (11000) with 409 without leaking raw DB info", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            const err = new Error("E11000 duplicate key error collection: incidenthub.users");
            err.code = 11000;
            err.keyPattern = { email: 1 };
            next(err);
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({
            success: false,
            message: "Duplicate value for field: email",
            errors: [{ field: "email", message: "email already exists" }]
        });
        expect(JSON.stringify(res.body)).not.toContain("E11000");
    });

    test("handles malformed JSON SyntaxError with 400", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            const err = new SyntaxError("Unexpected token");
            err.status = 400;
            err.body = "{bad";
            next(err);
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Malformed JSON in request body"
        });
    });

    test("handles oversized payload error (entity.too.large) with 413", async () => {
        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            const err = new Error("request entity too large");
            err.type = "entity.too.large";
            next(err);
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(413);
        expect(res.body).toMatchObject({
            success: false,
            message: "Request payload is too large"
        });
    });

    test("hides stack trace and internal error details in production", async () => {
        process.env.NODE_ENV = "production";
        jest.resetModules();
        jest.spyOn(console, "error").mockImplementation(() => {});

        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            next(new Error("Internal database connection pool exhausted (host=db-internal-01)"));
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(500);
        expect(res.body).toEqual({
            success: false,
            message: "Internal server error"
        });
        expect(res.body.stack).toBeUndefined();
    });

    test("includes stack trace and error message in development", async () => {
        process.env.NODE_ENV = "development";
        jest.resetModules();
        jest.spyOn(console, "error").mockImplementation(() => {});

        const { default: errorHandler } = await import("../../src/middleware/error.middleware.js");
        const app = buildTestApp(errorHandler, (req, res, next) => {
            next(new Error("Unexpected development failure"));
        });

        const res = await request(app).get("/trigger");

        expect(res.status).toBe(500);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toBe("Unexpected development failure");
        expect(res.body.stack).toBeDefined();
    });
});
