import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import { verifyJwtToken } from "../utils/token.utils.js";
import { sanitizeUser } from "../services/auth.service.js";

/**
 * Authenticates requests using a Bearer JWT access token in the Authorization header.
 */
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return next(new AppError("Authentication required", 401));
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            return next(new AppError("Authentication required", 401));
        }

        let decoded;
        try {
            decoded = verifyJwtToken(token);
        } catch {
            return next(new AppError("Invalid or expired access token", 401));
        }

        if (decoded.type !== "access" || !decoded.sub) {
            return next(new AppError("Invalid access token", 401));
        }

        const user = await User.findById(decoded.sub);
        if (!user) {
            return next(new AppError("Invalid authentication token", 401));
        }

        if (!user.isActive) {
            return next(new AppError("User account is inactive", 401));
        }

        req.user = sanitizeUser(user);
        return next();
    } catch (error) {
        return next(error);
    }
};

export default authenticate;
