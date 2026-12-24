import mongoose from "mongoose";

const DB_STATES = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting"
};

/**
 * Returns server and live Mongoose database connection health status.
 */
const getHealthStatus = (req, res) => {
    const readyState = mongoose.connection.readyState;
    const databaseStatus = DB_STATES[readyState] || "unknown";
    const isDatabaseConnected = readyState === 1;

    const statusCode = isDatabaseConnected ? 200 : 503;

    return res.status(statusCode).json({
        success: isDatabaseConnected,
        message: isDatabaseConnected
            ? "IncidentHub API is running"
            : "IncidentHub API is degraded: database unavailable",
        data: {
            server: "healthy",
            database: databaseStatus,
            timestamp: new Date().toISOString()
        }
    });
};

export {
    getHealthStatus
};
