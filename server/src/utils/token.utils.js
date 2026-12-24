import crypto from "crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const assertJwtSecret = () => {
    if (!env.jwtSecret || env.jwtSecret.length < 32) {
        throw new Error(
            "JWT_SECRET is not configured or does not meet the minimum 32-character requirement"
        );
    }
};

/**
 * Generates a short-lived JWT access token.
 */
const generateAccessToken = (user) => {
    assertJwtSecret();
    return jwt.sign(
        {
            sub: user._id.toString(),
            role: user.role,
            type: "access"
        },
        env.jwtSecret,
        {
            expiresIn: env.jwtAccessTokenExpiresIn
        }
    );
};

/**
 * Generates a unique long-lived JWT refresh token and returns its metadata.
 */
const generateRefreshToken = (user) => {
    assertJwtSecret();
    const tokenId = crypto.randomUUID();
    const token = jwt.sign(
        {
            sub: user._id.toString(),
            jti: tokenId,
            type: "refresh"
        },
        env.jwtSecret,
        {
            expiresIn: env.jwtRefreshTokenExpiresIn
        }
    );

    const decoded = jwt.decode(token);
    const expiresAt = new Date(decoded.exp * 1000);
    const maxAgeMs = Math.max(0, expiresAt.getTime() - Date.now());

    return {
        token,
        expiresAt,
        maxAgeMs
    };
};

/**
 * Verifies a JWT signature and expiration.
 */
const verifyJwtToken = (token) => {
    assertJwtSecret();
    return jwt.verify(token, env.jwtSecret);
};

/**
 * Computes a deterministic SHA-256 hex digest of a raw token.
 */
const hashToken = (rawToken) =>
    crypto.createHash("sha256").update(rawToken).digest("hex");

export {
    generateAccessToken,
    generateRefreshToken,
    verifyJwtToken,
    hashToken
};
