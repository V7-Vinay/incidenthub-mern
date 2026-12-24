import AppError from "../utils/AppError.js";

/**
 * Forwards unmatched routes to the centralized error handler as 404 errors.
 */
const notFoundHandler = (req, res, next) => {
    next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
};

export default notFoundHandler;
