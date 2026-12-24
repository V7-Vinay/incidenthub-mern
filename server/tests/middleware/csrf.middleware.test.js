import { jest, describe, test, expect } from "@jest/globals";
import { createCsrfOriginMiddleware } from "../../src/middleware/csrf.middleware.js";

const createMockReq = (headers = {}) => ({
    get: (name) => headers[name.toLowerCase()]
});

describe("CSRF Origin Verification Middleware", () => {
    const allowedOrigins = ["https://app.example.com", "http://localhost:5173"];

    test("allows requests from an allowed Origin", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: true });
        const next = jest.fn();

        middleware(createMockReq({ origin: "https://app.example.com" }), {}, next);

        expect(next).toHaveBeenCalledWith();
    });

    test("allows requests with a matching Referer when Origin is absent", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: true });
        const next = jest.fn();

        middleware(
            createMockReq({ referer: "https://app.example.com/incidents/123" }),
            {},
            next
        );

        expect(next).toHaveBeenCalledWith();
    });

    test("rejects untrusted Origin with 403", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: true });
        const next = jest.fn();

        middleware(createMockReq({ origin: "https://evil.example.com" }), {}, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0][0];
        expect(err.statusCode).toBe(403);
        expect(err.message).toContain("untrusted origin");
    });

    test("rejects null or malformed Origin with 403", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: true });
        const next = jest.fn();

        middleware(createMockReq({ origin: "null" }), {}, next);

        const err = next.mock.calls[0][0];
        expect(err.statusCode).toBe(403);
    });

    test("rejects missing Origin and Referer in production with 403", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: true });
        const next = jest.fn();

        middleware(createMockReq({}), {}, next);

        const err = next.mock.calls[0][0];
        expect(err.statusCode).toBe(403);
        expect(err.message).toContain("Origin or Referer header is required");
    });

    test("allows missing Origin and Referer in non-production environments", () => {
        const middleware = createCsrfOriginMiddleware({ allowedOrigins, isProduction: false });
        const next = jest.fn();

        middleware(createMockReq({}), {}, next);

        expect(next).toHaveBeenCalledWith();
    });
});
