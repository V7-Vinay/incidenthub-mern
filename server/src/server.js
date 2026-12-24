import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { env, validateEnv } from "./config/env.js";
import connectDB from "./config/database.js";
import initializeDatabase from "./config/initDatabase.js";
import app from "./app.js";

/**
 * Creates a server lifecycle controller managing startup, graceful shutdown,
 * timeout enforcement, and process-level error handling.
 */
const createServerLifecycle = (deps = {}) => {
    const {
        mongooseInstance = mongoose,
        appInstance = app,
        envConfig = env,
        validateEnvFn = validateEnv,
        connectDBFn = connectDB,
        initDBFn = initializeDatabase,
        processRef = process,
        logger = console
    } = deps;

    let server = null;
    let isShuttingDown = false;
    let hasExited = false;
    let shutdownPromise = null;
    let handlersRegistered = false;

    const exitOnce = (code) => {
        if (hasExited) {
            return;
        }
        hasExited = true;
        processRef.exit(code);
    };

    const closeHttpServer = (httpServer) =>
        new Promise((resolve, reject) => {
            httpServer.close((err) => {
                if (err) {
                    return reject(err);
                }
                return resolve();
            });
        });

    const shutdown = async (reason = "SHUTDOWN", initialExitCode = 0) => {
        if (isShuttingDown) {
            logger.log(`Shutdown already in progress (ignored ${reason})`);
            return shutdownPromise;
        }

        isShuttingDown = true;
        logger.log(`Received ${reason}. Starting graceful shutdown...`);

        shutdownPromise = (async () => {
            let exitCode = initialExitCode;

            const forceExitTimer = setTimeout(() => {
                logger.error(
                    `Graceful shutdown timed out after ${envConfig.shutdownTimeoutMs}ms. Forcing exit.`
                );
                exitOnce(1);
            }, envConfig.shutdownTimeoutMs);

            if (typeof forceExitTimer.unref === "function") {
                forceExitTimer.unref();
            }

            try {
                if (server && server.listening) {
                    logger.log("Closing HTTP server...");
                    await closeHttpServer(server);
                    logger.log("HTTP server closed.");
                } else {
                    logger.log("HTTP server is not listening; skipping server close.");
                }
            } catch (err) {
                exitCode = 1;
                logger.error("Error closing HTTP server:", err.message);
            }

            try {
                if (mongooseInstance.connection.readyState !== 0) {
                    logger.log("Closing MongoDB connection...");
                    await mongooseInstance.connection.close();
                    logger.log("MongoDB connection closed.");
                }
            } catch (err) {
                exitCode = 1;
                logger.error("Error closing MongoDB connection:", err.message);
            }

            clearTimeout(forceExitTimer);
            logger.log(`Graceful shutdown complete. Exiting with code ${exitCode}.`);
            exitOnce(exitCode);
        })();

        return shutdownPromise;
    };

    const registerProcessHandlers = () => {
        if (handlersRegistered) {
            return;
        }
        handlersRegistered = true;

        processRef.on("SIGINT", () => shutdown("SIGINT", 0));
        processRef.on("SIGTERM", () => shutdown("SIGTERM", 0));

        processRef.on("unhandledRejection", (reason) => {
            const message = reason instanceof Error ? reason.message : String(reason);
            logger.error("Unhandled Promise Rejection:", message);
            shutdown("unhandledRejection", 1);
        });

        processRef.on("uncaughtException", (err) => {
            logger.error("Uncaught Exception:", err.message);
            shutdown("uncaughtException", 1);
        });
    };

    const startServer = async () => {
        registerProcessHandlers();

        try {
            validateEnvFn();
            await connectDBFn();
            await initDBFn();

            if (isShuttingDown) {
                logger.log("Shutdown requested during startup; aborting HTTP listen.");
                return null;
            }

            server = await new Promise((resolve) => {
                const srv = appInstance.listen(envConfig.port, () => {
                    logger.log(
                        `IncidentHub server running in ${envConfig.nodeEnv} mode on port ${envConfig.port}`
                    );
                    queueMicrotask(() => resolve(srv));
                });
            });

            return server;
        } catch (error) {
            logger.error("Server startup failed:", error.message);
            await shutdown("startupFailure", 1);
            return null;
        }
    };

    return {
        startServer,
        shutdown,
        registerProcessHandlers,
        getState: () => ({
            isShuttingDown,
            isListening: Boolean(server && server.listening)
        })
    };
};

const isDirectExecution = () => {
    if (!process.argv[1]) {
        return false;
    }
    return path.resolve(fileURLToPath(import.meta.url)) === path.resolve(process.argv[1]);
};

if (isDirectExecution()) {
    const lifecycle = createServerLifecycle();
    lifecycle.startServer();
}

export {
    createServerLifecycle
};
