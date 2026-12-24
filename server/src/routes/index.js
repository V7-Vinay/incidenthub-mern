import express from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import incidentRoutes from "./incident.routes.js";
import teamRoutes from "./team.routes.js";
import projectRoutes from "./project.routes.js";
import invitationRoutes from "./invitation.routes.js";
import organizationRoutes from "./organization.routes.js";

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/incidents", incidentRoutes);
router.use("/teams", teamRoutes);
router.use("/projects", projectRoutes);
router.use("/invitations", invitationRoutes);
router.use("/organizations", organizationRoutes);

export default router;
