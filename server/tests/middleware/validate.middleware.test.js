import { describe, test, expect, beforeEach } from "@jest/globals";
import express from "express";
import request from "supertest";
import { body, query } from "express-validator";
import validateRequest from "../../src/middleware/validate.middleware.js";
import { validateObjectIdParam } from "../../src/validators/common.validator.js";
import errorHandler from "../../src/middleware/error.middleware.js";

const createValidationTestApp = () => {
    const app = express();
    app.use(express.json());

    app.post(
        "/items/:id",
        [
            ...validateObjectIdParam("id"),
            body("title")
                .isString()
                .trim()
                .notEmpty()
                .withMessage("Title is required"),
            query("page")
                .optional()
                .isInt({ min: 1 })
                .withMessage("Page must be a positive integer")
        ],
        validateRequest,
        (req, res) => {
            res.status(200).json({
                success: true,
                data: {
                    id: req.params.id,
                    title: req.body.title,
                    page: req.query.page || null
                }
            });
        }
    );

    app.use(errorHandler);
    return app;
};

describe("Validation Middleware", () => {
    const validObjectId = "507f1f77bcf86cd799439011";
    let app;

    beforeEach(() => {
        app = createValidationTestApp();
    });

    test("passes valid request body, query, and URL params", async () => {
        const res = await request(app)
            .post(`/items/${validObjectId}?page=2`)
            .send({ title: "Database latency spike" });

        expect(res.status).toBe(200);
        expect(res.body).toEqual({
            success: true,
            data: {
                id: validObjectId,
                title: "Database latency spike",
                page: "2"
            }
        });
    });

    test("returns 400 when request body is invalid", async () => {
        const res = await request(app)
            .post(`/items/${validObjectId}`)
            .send({ title: "" });

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Validation failed",
            errors: [
                {
                    field: "title",
                    location: "body",
                    message: "Title is required"
                }
            ]
        });
    });

    test("returns 400 when query parameter is invalid", async () => {
        const res = await request(app)
            .post(`/items/${validObjectId}?page=0`)
            .send({ title: "Valid title" });

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Validation failed",
            errors: [
                {
                    field: "page",
                    location: "query",
                    message: "Page must be a positive integer"
                }
            ]
        });
    });

    test("returns 400 when URL parameter is invalid", async () => {
        const res = await request(app)
            .post("/items/not-a-valid-object-id")
            .send({ title: "Valid title" });

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            success: false,
            message: "Validation failed",
            errors: [
                {
                    field: "id",
                    location: "params",
                    message: "Invalid id format"
                }
            ]
        });
    });

    test("collects multiple validation errors across params, query, and body", async () => {
        const res = await request(app)
            .post("/items/invalid-id?page=-5")
            .send({});

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.message).toBe("Validation failed");
        expect(res.body.errors).toHaveLength(3);
        expect(res.body.errors.map((e) => e.field)).toEqual(
            expect.arrayContaining(["id", "title", "page"])
        );
    });
});
