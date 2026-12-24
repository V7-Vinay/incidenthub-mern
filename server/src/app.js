import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";

import { env } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import notFoundHandler from "./middleware/notFound.middleware.js";
import errorHandler from "./middleware/error.middleware.js";

const app = express();

// Hide Express framework signature
app.disable("x-powered-by");

// Configure trusted proxy hops only when explicitly enabled (e.g., behind a reverse proxy)
if (env.trustProxy > 0) {
    app.set("trust proxy", env.trustProxy);
}

// 1. Security HTTP headers
app.use(helmet());

// 2. CORS configuration (restricted to configured frontend origin, credential-ready)
const allowedOrigins = env.clientUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));

// 3. HTTP request logging
if (env.nodeEnv !== "test") {
    app.use(morgan(env.isProduction ? "combined" : "dev"));
}

// 4. Request body and cookie parsing
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// 5. General API rate limiting (uses in-memory store; horizontally scaled deployments will require a shared store such as Redis)
const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many requests, please try again later."
    }
});

app.use("/api", apiLimiter);

// 6. Root health/welcome route & centralized API routes
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "IncidentHub API is running",
        health: "/api/v1/health"
    });
});

app.use("/api/v1", apiRoutes);

// 7. Unknown route handler (404)
app.use(notFoundHandler);

// 8. Centralized error handler (must be registered last)
app.use(errorHandler);

export default app;
