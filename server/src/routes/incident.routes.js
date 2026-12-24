import express from "express";
import authenticate from "../middleware/auth.middleware.js";
import validateRequest from "../middleware/validate.middleware.js";
import { validateObjectIdParam } from "../validators/common.validator.js";
import {
    createIncidentValidator,
    updateIncidentValidator,
    assignIncidentValidator,
    updateStatusValidator,
    createCommentValidator,
    paginationQueryValidator,
    listIncidentsValidator,
    statsQueryValidator
} from "../validators/incident.validator.js";
import {
    createIncident,
    listIncidents,
    getIncidentById,
    updateIncident,
    deleteIncident,
    assignIncident,
    updateIncidentStatus,
    addComment,
    listComments,
    listActivity,
    getIncidentStats
} from "../controllers/incident.controller.js";

const router = express.Router();

router.use(authenticate);

// Statistics route must be declared before /:id
router.get("/stats", statsQueryValidator, validateRequest, getIncidentStats);

router.post("/", createIncidentValidator, validateRequest, createIncident);
router.get("/", listIncidentsValidator, validateRequest, listIncidents);

router.get(
    "/:id",
    validateObjectIdParam("id"),
    validateRequest,
    getIncidentById
);
router.patch("/:id", updateIncidentValidator, validateRequest, updateIncident);
router.delete(
    "/:id",
    validateObjectIdParam("id"),
    validateRequest,
    deleteIncident
);

router.patch(
    "/:id/assign",
    assignIncidentValidator,
    validateRequest,
    assignIncident
);
router.patch(
    "/:id/status",
    updateStatusValidator,
    validateRequest,
    updateIncidentStatus
);

router.post(
    "/:id/comments",
    createCommentValidator,
    validateRequest,
    addComment
);
router.get(
    "/:id/comments",
    paginationQueryValidator,
    validateRequest,
    listComments
);

router.get(
    "/:id/activity",
    paginationQueryValidator,
    validateRequest,
    listActivity
);

export default router;
