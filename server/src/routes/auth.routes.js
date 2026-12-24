import express from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "../config/env.js";
import validateRequest from "../middleware/validate.middleware.js";
import authenticate from "../middleware/auth.middleware.js";
import { verifyCookieCsrfOrigin } from "../middleware/csrf.middleware.js";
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

const authLimiter = rateLimit({
    windowMs: env.authRateLimitWindowMs,
    max: env.authRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many authentication attempts, please try again later."
    }
});

router.post("/register", authLimiter, registerValidator, validateRequest, register);
router.post("/register-team-head", authLimiter, registerValidator, validateRequest, registerTeamHead);
router.post("/login", authLimiter, loginValidator, validateRequest, login);
router.post("/refresh", verifyCookieCsrfOrigin, refresh);
router.post("/logout", verifyCookieCsrfOrigin, logout);
router.get("/me", authenticate, getMe);

export default router;
