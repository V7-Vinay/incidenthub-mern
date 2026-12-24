import express from "express";
import authenticate from "../middleware/auth.middleware.js";
import authorize from "../middleware/authorize.middleware.js";
import validateRequest from "../middleware/validate.middleware.js";
import { validateObjectIdParam } from "../validators/common.validator.js";
import {
    availableUsersQueryValidator,
    sendInvitationValidator,
    respondInvitationValidator
} from "../validators/team.validator.js";
import {
    getMyTeam,
    getAvailableUsers,
    sendInvitation,
    listPendingInvitations,
    cancelInvitation,
    removeMember,
    listIncomingInvitations,
    respondToInvitation
} from "../controllers/team.controller.js";

const router = express.Router();

router.use(authenticate);

// Shared team view & incoming invitations for any authenticated user
router.get("/my-team", getMyTeam);
router.get("/invitations/incoming", listIncomingInvitations);
router.patch(
    "/invitations/:invitationId/respond",
    respondInvitationValidator,
    validateRequest,
    respondToInvitation
);

// Team Head (admin) directory & invitation management
router.get(
    "/available-users",
    authorize("admin"),
    availableUsersQueryValidator,
    validateRequest,
    getAvailableUsers
);
router.get("/invitations/pending", authorize("admin"), listPendingInvitations);
router.post(
    "/invitations",
    authorize("admin"),
    sendInvitationValidator,
    validateRequest,
    sendInvitation
);
router.delete(
    "/invitations/:invitationId",
    authorize("admin"),
    validateObjectIdParam("invitationId"),
    validateRequest,
    cancelInvitation
);
router.delete(
    "/members/:memberId",
    authorize("admin"),
    validateObjectIdParam("memberId"),
    validateRequest,
    removeMember
);

export default router;
