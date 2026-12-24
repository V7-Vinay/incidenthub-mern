import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

/**
 * Extracts a normalized origin from an Origin or Referer header.
 * Returns null if neither header is present, or "INVALID" if malformed.
 */
const extractRequestOrigin = (req) => {
    const originHeader = req.get("origin");
    if (originHeader !== undefined) {
        const trimmed = originHeader.trim();
        if (!trimmed || trimmed === "null") {
            return "INVALID";
        }
        try {
            return new URL(trimmed).origin;
        } catch {
            return "INVALID";
        }
    }

    const refererHeader = req.get("referer");
    if (refererHeader !== undefined) {
        const trimmed = refererHeader.trim();
        if (!trimmed) {
            return "INVALID";
        }
        try {
            return new URL(trimmed).origin;
        } catch {
            return "INVALID";
        }
    }

    return null;
};

/**
 * Creates a CSRF origin-verification middleware for cookie-authenticated endpoints.
 * Validates the request Origin/Referer against the configured frontend allowlist.
 * In production, requests missing both Origin and Referer headers are rejected.
 */
const createCsrfOriginMiddleware = ({
    allowedOrigins = env.allowedOrigins,
    isProduction = env.isProduction
} = {}) => {
    const trustedOrigins = new Set(allowedOrigins);

    return (req, res, next) => {
        const requestOrigin = extractRequestOrigin(req);

        if (requestOrigin === "INVALID") {
            return next(
                new AppError("Cross-site request blocked: invalid request origin", 403)
            );
        }

        if (requestOrigin === null) {
            if (isProduction) {
                return next(
                    new AppError(
                        "Cross-site request blocked: Origin or Referer header is required",
                        403
                    )
                );
            }
            return next();
        }

        if (!trustedOrigins.has(requestOrigin)) {
            return next(
                new AppError("Cross-site request blocked: untrusted origin", 403)
            );
        }

        return next();
    };
};

const verifyCookieCsrfOrigin = createCsrfOriginMiddleware();

export {
    createCsrfOriginMiddleware,
    verifyCookieCsrfOrigin
};
