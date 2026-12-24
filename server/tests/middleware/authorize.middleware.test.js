import { describe, test, expect } from "@jest/globals";
import express from "express";
import request from "supertest";
import authorize from "../../src/middleware/authorize.middleware.js";
import errorHandler from "../../src/middleware/error.middleware.js";

const buildRbacTestApp = (injectUser, allowedRoles) => {
    const app = express();
    app.use((req, res, next) => {
        if (injectUser) {
            req.user = injectUser;
        }
        next();
    });
    app.get("/protected", authorize(...allowedRoles), (req, res) => {
        res.status(200).json({ success: true, role: req.user.role });
    });
    app.use(errorHandler);
    return app;
};

describe("Authorization Middleware (RBAC)", () => {
    test("returns 401 when request is unauthenticated (req.user missing)", async () => {
        const app = buildRbacTestApp(null, ["admin"]);
        const res = await request(app).get("/protected");

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
    });

    test("allows admin to access admin-only route", async () => {
        const app = buildRbacTestApp({ id: "1", role: "admin" }, ["admin"]);
        const res = await request(app).get("/protected");

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, role: "admin" });
    });

    test("returns 403 when engineer attempts admin-only route", async () => {
        const app = buildRbacTestApp({ id: "2", role: "engineer" }, ["admin"]);
        const res = await request(app).get("/protected");

        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({
            success: false,
            message: "You do not have permission to perform this action"
        });
    });

    test("allows engineer when engineer role is permitted", async () => {
        const app = buildRbacTestApp(
            { id: "2", role: "engineer" },
            ["admin", "engineer"]
        );
        const res = await request(app).get("/protected");

        expect(res.status).toBe(200);
        expect(res.body).toEqual({ success: true, role: "engineer" });
    });
});
