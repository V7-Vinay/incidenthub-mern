import { pathToFileURL } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import ProjectMember from "../models/ProjectMember.js";
import ProjectInvitation from "../models/ProjectInvitation.js";

dotenv.config();

/**
 * Idempotently migrates legacy ProjectMember documents with role "team_head"
 * to the standardized "project_head" role, and syncs ProjectInvitation indexes
 * so the non-TTL expiresAt index replaces any legacy TTL index.
 */
const migrateProjectHeadRole = async () => {
    const result = await ProjectMember.updateMany(
        { role: "team_head" },
        { $set: { role: "project_head" } }
    );
    await ProjectInvitation.syncIndexes();
    return {
        matchedCount: result.matchedCount ?? 0,
        modifiedCount: result.modifiedCount ?? 0
    };
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const run = async () => {
        const uri = process.env.MONGODB_URI?.trim();
        const dbName = process.env.MONGODB_DB_NAME?.trim();
        if (!uri || !dbName) {
            throw new Error("MONGODB_URI and MONGODB_DB_NAME are required");
        }
        await mongoose.connect(uri, { dbName });
        const summary = await migrateProjectHeadRole();
        console.log("Migration complete:", summary);
        await mongoose.disconnect();
    };
    run().catch((err) => {
        console.error("Migration failed:", err.message);
        process.exit(1);
    });
}

export { migrateProjectHeadRole };
