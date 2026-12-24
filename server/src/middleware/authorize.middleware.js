import AppError from "../utils/AppError.js";

/**
 * Role-based authorization middleware factory.
 * Must be used after `authenticate`.
 *
 * @param {...("admin"|"engineer")} allowedRoles - Roles permitted to access the route.
 */
const authorize = (...allowedRoles) => (req, res, next) => {
    if (!req.user) {
        return next(new AppError("Authentication required", 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
        return next(
            new AppError("You do not have permission to perform this action", 403)
        );
    }

    return next();
};

export default authorize;
