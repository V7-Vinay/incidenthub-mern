import mongoose from "mongoose";

/**
 * Runs an async operation inside a MongoDB transaction when supported (replica set / Atlas),
 * falling back cleanly on standalone MongoDB instances that do not support transactions.
 */
const runInOptionalTransaction = async (work) => {
    const session = await mongoose.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result;
    } catch (error) {
        const isUnsupportedTxn =
            error.code === 20 ||
            error.codeName === "IllegalOperation" ||
            error.message?.includes("Transaction numbers are only allowed");

        if (isUnsupportedTxn) {
            return work(null);
        }
        throw error;
    } finally {
        await session.endSession();
    }
};

export { runInOptionalTransaction };
