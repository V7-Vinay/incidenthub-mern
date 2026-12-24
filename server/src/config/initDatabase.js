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
import Organization from "../models/Organization.js";
import OrganizationMember from "../models/OrganizationMember.js";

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
            Organization,
            OrganizationMember,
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
    } catch (error) {
        console.error("Database initialization failed:", error.message);
        throw error;
    }
};

export default initializeDatabase;