import User from "../models/User.js";
import Incident from "../models/Incident.js";
import Comment from "../models/Comment.js";
import Activity from "../models/Activity.js";
import RefreshTokenSession from "../models/RefreshTokenSession.js";
import Team from "../models/Team.js";
import TeamInvitation from "../models/TeamInvitation.js";
import Project from "../models/Project.js";
import ProjectMember from "../models/ProjectMember.js";
import ProjectInvitation from "../models/ProjectInvitation.js";

const initializeDatabase = async () => {
    try {
        const models = [
            User,
            Incident,
            Comment,
            Activity,
            RefreshTokenSession,
            Team,
            TeamInvitation,
            Project,
            ProjectMember,
            ProjectInvitation
        ];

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

        if (process.env.NODE_ENV !== "test") {
            const defaultHeadEmail = "admin@incidenthub.com";
            const existingHead = await User.findOne({ email: defaultHeadEmail });
            if (!existingHead) {
                await User.create({
                    name: "Team Head Admin",
                    email: defaultHeadEmail,
                    password: "Admin@1234",
                    role: "admin"
                });
                console.log("Default Team Head account seeded (admin@incidenthub.com)");
            }
        }
    } catch (error) {
        console.error("Database initialization failed:", error.message);
        throw error;
    }
};

export default initializeDatabase;