import { env } from "../config/env.js";
import {
    registerUser,
    registerTeamHead as registerTeamHeadService,
    loginUser,
    refreshUserSession,
    logoutUser
} from "../services/auth.service.js";

const register = async (req, res, next) => {
    try {
        const user = await registerUser({
            name: req.body.name,
            email: req.body.email,
            password: req.body.password
        });

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: { user }
        });
    } catch (error) {
        return next(error);
    }
};

const registerTeamHead = async (req, res, next) => {
    try {
        const user = await registerTeamHeadService({
            name: req.body.name,
            email: req.body.email,
            password: req.body.password
        });

        return res.status(201).json({
            success: true,
            message: "Team Head registered successfully",
            data: { user }
        });
    } catch (error) {
        return next(error);
    }
};

const login = async (req, res, next) => {
    try {
        const result = await loginUser({
            email: req.body.email,
            password: req.body.password
        });

        res.cookie(env.refreshTokenCookieName, result.refreshToken, {
            ...env.refreshCookieOptions,
            maxAge: result.refreshCookieMaxAgeMs
        });

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: result.user,
                accessToken: result.accessToken
            }
        });
    } catch (error) {
        return next(error);
    }
};

const refresh = async (req, res, next) => {
    try {
        const rawRefreshToken = req.cookies?.[env.refreshTokenCookieName];
        const result = await refreshUserSession(rawRefreshToken);

        res.cookie(env.refreshTokenCookieName, result.refreshToken, {
            ...env.refreshCookieOptions,
            maxAge: result.refreshCookieMaxAgeMs
        });

        return res.status(200).json({
            success: true,
            message: "Token refreshed successfully",
            data: {
                user: result.user,
                accessToken: result.accessToken
            }
        });
    } catch (error) {
        res.clearCookie(env.refreshTokenCookieName, env.refreshCookieOptions);
        return next(error);
    }
};

const logout = async (req, res, next) => {
    try {
        const rawRefreshToken = req.cookies?.[env.refreshTokenCookieName];
        await logoutUser(rawRefreshToken);

        res.clearCookie(env.refreshTokenCookieName, env.refreshCookieOptions);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });
    } catch (error) {
        return next(error);
    }
};

const getMe = (req, res) =>
    res.status(200).json({
        success: true,
        data: {
            user: req.user
        }
    });

export {
    register,
    registerTeamHead,
    login,
    refresh,
    logout,
    getMe
};
