import bcrypt from "bcryptjs";
import User from "../models/User.js";
import RefreshTokenSession from "../models/RefreshTokenSession.js";
import AppError from "../utils/AppError.js";
import { runInOptionalTransaction } from "../utils/transaction.utils.js";
import {
    generateAccessToken,
    generateRefreshToken,
    verifyJwtToken,
    hashToken
} from "../utils/token.utils.js";

/**
 * Projects a Mongoose User document to a safe public profile without password.
 */
const sanitizeUser = (user) => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
});

/**
 * Registers a new user with the default "engineer" role.
 * Never allows self-registration as administrator.
 */
const registerUser = async ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
        throw new AppError("An account with this email already exists", 409);
    }

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: "engineer"
    });

    return sanitizeUser(user);
};

/**
 * Registers a new Team Head user with the "admin" role.
 */
const registerTeamHead = async ({ name, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
        throw new AppError("An account with this email already exists", 409);
    }

    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: "admin"
    });

    return sanitizeUser(user);
};

/**
 * Authenticates a user, mints access & refresh tokens, and persists a hashed session.
 */
const loginUser = async ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
        throw new AppError("Invalid email or password", 401);
    }

    if (!user.isActive) {
        throw new AppError("Invalid email or password", 401);
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
        throw new AppError("Invalid email or password", 401);
    }

    const accessToken = generateAccessToken(user);
    const refresh = generateRefreshToken(user);

    await RefreshTokenSession.create({
        userId: user._id,
        tokenHash: hashToken(refresh.token),
        expiresAt: refresh.expiresAt
    });

    return {
        user: sanitizeUser(user),
        accessToken,
        refreshToken: refresh.token,
        refreshCookieMaxAgeMs: refresh.maxAgeMs
    };
};

/**
 * Validates and rotates a refresh token session.
 * Detects reuse of revoked refresh tokens and revokes all active sessions for that user.
 */
const refreshUserSession = async (rawRefreshToken) => {
    if (!rawRefreshToken) {
        throw new AppError("Refresh token is missing", 401);
    }

    let decoded;
    try {
        decoded = verifyJwtToken(rawRefreshToken);
    } catch {
        throw new AppError("Invalid or expired refresh token", 401);
    }

    if (decoded.type !== "refresh" || !decoded.sub) {
        throw new AppError("Invalid refresh token", 401);
    }

    const tokenHash = hashToken(rawRefreshToken);
    const now = new Date();

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
        await RefreshTokenSession.findOneAndUpdate(
            { tokenHash, isRevoked: false },
            { $set: { isRevoked: true, revokedAt: now } }
        );
        throw new AppError("User account is inactive or unavailable", 401);
    }

    const accessToken = generateAccessToken(user);
    const newRefresh = generateRefreshToken(user);
    const newTokenHash = hashToken(newRefresh.token);

    const claimedSession = await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};

        const claimed = await RefreshTokenSession.findOneAndUpdate(
            {
                tokenHash,
                isRevoked: false,
                expiresAt: { $gt: now }
            },
            {
                $set: {
                    isRevoked: true,
                    revokedAt: now,
                    replacedByTokenHash: newTokenHash
                }
            },
            {
                returnDocument: "before",
                ...opts
            }
        );

        if (!claimed) {
            return null;
        }

        await RefreshTokenSession.create(
            [
                {
                    userId: user._id,
                    tokenHash: newTokenHash,
                    expiresAt: newRefresh.expiresAt
                }
            ],
            opts
        );

        return claimed;
    });

    if (!claimedSession) {
        const existingSession = await RefreshTokenSession.findOne({ tokenHash });

        if (!existingSession) {
            throw new AppError("Invalid refresh token session", 401);
        }

        if (existingSession.isRevoked) {
            // Reuse detected: revoke all active sessions for this user outside any rolled-back txn
            await RefreshTokenSession.updateMany(
                { userId: existingSession.userId, isRevoked: false },
                { $set: { isRevoked: true, revokedAt: new Date() } }
            );
            throw new AppError("Refresh token has been revoked", 401);
        }

        if (existingSession.expiresAt <= now) {
            await RefreshTokenSession.findOneAndUpdate(
                { _id: existingSession._id, isRevoked: false },
                { $set: { isRevoked: true, revokedAt: new Date() } }
            );
            throw new AppError("Refresh token has expired", 401);
        }

        throw new AppError("Invalid refresh token session", 401);
    }

    return {
        user: sanitizeUser(user),
        accessToken,
        refreshToken: newRefresh.token,
        refreshCookieMaxAgeMs: newRefresh.maxAgeMs
    };
};

/**
 * Revokes the refresh token session atomically if present. Safe for repeated calls.
 */
const logoutUser = async (rawRefreshToken) => {
    if (!rawRefreshToken) {
        return;
    }

    const tokenHash = hashToken(rawRefreshToken);
    await RefreshTokenSession.findOneAndUpdate(
        { tokenHash, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: new Date() } }
    );
};

export {
    sanitizeUser,
    registerUser,
    registerTeamHead,
    loginUser,
    refreshUserSession,
    logoutUser
};
