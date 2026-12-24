import { body, query } from "express-validator";
import { validateObjectIdParam } from "./common.validator.js";

const SEVERITIES = ["critical", "high", "medium", "low"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];
const CATEGORIES = [
    "infrastructure",
    "application",
    "database",
    "network",
    "security",
    "other"
];

const createIncidentValidator = [
    body("projectId")
        .isMongoId()
        .withMessage("projectId is required and must be a valid project ID"),

    body("title")
        .isString()
        .withMessage("Title must be a string")
        .trim()
        .notEmpty()
        .withMessage("Title is required")
        .isLength({ max: 200 })
        .withMessage("Title cannot exceed 200 characters"),

    body("description")
        .isString()
        .withMessage("Description must be a string")
        .trim()
        .notEmpty()
        .withMessage("Description is required")
        .isLength({ max: 5000 })
        .withMessage("Description cannot exceed 5000 characters"),

    body("severity")
        .isString()
        .trim()
        .isIn(SEVERITIES)
        .withMessage(`Severity must be one of: ${SEVERITIES.join(", ")}`),

    body("category")
        .isString()
        .trim()
        .isIn(CATEGORIES)
        .withMessage(`Category must be one of: ${CATEGORIES.join(", ")}`),

    body("affectedService")
        .isString()
        .withMessage("Affected service must be a string")
        .trim()
        .notEmpty()
        .withMessage("Affected service is required")
        .isLength({ max: 150 })
        .withMessage("Affected service cannot exceed 150 characters"),

    body("assignedTo")
        .optional({ values: "null" })
        .isMongoId()
        .withMessage("assignedTo must be a valid user ID")
];

const updateIncidentValidator = [
    ...validateObjectIdParam("id"),

    body("reportedBy")
        .not()
        .exists()
        .withMessage("reportedBy cannot be modified"),

    body("projectId")
        .not()
        .exists()
        .withMessage("projectId cannot be modified"),

    body("resolvedAt")
        .not()
        .exists()
        .withMessage("resolvedAt cannot be modified directly"),

    body("createdAt")
        .not()
        .exists()
        .withMessage("createdAt cannot be modified"),

    body("updatedAt")
        .not()
        .exists()
        .withMessage("updatedAt cannot be modified"),

    body("title")
        .optional()
        .isString()
        .withMessage("Title must be a string")
        .trim()
        .notEmpty()
        .withMessage("Title cannot be empty")
        .isLength({ max: 200 })
        .withMessage("Title cannot exceed 200 characters"),

    body("description")
        .optional()
        .isString()
        .withMessage("Description must be a string")
        .trim()
        .notEmpty()
        .withMessage("Description cannot be empty")
        .isLength({ max: 5000 })
        .withMessage("Description cannot exceed 5000 characters"),

    body("severity")
        .optional()
        .isString()
        .trim()
        .isIn(SEVERITIES)
        .withMessage(`Severity must be one of: ${SEVERITIES.join(", ")}`),

    body("category")
        .optional()
        .isString()
        .trim()
        .isIn(CATEGORIES)
        .withMessage(`Category must be one of: ${CATEGORIES.join(", ")}`),

    body("affectedService")
        .optional()
        .isString()
        .withMessage("Affected service must be a string")
        .trim()
        .notEmpty()
        .withMessage("Affected service cannot be empty")
        .isLength({ max: 150 })
        .withMessage("Affected service cannot exceed 150 characters"),

    body("status")
        .optional()
        .isString()
        .trim()
        .isIn(STATUSES)
        .withMessage(`Status must be one of: ${STATUSES.join(", ")}`)
];

const assignIncidentValidator = [
    ...validateObjectIdParam("id"),

    body("assignedTo")
        .exists()
        .withMessage("assignedTo field is required (use null to unassign)")
        .bail()
        .optional({ values: "null" })
        .isMongoId()
        .withMessage("assignedTo must be a valid user ID")
];

const updateStatusValidator = [
    ...validateObjectIdParam("id"),

    body("status")
        .isString()
        .trim()
        .isIn(STATUSES)
        .withMessage(`Status must be one of: ${STATUSES.join(", ")}`)
];

const createCommentValidator = [
    ...validateObjectIdParam("id"),

    body("content")
        .isString()
        .withMessage("Comment content must be a string")
        .trim()
        .notEmpty()
        .withMessage("Comment content is required")
        .isLength({ max: 2000 })
        .withMessage("Comment content cannot exceed 2000 characters")
];

const paginationQueryValidator = [
    ...validateObjectIdParam("id"),

    query("page")
        .optional()
        .isInt({ min: 1, max: 10000 })
        .withMessage("page must be an integer between 1 and 10000"),

    query("limit")
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage("limit must be an integer between 1 and 100")
];

const listIncidentsValidator = [
    query("projectId")
        .optional()
        .isMongoId()
        .withMessage("projectId must be a valid project ID"),

    query("page")
        .optional()
        .isInt({ min: 1, max: 10000 })
        .withMessage("page must be an integer between 1 and 10000"),

    query("limit")
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage("limit must be an integer between 1 and 100"),

    query("status")
        .optional()
        .isIn(STATUSES)
        .withMessage(`status must be one of: ${STATUSES.join(", ")}`),

    query("severity")
        .optional()
        .isIn(SEVERITIES)
        .withMessage(`severity must be one of: ${SEVERITIES.join(", ")}`),

    query("category")
        .optional()
        .isIn(CATEGORIES)
        .withMessage(`category must be one of: ${CATEGORIES.join(", ")}`),

    query("assignedTo")
        .optional()
        .isMongoId()
        .withMessage("assignedTo must be a valid user ID"),

    query("reportedBy")
        .optional()
        .isMongoId()
        .withMessage("reportedBy must be a valid user ID"),

    query("search")
        .optional()
        .isString()
        .trim()
        .isLength({ max: 200 })
        .withMessage("search cannot exceed 200 characters"),

    query("from")
        .optional()
        .isISO8601()
        .withMessage("from must be a valid ISO 8601 date"),

    query("to")
        .optional()
        .isISO8601()
        .withMessage("to must be a valid ISO 8601 date"),

    query("sortBy")
        .optional()
        .isIn(["createdAt", "updatedAt"])
        .withMessage("sortBy must be createdAt or updatedAt"),

    query("sortOrder")
        .optional()
        .isIn(["asc", "desc"])
        .withMessage("sortOrder must be asc or desc")
];

const statsQueryValidator = [
    query("projectId")
        .optional()
        .isMongoId()
        .withMessage("projectId must be a valid project ID")
];

export {
    SEVERITIES,
    STATUSES,
    CATEGORIES,
    createIncidentValidator,
    updateIncidentValidator,
    assignIncidentValidator,
    updateStatusValidator,
    createCommentValidator,
    paginationQueryValidator,
    listIncidentsValidator,
    statsQueryValidator
};
