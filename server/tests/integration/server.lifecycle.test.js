import { jest, describe, test, expect } from "@jest/globals";
import { EventEmitter } from "events";
import { createServerLifecycle } from "../../src/server.js";

const createMockDeps = (overrides = {}) => {
    const processRef = new EventEmitter();
    processRef.exit = jest.fn();

    const mockHttpServer = {
        listening: true,
        close: jest.fn((cb) => cb())
    };

    const appInstance = {
        listen: jest.fn((port, cb) => {
            if (cb) cb();
            return mockHttpServer;
        })
    };

    const mongooseInstance = {
        connection: {
            readyState: 1,
            close: jest.fn().mockResolvedValue(undefined)
        }
    };

    const logger = {
        log: jest.fn(),
        error: jest.fn()
    };

    return {
        deps: {
            mongooseInstance,
            appInstance,
            envConfig: {
                nodeEnv: "test",
                port: 5000,
                shutdownTimeoutMs: 50
            },
            validateEnvFn: jest.fn(),
            connectDBFn: jest.fn().mockResolvedValue(undefined),
            initDBFn: jest.fn().mockResolvedValue(undefined),
            processRef,
            logger,
            ...overrides
        },
        processRef,
        mockHttpServer,
        mongooseInstance,
        logger
    };
};

describe("Server Lifecycle & Graceful Shutdown", () => {
    test("SIGINT triggers graceful shutdown, closes HTTP server and MongoDB, and exits 0", async () => {
        const { deps, processRef, mockHttpServer, mongooseInstance } = createMockDeps();
        const lifecycle = createServerLifecycle(deps);

        await lifecycle.startServer();
        processRef.emit("SIGINT");

        await new Promise((r) => setTimeout(r, 20));

        expect(mockHttpServer.close).toHaveBeenCalledTimes(1);
        expect(mongooseInstance.connection.close).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(0);
    });

    test("SIGTERM triggers graceful shutdown, closes HTTP server and MongoDB, and exits 0", async () => {
        const { deps, processRef, mockHttpServer, mongooseInstance } = createMockDeps();
        const lifecycle = createServerLifecycle(deps);

        await lifecycle.startServer();
        processRef.emit("SIGTERM");

        await new Promise((r) => setTimeout(r, 20));

        expect(mockHttpServer.close).toHaveBeenCalledTimes(1);
        expect(mongooseInstance.connection.close).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(0);
    });

    test("repeated shutdown signals do not execute cleanup twice", async () => {
        const { deps, processRef, mockHttpServer, mongooseInstance } = createMockDeps();
        const lifecycle = createServerLifecycle(deps);

        await lifecycle.startServer();
        const p1 = lifecycle.shutdown("SIGINT", 0);
        const p2 = lifecycle.shutdown("SIGTERM", 0);
        await Promise.all([p1, p2]);

        expect(mockHttpServer.close).toHaveBeenCalledTimes(1);
        expect(mongooseInstance.connection.close).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledTimes(1);
    });

    test("forces exit with code 1 when shutdown timeout expires", async () => {
        const { deps, processRef, mockHttpServer } = createMockDeps();
        // Simulate server.close never calling back
        mockHttpServer.close = jest.fn();

        const lifecycle = createServerLifecycle(deps);
        await lifecycle.startServer();

        lifecycle.shutdown("SIGTERM", 0);
        await new Promise((r) => setTimeout(r, 80));

        expect(processRef.exit).toHaveBeenCalledWith(1);
        expect(deps.logger.error).toHaveBeenCalledWith(
            expect.stringContaining("Graceful shutdown timed out")
        );
    });

    test("logs HTTP server close error, still closes MongoDB, and exits with code 1", async () => {
        const { deps, processRef, mockHttpServer, mongooseInstance, logger } = createMockDeps();
        mockHttpServer.close = jest.fn((cb) => cb(new Error("Close failure")));

        const lifecycle = createServerLifecycle(deps);
        await lifecycle.startServer();
        await lifecycle.shutdown("SIGTERM", 0);

        expect(logger.error).toHaveBeenCalledWith(
            "Error closing HTTP server:",
            "Close failure"
        );
        expect(mongooseInstance.connection.close).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(1);
    });

    test("logs MongoDB disconnection error and exits with code 1", async () => {
        const { deps, processRef, mongooseInstance, logger } = createMockDeps();
        mongooseInstance.connection.close = jest
            .fn()
            .mockRejectedValue(new Error("Mongo close failed"));

        const lifecycle = createServerLifecycle(deps);
        await lifecycle.startServer();
        await lifecycle.shutdown("SIGINT", 0);

        expect(logger.error).toHaveBeenCalledWith(
            "Error closing MongoDB connection:",
            "Mongo close failed"
        );
        expect(processRef.exit).toHaveBeenCalledWith(1);
    });

    test("handles shutdown signal received during startup before HTTP listen", async () => {
        let resolveConnect;
        const { deps, processRef, mongooseInstance } = createMockDeps({
            connectDBFn: jest.fn(
                () =>
                    new Promise((resolve) => {
                        resolveConnect = resolve;
                    })
            )
        });

        const lifecycle = createServerLifecycle(deps);
        const startPromise = lifecycle.startServer();

        // Trigger SIGTERM while connectDB is still pending
        processRef.emit("SIGTERM");
        resolveConnect();
        const server = await startPromise;

        expect(server).toBeNull();
        expect(deps.appInstance.listen).not.toHaveBeenCalled();
        expect(mongooseInstance.connection.close).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(0);
    });

    test("handles unhandledRejection and uncaughtException by shutting down with code 1", async () => {
        const { deps: deps1, processRef: proc1, logger: log1 } = createMockDeps();
        const lc1 = createServerLifecycle(deps1);
        await lc1.startServer();
        proc1.emit("unhandledRejection", new Error("Async boom"));
        await new Promise((r) => setTimeout(r, 20));
        expect(log1.error).toHaveBeenCalledWith("Unhandled Promise Rejection:", "Async boom");
        expect(proc1.exit).toHaveBeenCalledWith(1);

        const { deps: deps2, processRef: proc2, logger: log2 } = createMockDeps();
        const lc2 = createServerLifecycle(deps2);
        await lc2.startServer();
        proc2.emit("uncaughtException", new Error("Sync boom"));
        await new Promise((r) => setTimeout(r, 20));
        expect(log2.error).toHaveBeenCalledWith("Uncaught Exception:", "Sync boom");
        expect(proc2.exit).toHaveBeenCalledWith(1);
    });

    test("handles MongoDB startup failure via lifecycle shutdown without calling connection.close when disconnected", async () => {
        const { deps, processRef, mongooseInstance, logger } = createMockDeps({
            connectDBFn: jest.fn().mockRejectedValue(new Error("MongoDB unreachable"))
        });
        mongooseInstance.connection.readyState = 0;

        const lifecycle = createServerLifecycle(deps);
        const server = await lifecycle.startServer();

        expect(server).toBeNull();
        expect(logger.error).toHaveBeenCalledWith("Server startup failed:", "MongoDB unreachable");
        expect(mongooseInstance.connection.close).not.toHaveBeenCalled();
        expect(processRef.exit).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(1);
    });

    test("calls process.exit only once even if timeout fires before late server.close callback", async () => {
        let closeCallback;
        const { deps, processRef, mockHttpServer } = createMockDeps();
        mockHttpServer.close = jest.fn((cb) => {
            closeCallback = cb;
        });

        const lifecycle = createServerLifecycle(deps);
        await lifecycle.startServer();

        const shutdownPromise = lifecycle.shutdown("SIGTERM", 0);
        await new Promise((r) => setTimeout(r, 80));

        // Timeout should have exited once with 1
        expect(processRef.exit).toHaveBeenCalledTimes(1);
        expect(processRef.exit).toHaveBeenCalledWith(1);

        // Now resolve the late server.close callback
        closeCallback();
        await shutdownPromise;

        // Exit guard ensures process.exit is still only called once
        expect(processRef.exit).toHaveBeenCalledTimes(1);
    });
});
