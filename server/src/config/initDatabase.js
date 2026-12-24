const User = require("../models/User");
const Incident = require("../models/Incident");
const Comment = require("../models/Comment");
const Activity = require("../models/Activity");

const initializeDatabase = async () => {
    try {
        const models = [User, Incident, Comment, Activity];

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

module.exports = initializeDatabase;