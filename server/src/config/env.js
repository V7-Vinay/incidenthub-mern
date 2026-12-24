import dotenv from "dotenv";

dotenv.config();

const REQUIRED_ENV_VARS = ["MONGODB_URI", "MONGODB_DB_NAME", "JWT_SECRET"];

/**
 * Parses and validates an integer environment variable.
 * Preserves the default when the variable is absent (undefined),
 * and throws a descriptive error for explicitly supplied invalid values.
 *
 * @param {string} name - Environment variable name.
 * @param {number} defaultValue - Default value when variable is absent.
 * @param {{ min?: number, max?: number }} [bounds] - Allowed inclusive bounds.
 * @returns {number}
 */
const parseIntegerEnv = (name, defaultValue, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) => {
    const raw = process.env[name];
    if (raw === undefined) {
        return defaultValue;
    }

    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) {
        throw new Error(
            `Invalid environment variable ${name}: "${raw}" must be an integer`
        );
    }

    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
        const rangeText =
            max === Number.MAX_SAFE_INTEGER
                ? `>= ${min}`
                : `between ${min} and ${max}`;
        throw new Error(
            `Invalid environment variable ${name}: ${parsed} must be ${rangeText}`
        );
    }

    return parsed;
};

/**
 * Validates that all required environment variables are present and sufficiently configured.
 * @throws {Error} When one or more required environment variables are missing or weak.
 */
const validateEnv = () => {
    const missing = REQUIRED_ENV_VARS.filter(
        (key) => !process.env[key] || !process.env[key].trim()
    );

    if (missing.length > 0) {
        throw new Error(
            `Missing required environment variable(s): ${missing.join(", ")}`
        );
    }

    if (process.env.JWT_SECRET.trim().length < 32) {
        throw new Error(
            "Invalid environment variable JWT_SECRET: must be at least 32 characters long"
        );
    }
};

const nodeEnv = process.env.NODE_ENV?.trim() || "development";
const isProduction = nodeEnv === "production";

const env = {
    nodeEnv,
    isProduction,
    isDevelopment: nodeEnv === "development",
    port: parseIntegerEnv("PORT", 5000, { min: 1, max: 65535 }),
    mongoUri: process.env.MONGODB_URI?.trim() || "",
    mongoDbName: process.env.MONGODB_DB_NAME?.trim() || "",
    mongoServerSelectionTimeoutMs: parseIntegerEnv(
        "MONGODB_SERVER_SELECTION_TIMEOUT_MS",
        10000,
        { min: 1000 }
    ),
    mongoConnectTimeoutMs: parseIntegerEnv(
        "MONGODB_CONNECT_TIMEOUT_MS",
        10000,
        { min: 1000 }
    ),
    clientUrl: process.env.CLIENT_URL?.trim() || "http://localhost:5173",
    trustProxy: parseIntegerEnv("TRUST_PROXY", 0, { min: 0 }),
    rateLimitWindowMs: parseIntegerEnv("RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000, {
        min: 1
    }),
    rateLimitMax: parseIntegerEnv("RATE_LIMIT_MAX", 100, { min: 1 }),
    shutdownTimeoutMs: parseIntegerEnv("SHUTDOWN_TIMEOUT_MS", 10000, {
        min: 100
    }),
    jwtSecret: process.env.JWT_SECRET?.trim() || "",
    jwtAccessTokenExpiresIn:
        process.env.JWT_ACCESS_TOKEN_EXPIRES_IN?.trim() || "15m",
    jwtRefreshTokenExpiresIn:
        process.env.JWT_REFRESH_TOKEN_EXPIRES_IN?.trim() || "7d",
    refreshTokenCookieName:
        process.env.REFRESH_TOKEN_COOKIE_NAME?.trim() || "refreshToken",
    refreshCookieOptions: {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "strict" : "lax",
        path: "/api/v1/auth"
    }
};

export {
    env,
    validateEnv,
    parseIntegerEnv
};
