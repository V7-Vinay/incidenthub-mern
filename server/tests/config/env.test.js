import { jest, describe, test, expect, afterEach } from "@jest/globals";
import { parseIntegerEnv } from "../../src/config/env.js";

const ENV_KEYS = [
    "NODE_ENV",
    "PORT",
    "TRUST_PROXY",
    "CLIENT_URL",
    "RATE_LIMIT_WINDOW_MS",
    "RATE_LIMIT_MAX",
    "AUTH_RATE_LIMIT_WINDOW_MS",
    "AUTH_RATE_LIMIT_MAX",
    "SHUTDOWN_TIMEOUT_MS",
    "MONGODB_SERVER_SELECTION_TIMEOUT_MS",
    "MONGODB_CONNECT_TIMEOUT_MS"
];

describe("Numeric & Proxy Environment Configuration", () => {
    const originals = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

    afterEach(() => {
        for (const key of ENV_KEYS) {
            if (originals[key] === undefined) {
                delete process.env[key];
            } else {
                process.env[key] = originals[key];
            }
        }
        jest.resetModules();
    });

    test("uses defaults when optional numeric environment variables are absent", async () => {
        for (const key of ENV_KEYS) {
            delete process.env[key];
        }
        jest.resetModules();

        const { env } = await import("../../src/config/env.js");

        expect(env.port).toBe(5000);
        expect(env.trustProxy).toBe(0);
        expect(env.rateLimitWindowMs).toBe(15 * 60 * 1000);
        expect(env.rateLimitMax).toBe(100);
        expect(env.shutdownTimeoutMs).toBe(10000);
        expect(env.mongoServerSelectionTimeoutMs).toBe(10000);
        expect(env.mongoConnectTimeoutMs).toBe(10000);
    });

    test("rejects malformed, negative, or out-of-range numeric values", () => {
        process.env.__TEST_NUM__ = "abc";
        expect(() => parseIntegerEnv("__TEST_NUM__", 5000, { min: 1, max: 65535 })).toThrow(
            "must be an integer"
        );

        process.env.__TEST_NUM__ = "0";
        expect(() => parseIntegerEnv("__TEST_NUM__", 5000, { min: 1, max: 65535 })).toThrow(
            "must be between 1 and 65535"
        );

        process.env.__TEST_NUM__ = "70000";
        expect(() => parseIntegerEnv("__TEST_NUM__", 5000, { min: 1, max: 65535 })).toThrow(
            "must be between 1 and 65535"
        );

        process.env.__TEST_NUM__ = "-1";
        expect(() => parseIntegerEnv("__TEST_NUM__", 0, { min: 0 })).toThrow(
            "must be >= 0"
        );

        process.env.__TEST_NUM__ = "50";
        expect(() => parseIntegerEnv("__TEST_NUM__", 10000, { min: 100 })).toThrow(
            "must be >= 100"
        );

        delete process.env.__TEST_NUM__;
    });

    test("rejects explicitly invalid PORT or TRUST_PROXY on module load", async () => {
        process.env.PORT = "-10";
        jest.resetModules();

        await expect(import("../../src/config/env.js")).rejects.toThrow(
            "Invalid environment variable PORT"
        );
    });

    test("validateEnv rejects missing or weak JWT_SECRET", async () => {
        const origUri = process.env.MONGODB_URI;
        const origDb = process.env.MONGODB_DB_NAME;
        const origSecret = process.env.JWT_SECRET;

        process.env.MONGODB_URI = "mongodb://localhost:27017";
        process.env.MONGODB_DB_NAME = "incidenthub_test";
        process.env.JWT_SECRET = "too-short";
        jest.resetModules();

        const { validateEnv } = await import("../../src/config/env.js");
        expect(() => validateEnv()).toThrow("at least 32 characters");

        process.env.MONGODB_URI = origUri;
        process.env.MONGODB_DB_NAME = origDb;
        if (origSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = origSecret;
        }
    });

    test("configures cross-site production cookies and auth rate limit defaults when NODE_ENV=production", async () => {
        process.env.NODE_ENV = "production";
        process.env.CLIENT_URL = "https://app.example.com, https://preview.example.com";
        delete process.env.AUTH_RATE_LIMIT_MAX;
        jest.resetModules();

        const { env } = await import("../../src/config/env.js");

        expect(env.isProduction).toBe(true);
        expect(env.allowedOrigins).toEqual([
            "https://app.example.com",
            "https://preview.example.com"
        ]);
        expect(env.refreshCookieOptions).toEqual({
            httpOnly: true,
            secure: true,
            sameSite: "none",
            path: "/api/v1/auth"
        });
        expect(env.authRateLimitMax).toBe(20);
    });

    test("configures development cookies and auth rate limit defaults when NODE_ENV=development", async () => {
        process.env.NODE_ENV = "development";
        delete process.env.CLIENT_URL;
        delete process.env.AUTH_RATE_LIMIT_MAX;
        jest.resetModules();

        const { env } = await import("../../src/config/env.js");

        expect(env.isDevelopment).toBe(true);
        expect(env.allowedOrigins).toEqual(["http://localhost:5173"]);
        expect(env.refreshCookieOptions).toEqual({
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            path: "/api/v1/auth"
        });
        expect(env.authRateLimitMax).toBe(1000);
    });

    test("validateEnv requires valid CLIENT_URL origins in production and supports comma-separated origins", async () => {
        const origUri = process.env.MONGODB_URI;
        const origDb = process.env.MONGODB_DB_NAME;
        const origSecret = process.env.JWT_SECRET;

        process.env.NODE_ENV = "production";
        process.env.MONGODB_URI = "mongodb://localhost:27017";
        process.env.MONGODB_DB_NAME = "incidenthub_test";
        process.env.JWT_SECRET = "a-very-strong-secret-that-is-over-32-chars";

        process.env.CLIENT_URL = "";
        jest.resetModules();
        let mod = await import("../../src/config/env.js");
        expect(() => mod.validateEnv()).toThrow("CLIENT_URL");
        delete process.env.CLIENT_URL;
        expect(() => mod.validateEnv()).toThrow("CLIENT_URL");

        process.env.CLIENT_URL = "*";
        jest.resetModules();
        mod = await import("../../src/config/env.js");
        expect(() => mod.validateEnv()).toThrow("cannot contain wildcards");

        process.env.CLIENT_URL = "https://app.example.com/";
        jest.resetModules();
        mod = await import("../../src/config/env.js");
        expect(() => mod.validateEnv()).toThrow("without path, query, or trailing slash");

        process.env.CLIENT_URL = "https://app.example.com,https://admin.example.com";
        jest.resetModules();
        mod = await import("../../src/config/env.js");
        expect(() => mod.validateEnv()).not.toThrow();

        process.env.MONGODB_URI = origUri;
        process.env.MONGODB_DB_NAME = origDb;
        if (origSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = origSecret;
        }
    });
});
