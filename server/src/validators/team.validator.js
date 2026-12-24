import { body, query } from "express-validator";
import { validateObjectIdParam } from "./common.validator.js";

const availableUsersQueryValidator = [
    query("search")
        .optional()
        .isString()
        .trim()
        .isLength({ max: 150 })
        .withMessage("search cannot exceed 150 characters"),

    query("membership")
        .optional()
        .isIn(["all", "no_team", "in_other_team"])
        .withMessage("membership must be all, no_team, or in_other_team"),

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

const sendInvitationValidator = [
    body("userId")
        .isMongoId()
        .withMessage("A valid target userId is required")
];

const respondInvitationValidator = [
    ...validateObjectIdParam("invitationId"),
    body("action")
        .isIn(["accept", "decline"])
        .withMessage("action must be either accept or decline")
];

export {
    availableUsersQueryValidator,
    sendInvitationValidator,
    respondInvitationValidator
};
