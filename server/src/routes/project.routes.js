import express from "express";
import authenticate from "../middleware/auth.middleware.js";
import validateRequest from "../middleware/validate.middleware.js";
import { validateObjectIdParam } from "../validators/common.validator.js";
import {
    createProjectValidator,
    updateProjectValidator,
    createProjectInvitationValidator,
    availableProjectUsersValidator
} from "../validators/project.validator.js";
import {
    createProject,
    listProjects,
    getProjectById,
    updateProject,
    archiveProject,
    createInvitation,
    listProjectInvitations,
    revokeInvitation,
    removeProjectMember,
    getAvailableProjectUsers
} from "../controllers/project.controller.js";

const router = express.Router();

router.use(authenticate);

router.get(
    "/:id/available-users",
    availableProjectUsersValidator,
    validateRequest,
    getAvailableProjectUsers
);

router.post("/", createProjectValidator, validateRequest, createProject);
router.get("/", listProjects);
router.get("/:id", validateObjectIdParam("id"), validateRequest, getProjectById);
router.patch("/:id", updateProjectValidator, validateRequest, updateProject);
router.delete("/:id", validateObjectIdParam("id"), validateRequest, archiveProject);

router.get(
    "/:id/available-users",
    availableProjectUsersValidator,
    validateRequest,
    getAvailableProjectUsers
);

router.post(
    "/:id/invitations",
    createProjectInvitationValidator,
    validateRequest,
    createInvitation
);
router.get(
    "/:id/invitations",
    validateObjectIdParam("id"),
    validateRequest,
    listProjectInvitations
);
router.delete(
    "/:id/invitations/:invitationId",
    validateObjectIdParam("id"),
    validateObjectIdParam("invitationId"),
    validateRequest,
    revokeInvitation
);

router.delete(
    "/:id/members/:userId",
    validateObjectIdParam("id"),
    validateObjectIdParam("userId"),
    validateRequest,
    removeProjectMember
);

export default router;
