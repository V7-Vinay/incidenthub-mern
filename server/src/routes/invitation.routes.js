import express from "express";
import authenticate from "../middleware/auth.middleware.js";
import validateRequest from "../middleware/validate.middleware.js";
import {
    respondProjectInvitationValidator,
    tokenParamValidator
} from "../validators/project.validator.js";
import {
    validateInvitation,
    acceptInvitation,
    listIncomingProjectInvitations,
    respondToProjectInvitationById
} from "../controllers/project.controller.js";

const router = express.Router();

// Incoming invitations for the logged-in user (must be before /:token)
router.get("/incoming", authenticate, listIncomingProjectInvitations);
router.patch(
    "/by-id/:invitationId/respond",
    authenticate,
    respondProjectInvitationValidator,
    validateRequest,
    respondToProjectInvitationById
);

router.get("/:token", tokenParamValidator, validateRequest, validateInvitation);
router.post(
    "/:token/accept",
    authenticate,
    tokenParamValidator,
    validateRequest,
    acceptInvitation
);

export default router;
