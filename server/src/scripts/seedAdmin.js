import { pathToFileURL } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "../models/User.js";

dotenv.config();

/**
 * Explicit environment-driven admin provisioning script.
 * Requires SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (>= 8 chars).
 */
const seedAdmin = async () => {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    const name = process.env.SEED_ADMIN_NAME?.trim() || "Platform Administrator";

    if (!email || !password || password.length < 8) {
        throw new Error(
            "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (min 8 chars) are required"
        );
    }

    const existing = await User.findOne({ email });
    if (existing) {
        console.log(`Admin account already exists for ${email}`);
        return existing;
    }

    const user = await User.create({
        name,
        email,
        password,
        role: "admin"
    });
    console.log(`Provisioned admin account: ${email}`);
    return user;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const run = async () => {
        const uri = process.env.MONGODB_URI?.trim();
        const dbName = process.env.MONGODB_DB_NAME?.trim();
        if (!uri || !dbName) {
            throw new Error("MONGODB_URI and MONGODB_DB_NAME are required");
        }
        await mongoose.connect(uri, { dbName });
        await seedAdmin();
        await mongoose.disconnect();
    };
    run().catch((err) => {
        console.error("Admin provisioning failed:", err.message);
        process.exit(1);
    });
}

export { seedAdmin };
