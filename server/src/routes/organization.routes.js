import express from "express";
import { body } from "express-validator";
import authenticate from "../middleware/auth.middleware.js";
import validateRequest from "../middleware/validate.middleware.js";
import { validateObjectIdParam } from "../validators/common.validator.js";
import {
    createOrganization,
    listMyOrganizations,
    addOrganizationMember
} from "../controllers/organization.controller.js";

const router = express.Router();

router.use(authenticate);

router.post(
    "/",
    [
        body("name")
            .isString()
            .trim()
            .notEmpty()
            .withMessage("Organization name is required")
            .isLength({ max: 120 })
            .withMessage("Organization name cannot exceed 120 characters")
    ],
    validateRequest,
    createOrganization
);

router.get("/", listMyOrganizations);

router.post(
    "/:id/members",
    [
        ...validateObjectIdParam("id"),
        body("userId").optional().isMongoId().withMessage("Invalid userId"),
        body("email").optional().isEmail().withMessage("Invalid email").toLowerCase(),
        body().custom((v) => {
            if (!v?.userId && !v?.email) {
                throw new Error("Either userId or email is required");
            }
            return true;
        })
    ],
    validateRequest,
    addOrganizationMember
);

export default router;
