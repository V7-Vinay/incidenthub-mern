import { validationResult } from "express-validator";
import AppError from "../utils/AppError.js";

/**
 * Collects express-validator results for body, query, and URL params
 * and forwards a structured 400 AppError when validation fails.
 */
const validateRequest = (req, res, next) => {
    const result = validationResult(req);

    if (result.isEmpty()) {
        return next();
    }

    const formattedErrors = result.array({ onlyFirstError: true }).map((err) => ({
        field: err.path || err.param || "unknown",
        location: err.location,
        message: err.msg
    }));

    return next(new AppError("Validation failed", 400, formattedErrors));
};

export default validateRequest;
