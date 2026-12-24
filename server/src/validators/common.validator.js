import { param } from "express-validator";

/**
 * Reusable validator for MongoDB ObjectId route parameters.
 * @param {string} [paramName="id"] - Route parameter name to validate.
 */
const validateObjectIdParam = (paramName = "id") => [
    param(paramName)
        .isMongoId()
        .withMessage(`Invalid ${paramName} format`)
];

export {
    validateObjectIdParam
};
