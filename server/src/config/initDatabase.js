import User from "../models/User.js";
import Incident from "../models/Incident.js";
import Comment from "../models/Comment.js";
import Activity from "../models/Activity.js";
import RefreshTokenSession from "../models/RefreshTokenSession.js";

const initializeDatabase = async () => {
    try {
        const models = [User, Incident, Comment, Activity, RefreshTokenSession];

        for (const model of models) {
            try {
                await model.createCollection();
            } catch (error) {
                if (error.code !== 48) {
                    throw error;
                }
            }
        }

        console.log("Collections initialized");

        await Promise.all(
            models.map(model => model.createIndexes())
        );

        console.log("Indexes initialized");

    } catch (error) {
        console.error("Database initialization failed:", error.message);
        throw error;
    }
};

export default initializeDatabase;