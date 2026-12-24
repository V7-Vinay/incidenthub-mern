import express from "express";
import validateRequest from "../middleware/validate.middleware.js";
import authenticate from "../middleware/auth.middleware.js";
import {
    registerValidator,
    loginValidator
} from "../validators/auth.validator.js";
import {
    register,
    registerTeamHead,
    login,
    refresh,
    logout,
    getMe
} from "../controllers/auth.controller.js";

const router = express.Router();

router.post("/register", registerValidator, validateRequest, register);
router.post("/register-team-head", registerValidator, validateRequest, registerTeamHead);
router.post("/login", loginValidator, validateRequest, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", authenticate, getMe);

export default router;
