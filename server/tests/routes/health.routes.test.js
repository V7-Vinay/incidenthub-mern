import { jest, describe, test, expect } from "@jest/globals";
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

describe("GET /api/v1/health", () => {
    test("returns 200 and connected status when Mongoose readyState is 1", async () => {
        mongoose.connection.readyState = 1;

        const res = await request(app).get("/api/v1/health");

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.message).toBe("IncidentHub API is running");
        expect(res.body.data.server).toBe("healthy");
        expect(res.body.data.database).toBe("connected");
        expect(new Date(res.body.data.timestamp).toISOString()).toBe(res.body.data.timestamp);
    });

    test.each([
        [0, "disconnected"],
        [2, "connecting"],
        [3, "disconnecting"]
    ])(
        "returns 503 and '%s' status when Mongoose readyState is %i",
        async (readyState, expectedDbStatus) => {
            mongoose.connection.readyState = readyState;

            const res = await request(app).get("/api/v1/health");

            expect(res.status).toBe(503);
            expect(res.body.success).toBe(false);
            expect(res.body.data.server).toBe("healthy");
            expect(res.body.data.database).toBe(expectedDbStatus);
            expect(Number.isNaN(Date.parse(res.body.data.timestamp))).toBe(false);
        }
    );
});
