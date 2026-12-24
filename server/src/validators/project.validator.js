import { body, param, query } from "express-validator";
import { validateObjectIdParam } from "./common.validator.js";

const createProjectValidator = [
    body("name")
        .isString()
        .withMessage("Project name must be a string")
        .trim()
        .notEmpty()
        .withMessage("Project name is required")
        .isLength({ max: 120 })
        .withMessage("Project name cannot exceed 120 characters"),

    body("description")
        .optional()
        .isString()
        .withMessage("Project description must be a string")
        .trim()
        .isLength({ max: 2000 })
        .withMessage("Project description cannot exceed 2000 characters")
];

const updateProjectValidator = [
    ...validateObjectIdParam("id"),

    body("name")
        .optional()
        .isString()
        .withMessage("Project name must be a string")
        .trim()
        .notEmpty()
        .withMessage("Project name cannot be empty")
        .isLength({ max: 120 })
        .withMessage("Project name cannot exceed 120 characters"),

    body("description")
        .optional()
        .isString()
        .withMessage("Project description must be a string")
        .trim()
        .isLength({ max: 2000 })
        .withMessage("Project description cannot exceed 2000 characters")
];

const createProjectInvitationValidator = [
    ...validateObjectIdParam("id"),

    body("userId")
        .optional()
        .isMongoId()
        .withMessage("userId must be a valid user ID"),

    body("email")
        .optional()
        .isString()
        .withMessage("Email must be a string")
        .trim()
        .isEmail()
        .withMessage("Please provide a valid email address")
        .toLowerCase(),

    body().custom((value) => {
        if (!value?.userId && !value?.email) {
            throw new Error("Either userId or email is required");
        }
        return true;
    })
];

const availableProjectUsersValidator = [
    ...validateObjectIdParam("id"),

    query("search")
        .optional()
        .isString()
        .trim()
        .isLength({ max: 150 })
        .withMessage("search cannot exceed 150 characters"),

    query("invitationStatus")
        .optional()
        .isIn(["all", "none", "pending", "declined"])
        .withMessage("invitationStatus must be all, none, pending, or declined"),

    query("page")
        .optional()
        .isInt({ min: 1, max: 10000 })
        .withMessage("page must be between 1 and 10000"),

    query("limit")
        .optional()
        .isInt({ min: 1, max: 100 })
        .withMessage("limit must be between 1 and 100")
];

const respondProjectInvitationValidator = [
    ...validateObjectIdParam("invitationId"),
    body("action")
        .isIn(["accept", "decline"])
        .withMessage("action must be accept or decline")
];

const tokenParamValidator = [
    param("token")
        .isString()
        .trim()
        .isLength({ min: 16, max: 256 })
        .withMessage("Invalid invitation token")
];

export {
    createProjectValidator,
    updateProjectValidator,
    createProjectInvitationValidator,
    availableProjectUsersValidator,
    respondProjectInvitationValidator,
    tokenParamValidator
};
