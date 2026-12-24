import { pathToFileURL } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";

import connectDB from "../config/database.js";
import initializeDatabase from "../config/initDatabase.js";
import { runInOptionalTransaction } from "../utils/transaction.utils.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import ProjectMember from "../models/ProjectMember.js";
import Incident from "../models/Incident.js";
import Comment from "../models/Comment.js";
import Activity from "../models/Activity.js";

dotenv.config();

const DEFAULT_DEMO_PASSWORD =
    process.env.SEED_DEMO_PASSWORD?.trim() || "DemoPass123!";

const DEMO_USERS = [
    { name: "Alex Morgan", email: "alex.morgan@incidenthub.demo", role: "engineer" },
    { name: "Sarah Chen", email: "sarah.chen@incidenthub.demo", role: "engineer" },
    { name: "James Wilson", email: "james.wilson@incidenthub.demo", role: "engineer" },
    { name: "Emily Davis", email: "emily.davis@incidenthub.demo", role: "engineer" },
    { name: "Daniel Brown", email: "daniel.brown@incidenthub.demo", role: "engineer" },
    { name: "Olivia Taylor", email: "olivia.taylor@incidenthub.demo", role: "engineer" },
    { name: "Noah Anderson", email: "noah.anderson@incidenthub.demo", role: "engineer" },
    { name: "Sophia Martinez", email: "sophia.martinez@incidenthub.demo", role: "engineer" },
    { name: "Ethan Thomas", email: "ethan.thomas@incidenthub.demo", role: "engineer" },
    { name: "Ava Robinson", email: "ava.robinson@incidenthub.demo", role: "engineer" }
];

const DEMO_PROJECTS = [
    {
        name: "IncidentHub Backend",
        description:
            "Core REST API, authentication, session rotation, and MongoDB persistence services.",
        headEmail: "alex.morgan@incidenthub.demo",
        memberEmails: [
            "james.wilson@incidenthub.demo",
            "emily.davis@incidenthub.demo",
            "daniel.brown@incidenthub.demo",
            "noah.anderson@incidenthub.demo"
        ]
    },
    {
        name: "IncidentHub Frontend",
        description:
            "React + Vite web application, routing, dashboard analytics, and incident workflows.",
        headEmail: "alex.morgan@incidenthub.demo",
        memberEmails: [
            "olivia.taylor@incidenthub.demo",
            "sophia.martinez@incidenthub.demo",
            "ethan.thomas@incidenthub.demo",
            "ava.robinson@incidenthub.demo"
        ]
    },
    {
        name: "Infrastructure Monitoring",
        description:
            "Cluster health, database telemetry, proxy latency, and alert ingestion pipelines.",
        headEmail: "sarah.chen@incidenthub.demo",
        memberEmails: [
            "james.wilson@incidenthub.demo",
            "emily.davis@incidenthub.demo",
            "olivia.taylor@incidenthub.demo",
            "ethan.thomas@incidenthub.demo",
            "sophia.martinez@incidenthub.demo",
            "ava.robinson@incidenthub.demo"
        ]
    }
];

const DEMO_INCIDENTS = [
    // IncidentHub Backend (6)
    {
        projectName: "IncidentHub Backend",
        title: "API returning intermittent 500 errors on /api/v1/incidents",
        description:
            "Burst traffic triggers unhandled promise rejections when populating assignee fields on archived project lookups.",
        severity: "critical",
        status: "in_progress",
        category: "application",
        affectedService: "incident-api",
        reporterEmail: "james.wilson@incidenthub.demo",
        assigneeEmail: "emily.davis@incidenthub.demo",
        comments: [
            {
                authorEmail: "emily.davis@incidenthub.demo",
                content: "Reproduced under concurrent load; isolating the populate query path."
            },
            {
                authorEmail: "alex.morgan@incidenthub.demo",
                content: "Please add regression coverage before promoting the fix."
            }
        ]
    },
    {
        projectName: "IncidentHub Backend",
        title: "Authentication token refresh failure across concurrent tabs",
        description:
            "Opening two browser tabs simultaneously causes the second refresh request to trigger false-positive reuse detection.",
        severity: "high",
        status: "resolved",
        category: "security",
        affectedService: "auth-service",
        reporterEmail: "daniel.brown@incidenthub.demo",
        assigneeEmail: "james.wilson@incidenthub.demo",
        comments: [
            {
                authorEmail: "james.wilson@incidenthub.demo",
                content: "Switched session claiming to atomic findOneAndUpdate and added cross-tab locking."
            }
        ]
    },
    {
        projectName: "IncidentHub Backend",
        title: "Project member access restriction failure after role change",
        description:
            "Removed members still retained stale incident assignments on open tickets until manual reassignment.",
        severity: "high",
        status: "closed",
        category: "security",
        affectedService: "project-rbac",
        reporterEmail: "alex.morgan@incidenthub.demo",
        assigneeEmail: "noah.anderson@incidenthub.demo",
        comments: [
            {
                authorEmail: "noah.anderson@incidenthub.demo",
                content: "Active incidents are now automatically unassigned on member removal with activity audit logs."
            }
        ]
    },
    {
        projectName: "IncidentHub Backend",
        title: "Invitation email token validation returning 500 on malformed hex",
        description:
            "Malformed invitation tokens without minimum length cause an unexpected lookup error instead of 404.",
        severity: "medium",
        status: "open",
        category: "application",
        affectedService: "invitation-service",
        reporterEmail: "emily.davis@incidenthub.demo",
        assigneeEmail: "daniel.brown@incidenthub.demo",
        comments: []
    },
    {
        projectName: "IncidentHub Backend",
        title: "Missing incident activity records on partial comment write failure",
        description:
            "Comment creation and activity insertion executed outside a shared transaction on replica sets.",
        severity: "medium",
        status: "resolved",
        category: "database",
        affectedService: "activity-logger",
        reporterEmail: "noah.anderson@incidenthub.demo",
        assigneeEmail: "emily.davis@incidenthub.demo",
        comments: []
    },
    {
        projectName: "IncidentHub Backend",
        title: "Rate limiter misclassifying client IPs behind reverse proxy",
        description:
            "Render reverse proxy X-Forwarded-For headers were ignored when TRUST_PROXY defaulted to 0.",
        severity: "low",
        status: "open",
        category: "infrastructure",
        affectedService: "express-gateway",
        reporterEmail: "daniel.brown@incidenthub.demo",
        assigneeEmail: null,
        comments: []
    },

    // IncidentHub Frontend (6)
    {
        projectName: "IncidentHub Frontend",
        title: "Dashboard analytics loading slowly on large incident datasets",
        description:
            "Recharts SeverityChart re-renders on every project selector hover, delaying initial paint by 1.8s.",
        severity: "high",
        status: "in_progress",
        category: "application",
        affectedService: "analytics-dashboard",
        reporterEmail: "olivia.taylor@incidenthub.demo",
        assigneeEmail: "sophia.martinez@incidenthub.demo",
        comments: [
            {
                authorEmail: "sophia.martinez@incidenthub.demo",
                content: "Memoizing chart data transforms and lazy-loading the analytics bundle."
            }
        ]
    },
    {
        projectName: "IncidentHub Frontend",
        title: "Frontend navigation issue on direct deep-link refresh",
        description:
            "Refreshing /incidents/:id or /invitations/:token on static hosting returned 404 before SPA rewrite rules.",
        severity: "critical",
        status: "resolved",
        category: "application",
        affectedService: "spa-router",
        reporterEmail: "ethan.thomas@incidenthub.demo",
        assigneeEmail: "ava.robinson@incidenthub.demo",
        comments: [
            {
                authorEmail: "ava.robinson@incidenthub.demo",
                content: "Added client/vercel.json rewrite rule excluding /assets/ and /favicon.svg."
            }
        ]
    },
    {
        projectName: "IncidentHub Frontend",
        title: "Incorrect incident status transition button visible for closed tickets",
        description:
            "UI briefly displays 'Resolved' as a valid transition from 'closed' status before backend rejects with 400.",
        severity: "medium",
        status: "open",
        category: "application",
        affectedService: "incident-details-ui",
        reporterEmail: "ava.robinson@incidenthub.demo",
        assigneeEmail: "olivia.taylor@incidenthub.demo",
        comments: []
    },
    {
        projectName: "IncidentHub Frontend",
        title: "Project selector resets after page reload in Safari private mode",
        description:
            "SessionStorage fallback selects archived project when stored projectId is no longer accessible.",
        severity: "low",
        status: "closed",
        category: "application",
        affectedService: "project-context",
        reporterEmail: "sophia.martinez@incidenthub.demo",
        assigneeEmail: "ethan.thomas@incidenthub.demo",
        comments: []
    },
    {
        projectName: "IncidentHub Frontend",
        title: "Cross-origin refresh cookie blocked without SameSite=None",
        description:
            "Vercel frontend failed silent session bootstrap against Render backend due to SameSite=Strict.",
        severity: "critical",
        status: "resolved",
        category: "security",
        affectedService: "auth-bootstrap",
        reporterEmail: "alex.morgan@incidenthub.demo",
        assigneeEmail: "olivia.taylor@incidenthub.demo",
        comments: [
            {
                authorEmail: "alex.morgan@incidenthub.demo",
                content: "Updated production cookie policy to SameSite=None; Secure with CSRF Origin verification."
            }
        ]
    },
    {
        projectName: "IncidentHub Frontend",
        title: "Pagination controls stay disabled after clearing search filter",
        description:
            "Clearing the incident search bar does not reset page index to 1 when totalPages shrinks.",
        severity: "low",
        status: "open",
        category: "other",
        affectedService: "incidents-table",
        reporterEmail: "ethan.thomas@incidenthub.demo",
        assigneeEmail: null,
        comments: []
    },

    // Infrastructure Monitoring (6)
    {
        projectName: "Infrastructure Monitoring",
        title: "MongoDB connection timeout during Atlas primary election",
        description:
            "Server selection timed out after 10s during scheduled Atlas cluster maintenance window.",
        severity: "critical",
        status: "in_progress",
        category: "database",
        affectedService: "mongodb-atlas-cluster",
        reporterEmail: "sarah.chen@incidenthub.demo",
        assigneeEmail: "james.wilson@incidenthub.demo",
        comments: [
            {
                authorEmail: "james.wilson@incidenthub.demo",
                content: "Monitoring replica set failover recovery times and driver pool settings."
            }
        ]
    },
    {
        projectName: "Infrastructure Monitoring",
        title: "High API response latency on /api/v1/incidents/stats",
        description:
            "p95 latency spiked above 1.4s due to unindexed aggregation on large project incident sets.",
        severity: "high",
        status: "open",
        category: "infrastructure",
        affectedService: "metrics-aggregator",
        reporterEmail: "emily.davis@incidenthub.demo",
        assigneeEmail: "ethan.thomas@incidenthub.demo",
        comments: []
    },
    {
        projectName: "Infrastructure Monitoring",
        title: "Health check endpoint reporting 503 during cold start",
        description:
            "Render readiness probe hit /api/v1/health before Mongoose finished initial index synchronization.",
        severity: "medium",
        status: "resolved",
        category: "infrastructure",
        affectedService: "health-probe",
        reporterEmail: "olivia.taylor@incidenthub.demo",
        assigneeEmail: "emily.davis@incidenthub.demo",
        comments: []
    },
    {
        projectName: "Infrastructure Monitoring",
        title: "Intermittent DNS resolution failures to external webhook sink",
        description:
            "Outbound alert notifications timed out for 4 minutes in us-east worker pool.",
        severity: "high",
        status: "closed",
        category: "network",
        affectedService: "alert-dispatcher",
        reporterEmail: "sophia.martinez@incidenthub.demo",
        assigneeEmail: "ava.robinson@incidenthub.demo",
        comments: []
    },
    {
        projectName: "Infrastructure Monitoring",
        title: "TLS certificate expiration warning on staging telemetry ingress",
        description:
            "Automated renewal job failed due to stale ACME challenge TXT record.",
        severity: "medium",
        status: "open",
        category: "security",
        affectedService: "telemetry-ingress",
        reporterEmail: "ava.robinson@incidenthub.demo",
        assigneeEmail: "sophia.martinez@incidenthub.demo",
        comments: []
    },
    {
        projectName: "Infrastructure Monitoring",
        title: "Log forwarder buffer saturation during peak incident ingest",
        description:
            "Morgan access logs queued in stdout buffer during synthetic load test.",
        severity: "low",
        status: "open",
        category: "infrastructure",
        affectedService: "log-forwarder",
        reporterEmail: "james.wilson@incidenthub.demo",
        assigneeEmail: null,
        comments: []
    }
];

const assertSafeProductionExecution = (argv = process.argv) => {
    const nodeEnv = process.env.NODE_ENV?.trim() || "development";
    const isProduction = nodeEnv === "production";
    const hasCliConfirm = argv.includes("--confirm-production");
    const hasEnvConfirm = process.env.SEED_CONFIRM_PRODUCTION === "true";

    if (isProduction && !hasCliConfirm && !hasEnvConfirm) {
        throw new Error(
            "Refusing to run seed script in NODE_ENV=production without explicit confirmation. Pass --confirm-production or set SEED_CONFIRM_PRODUCTION=true."
        );
    }
};

const seedDatabase = async () => {
    const dbName = mongoose.connection.name || process.env.MONGODB_DB_NAME?.trim();
    console.log(`Starting idempotent demo seed on database: "${dbName}"`);

    const stats = {
        usersCreated: 0,
        usersExisting: 0,
        projectsCreated: 0,
        projectsExisting: 0,
        membershipsCreated: 0,
        incidentsCreated: 0,
        incidentsExisting: 0,
        commentsCreated: 0,
        activitiesCreated: 0
    };

    // 1. Users (never overwrite existing users or passwords)
    const userByEmail = new Map();
    for (const userDef of DEMO_USERS) {
        const normalizedEmail = userDef.email.toLowerCase();
        let user = await User.findOne({ email: normalizedEmail });
        if (user) {
            stats.usersExisting += 1;
        } else {
            user = await User.create({
                name: userDef.name,
                email: normalizedEmail,
                password: DEFAULT_DEMO_PASSWORD,
                role: userDef.role,
                isActive: true
            });
            stats.usersCreated += 1;
        }
        userByEmail.set(normalizedEmail, user);
    }

    // 2. Projects & ProjectMembers
    const projectByName = new Map();
    for (const projDef of DEMO_PROJECTS) {
        const headUser = userByEmail.get(projDef.headEmail);
        let project = await Project.findOne({
            name: projDef.name,
            createdBy: headUser._id
        });

        if (project) {
            stats.projectsExisting += 1;
        } else {
            project = await Project.create({
                name: projDef.name,
                description: projDef.description,
                createdBy: headUser._id
            });
            stats.projectsCreated += 1;
        }
        projectByName.set(projDef.name, project);

        const desiredMembers = [
            { user: headUser, role: "project_head" },
            ...projDef.memberEmails.map((email) => ({
                user: userByEmail.get(email),
                role: "member"
            }))
        ];

        for (const entry of desiredMembers) {
            const existingMembership = await ProjectMember.findOne({
                projectId: project._id,
                userId: entry.user._id
            });
            if (!existingMembership) {
                await ProjectMember.create({
                    projectId: project._id,
                    userId: entry.user._id,
                    role: entry.role
                });
                stats.membershipsCreated += 1;
            }
        }
    }

    // 3. Incidents, Comments & Activities (idempotent by projectId + title)
    for (const incDef of DEMO_INCIDENTS) {
        const project = projectByName.get(incDef.projectName);
        const reporter = userByEmail.get(incDef.reporterEmail);
        const assignee = incDef.assigneeEmail
            ? userByEmail.get(incDef.assigneeEmail)
            : null;

        const existingIncident = await Incident.findOne({
            projectId: project._id,
            title: incDef.title
        });

        if (existingIncident) {
            stats.incidentsExisting += 1;
            continue;
        }

        const isResolvedOrClosed =
            incDef.status === "resolved" || incDef.status === "closed";

        await runInOptionalTransaction(async (session) => {
            const opts = session ? { session } : {};

            const [createdIncident] = await Incident.create(
                [
                    {
                        projectId: project._id,
                        title: incDef.title,
                        description: incDef.description,
                        severity: incDef.severity,
                        status: incDef.status,
                        category: incDef.category,
                        affectedService: incDef.affectedService,
                        reportedBy: reporter._id,
                        assignedTo: assignee ? assignee._id : null,
                        resolvedAt: isResolvedOrClosed ? new Date() : null
                    }
                ],
                opts
            );
            stats.incidentsCreated += 1;

            const activities = [
                {
                    incidentId: createdIncident._id,
                    performedBy: reporter._id,
                    action: "INCIDENT_CREATED",
                    description: `Incident created with severity '${createdIncident.severity}'`,
                    metadata: {
                        demoSeed: true,
                        projectId: project._id.toString(),
                        severity: createdIncident.severity,
                        category: createdIncident.category,
                        ...(assignee
                            ? { assignedTo: assignee._id.toString() }
                            : {})
                    }
                }
            ];

            if (assignee) {
                activities.push({
                    incidentId: createdIncident._id,
                    performedBy: project.createdBy,
                    action: "ENGINEER_ASSIGNED",
                    description: `Assigned to engineer ${assignee.name}`,
                    metadata: {
                        demoSeed: true,
                        from: null,
                        to: assignee._id.toString()
                    }
                });
            }

            if (incDef.status !== "open") {
                const statusAction =
                    incDef.status === "resolved"
                        ? "INCIDENT_RESOLVED"
                        : incDef.status === "closed"
                          ? "INCIDENT_CLOSED"
                          : "STATUS_CHANGED";
                activities.push({
                    incidentId: createdIncident._id,
                    performedBy: assignee ? assignee._id : reporter._id,
                    action: statusAction,
                    description: `Status changed from 'open' to '${incDef.status}'`,
                    metadata: {
                        demoSeed: true,
                        from: "open",
                        to: incDef.status
                    }
                });
            }

            for (const commDef of incDef.comments) {
                const author = userByEmail.get(commDef.authorEmail);
                const [createdComment] = await Comment.create(
                    [
                        {
                            incidentId: createdIncident._id,
                            userId: author._id,
                            content: commDef.content
                        }
                    ],
                    opts
                );
                stats.commentsCreated += 1;

                activities.push({
                    incidentId: createdIncident._id,
                    performedBy: author._id,
                    action: "COMMENT_ADDED",
                    description: "Added a comment",
                    metadata: {
                        demoSeed: true,
                        commentId: createdComment._id.toString()
                    }
                });
            }

            await Activity.insertMany(activities, opts);
            stats.activitiesCreated += activities.length;
        });
    }

    console.log("Demo seed summary:", stats);
    return stats;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const run = async () => {
        try {
            assertSafeProductionExecution(process.argv);
            const targetDbName = process.env.MONGODB_DB_NAME?.trim();
            console.log(`Target database: ${targetDbName || "(unset)"}`);

            await connectDB();
            await initializeDatabase();
            await seedDatabase();
        } finally {
            if (mongoose.connection.readyState !== 0) {
                await mongoose.connection.close();
                console.log("MongoDB connection closed.");
            }
        }
    };

    run().catch((err) => {
        console.error("Database seeding failed:", err.message);
        process.exit(1);
    });
}

export {
    DEMO_USERS,
    DEMO_PROJECTS,
    DEMO_INCIDENTS,
    assertSafeProductionExecution,
    seedDatabase
};
