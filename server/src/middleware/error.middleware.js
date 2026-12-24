import { env } from "../config/env.js";
import AppError from "../utils/AppError.js";

/**
 * Normalizes known framework/database errors into AppError instances
 * so client responses never leak raw database internals.
 */
const normalizeError = (err) => {
    if (err instanceof AppError) {
        return err;
    }

    // Malformed JSON payload from express.json()
    if (
        err.type === "entity.parse.failed" ||
        (err instanceof SyntaxError && err.status === 400 && "body" in err)
    ) {
        return new AppError("Malformed JSON in request body", 400);
    }

    // Request payload exceeds configured body size limit
    if (err.type === "entity.too.large") {
        return new AppError("Request payload is too large", 413);
    }

    // Mongoose schema validation error
    if (err.name === "ValidationError") {
        const fieldErrors = Object.values(err.errors || {}).map((item) => ({
            field: item.path,
            message: item.message
        }));
        return new AppError("Validation failed", 400, fieldErrors);
    }

    // Mongoose invalid ObjectId / type cast error
    if (err.name === "CastError") {
        return new AppError(`Invalid value for ${err.path}`, 400);
    }

    // MongoDB duplicate-key error
    if (err.code === 11000) {
        const duplicateField = Object.keys(err.keyPattern || err.keyValue || {})[0];
        const message = duplicateField
            ? `Duplicate value for field: ${duplicateField}`
            : "Duplicate resource value";
        const fieldErrors = duplicateField
            ? [{ field: duplicateField, message: `${duplicateField} already exists` }]
            : null;
        return new AppError(message, 409, fieldErrors);
    }

    return null;
};

/**
 * Centralized Express error-handling middleware.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const normalized = normalizeError(err);
    const statusCode = normalized?.statusCode || err.statusCode || 500;
    const isOperational = Boolean(normalized?.isOperational || err.isOperational);

    const message = isOperational
        ? (normalized || err).message
        : env.isProduction
            ? "Internal server error"
            : err.message || "Internal server error";

    if (!isOperational) {
        console.error("[Unhandled Error]", {
            name: err.name,
            message: err.message,
            path: req.originalUrl,
            method: req.method
        });
    }

    const responseBody = {
        success: false,
        message
    };

    const errors = normalized?.errors || err.errors;
    if (Array.isArray(errors) && errors.length > 0) {
        responseBody.errors = errors;
    }

    if (env.isDevelopment && err.stack) {
        responseBody.stack = err.stack;
    }

    return res.status(statusCode).json(responseBody);
};

export default errorHandler;
