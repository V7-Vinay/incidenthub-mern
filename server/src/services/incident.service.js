import mongoose from "mongoose";
import Incident from "../models/Incident.js";
import User from "../models/User.js";
import Comment from "../models/Comment.js";
import Activity from "../models/Activity.js";
import ProjectMember from "../models/ProjectMember.js";
import AppError from "../utils/AppError.js";
import { runInOptionalTransaction } from "../utils/transaction.utils.js";
import {
    assertProjectAccess,
    assertProjectHead,
    getAccessibleProjectIds
} from "./project.service.js";

const SAFE_USER_FIELDS = "name email role isActive";

const ALLOWED_STATUS_TRANSITIONS = {
    open: ["in_progress", "resolved", "closed"],
    in_progress: ["open", "resolved", "closed"],
    resolved: ["open", "in_progress", "closed"],
    closed: ["open", "in_progress"]
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Verifies an assignee exists, is active, holds the engineer role,
 * and belongs to the target project.
 */
const validateEngineerAssignee = async (userId, projectId) => {
    const user = await User.findById(userId);
    if (!user) {
        throw new AppError("Assigned engineer not found", 404);
    }
    if (!user.isActive) {
        throw new AppError("Assigned user account is inactive", 400);
    }
    if (user.role !== "engineer") {
        throw new AppError(
            "Incidents can only be assigned to users with the engineer role",
            400
        );
    }

    const membership = await ProjectMember.findOne({
        projectId,
        userId: user._id
    });
    if (!membership) {
        throw new AppError(
            "Assigned engineer is not a member of this project",
            400
        );
    }

    return user;
};

const applyStatusTransition = (incident, newStatus) => {
    const previousStatus = incident.status;

    if (previousStatus === newStatus) {
        throw new AppError(
            `Incident is already in '${newStatus}' status`,
            400
        );
    }

    const allowedTargets = ALLOWED_STATUS_TRANSITIONS[previousStatus] || [];
    if (!allowedTargets.includes(newStatus)) {
        throw new AppError(
            `Invalid status transition from '${previousStatus}' to '${newStatus}'`,
            400
        );
    }

    incident.status = newStatus;

    if (newStatus === "resolved") {
        incident.resolvedAt = new Date();
    } else if (newStatus === "open" || newStatus === "in_progress") {
        incident.resolvedAt = null;
    } else if (newStatus === "closed" && !incident.resolvedAt) {
        incident.resolvedAt = new Date();
    }

    let action = "STATUS_CHANGED";
    if (newStatus === "resolved") {
        action = "INCIDENT_RESOLVED";
    } else if (newStatus === "closed") {
        action = "INCIDENT_CLOSED";
    }

    return {
        previousStatus,
        newStatus,
        action
    };
};

const createIncident = async (payload, actor) => {
    const { project, membership } = await assertProjectAccess(
        payload.projectId,
        actor
    );

    if (project.isArchived) {
        throw new AppError(
            "Cannot create incidents in an archived project",
            400
        );
    }

    const isProjectHead = membership?.role === "project_head";

    let assignee = null;
    if (payload.assignedTo) {
        if (!isProjectHead) {
            throw new AppError(
                "Only the project head can assign incidents",
                403
            );
        }
        assignee = await validateEngineerAssignee(
            payload.assignedTo,
            project._id
        );
    }

    const incident = await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};

        const [createdIncident] = await Incident.create(
            [
                {
                    projectId: project._id,
                    title: payload.title,
                    description: payload.description,
                    severity: payload.severity,
                    category: payload.category,
                    affectedService: payload.affectedService,
                    status: "open",
                    reportedBy: actor.id,
                    assignedTo: assignee ? assignee._id : null,
                    resolvedAt: null
                }
            ],
            opts
        );

        await Activity.create(
            [
                {
                    incidentId: createdIncident._id,
                    performedBy: actor.id,
                    action: "INCIDENT_CREATED",
                    description: `Incident created with severity '${createdIncident.severity}'`,
                    metadata: {
                        projectId: project._id.toString(),
                        severity: createdIncident.severity,
                        category: createdIncident.category,
                        ...(assignee ? { assignedTo: assignee._id.toString() } : {})
                    }
                }
            ],
            opts
        );

        return createdIncident;
    });

    return Incident.findById(incident._id)
        .populate("projectId", "name isArchived")
        .populate("reportedBy", SAFE_USER_FIELDS)
        .populate("assignedTo", SAFE_USER_FIELDS);
};

const listIncidents = async (queryParams, actor) => {
    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 10;
    const skip = (page - 1) * limit;

    const filter = {};

    if (queryParams.projectId) {
        await assertProjectAccess(queryParams.projectId, actor);
        filter.projectId = queryParams.projectId;
    } else {
        const accessibleIds = await getAccessibleProjectIds(actor.id);
        filter.projectId = { $in: accessibleIds };
    }

    if (queryParams.status) {
        filter.status = queryParams.status;
    }
    if (queryParams.severity) {
        filter.severity = queryParams.severity;
    }
    if (queryParams.category) {
        filter.category = queryParams.category;
    }
    if (queryParams.assignedTo) {
        filter.assignedTo = queryParams.assignedTo;
    }
    if (queryParams.reportedBy) {
        filter.reportedBy = queryParams.reportedBy;
    }

    if (queryParams.search) {
        const regex = new RegExp(escapeRegex(queryParams.search.trim()), "i");
        filter.$or = [{ title: regex }, { description: regex }];
    }

    if (queryParams.from || queryParams.to) {
        filter.createdAt = {};
        if (queryParams.from) {
            filter.createdAt.$gte = new Date(queryParams.from);
        }
        if (queryParams.to) {
            filter.createdAt.$lte = new Date(queryParams.to);
        }
    }

    const sortBy = queryParams.sortBy || "createdAt";
    const sortDirection = queryParams.sortOrder === "asc" ? 1 : -1;

    const [incidents, total] = await Promise.all([
        Incident.find(filter)
            .sort({ [sortBy]: sortDirection })
            .skip(skip)
            .limit(limit)
            .populate("projectId", "name isArchived")
            .populate("reportedBy", SAFE_USER_FIELDS)
            .populate("assignedTo", SAFE_USER_FIELDS),
        Incident.countDocuments(filter)
    ]);

    return {
        incidents,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 0
        }
    };
};

const getIncidentById = async (incidentId, actor) => {
    const incident = await Incident.findById(incidentId)
        .populate("projectId", "name isArchived")
        .populate("reportedBy", SAFE_USER_FIELDS)
        .populate("assignedTo", SAFE_USER_FIELDS);

    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    await assertProjectAccess(incident.projectId._id || incident.projectId, actor);

    return incident;
};

const updateIncident = async (incidentId, payload, actor) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const { project } = await assertProjectAccess(incident.projectId, actor);
    if (project.isArchived) {
        throw new AppError("Cannot modify incidents in an archived project", 400);
    }

    const editableFields = [
        "title",
        "description",
        "severity",
        "category",
        "affectedService",
        "status"
    ];
    const hasUpdates = editableFields.some((field) => payload[field] !== undefined);
    if (!hasUpdates) {
        throw new AppError("No valid update fields provided", 400);
    }

    const activitiesToCreate = [];
    const changedGeneralFields = [];

    for (const field of ["title", "description", "category", "affectedService"]) {
        if (payload[field] !== undefined && payload[field] !== incident[field]) {
            incident[field] = payload[field];
            changedGeneralFields.push(field);
        }
    }

    if (payload.severity !== undefined && payload.severity !== incident.severity) {
        const previousSeverity = incident.severity;
        incident.severity = payload.severity;
        activitiesToCreate.push({
            incidentId: incident._id,
            performedBy: actor.id,
            action: "SEVERITY_CHANGED",
            description: `Severity changed from '${previousSeverity}' to '${payload.severity}'`,
            metadata: { from: previousSeverity, to: payload.severity }
        });
    }

    if (payload.status !== undefined && payload.status !== incident.status) {
        const transition = applyStatusTransition(incident, payload.status);
        activitiesToCreate.push({
            incidentId: incident._id,
            performedBy: actor.id,
            action: transition.action,
            description: `Status changed from '${transition.previousStatus}' to '${transition.newStatus}'`,
            metadata: {
                from: transition.previousStatus,
                to: transition.newStatus
            }
        });
    }

    if (changedGeneralFields.length > 0) {
        activitiesToCreate.push({
            incidentId: incident._id,
            performedBy: actor.id,
            action: "INCIDENT_UPDATED",
            description: `Updated fields: ${changedGeneralFields.join(", ")}`,
            metadata: { fields: changedGeneralFields }
        });
    }

    await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        await incident.save(opts);

        if (activitiesToCreate.length > 0) {
            await Activity.insertMany(activitiesToCreate, opts);
        }
    });

    return Incident.findById(incident._id)
        .populate("projectId", "name isArchived")
        .populate("reportedBy", SAFE_USER_FIELDS)
        .populate("assignedTo", SAFE_USER_FIELDS);
};

const deleteIncident = async (incidentId, actor) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const { project } = await assertProjectHead(incident.projectId, actor);
    if (project.isArchived) {
        throw new AppError("Cannot modify incidents in an archived project", 400);
    }

    await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        await Comment.deleteMany({ incidentId }, opts);
        await Activity.deleteMany({ incidentId }, opts);
        await Incident.deleteOne({ _id: incidentId }, opts);
    });
};

const assignIncident = async (incidentId, assignedTo, actor) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const { project } = await assertProjectHead(incident.projectId, actor);
    if (project.isArchived) {
        throw new AppError("Cannot modify incidents in an archived project", 400);
    }

    const previousAssignee = incident.assignedTo
        ? incident.assignedTo.toString()
        : null;

    if (assignedTo === null || assignedTo === "") {
        incident.assignedTo = null;
        await runInOptionalTransaction(async (session) => {
            const opts = session ? { session } : {};
            await incident.save(opts);

            await Activity.create(
                [
                    {
                        incidentId: incident._id,
                        performedBy: actor.id,
                        action: "ENGINEER_ASSIGNED",
                        description: "Incident unassigned",
                        metadata: { from: previousAssignee, to: null }
                    }
                ],
                opts
            );
        });
    } else {
        const engineer = await validateEngineerAssignee(
            assignedTo,
            incident.projectId
        );
        incident.assignedTo = engineer._id;
        await runInOptionalTransaction(async (session) => {
            const opts = session ? { session } : {};
            await incident.save(opts);

            await Activity.create(
                [
                    {
                        incidentId: incident._id,
                        performedBy: actor.id,
                        action: "ENGINEER_ASSIGNED",
                        description: `Assigned to engineer ${engineer.name}`,
                        metadata: {
                            from: previousAssignee,
                            to: engineer._id.toString()
                        }
                    }
                ],
                opts
            );
        });
    }

    return Incident.findById(incident._id)
        .populate("projectId", "name isArchived")
        .populate("reportedBy", SAFE_USER_FIELDS)
        .populate("assignedTo", SAFE_USER_FIELDS);
};

const updateIncidentStatus = async (incidentId, newStatus, actor) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const { project } = await assertProjectAccess(incident.projectId, actor);
    if (project.isArchived) {
        throw new AppError("Cannot modify incidents in an archived project", 400);
    }

    const transition = applyStatusTransition(incident, newStatus);
    await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};
        await incident.save(opts);

        await Activity.create(
            [
                {
                    incidentId: incident._id,
                    performedBy: actor.id,
                    action: transition.action,
                    description: `Status changed from '${transition.previousStatus}' to '${transition.newStatus}'`,
                    metadata: {
                        from: transition.previousStatus,
                        to: transition.newStatus
                    }
                }
            ],
            opts
        );
    });

    return Incident.findById(incident._id)
        .populate("projectId", "name isArchived")
        .populate("reportedBy", SAFE_USER_FIELDS)
        .populate("assignedTo", SAFE_USER_FIELDS);
};

const addComment = async (incidentId, content, actor) => {
    const incident = await Incident.findById(incidentId);
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    const { project } = await assertProjectAccess(incident.projectId, actor);
    if (project.isArchived) {
        throw new AppError("Cannot modify incidents in an archived project", 400);
    }

    const comment = await runInOptionalTransaction(async (session) => {
        const opts = session ? { session } : {};

        const [createdComment] = await Comment.create(
            [
                {
                    incidentId: incident._id,
                    userId: actor.id,
                    content
                }
            ],
            opts
        );

        await Activity.create(
            [
                {
                    incidentId: incident._id,
                    performedBy: actor.id,
                    action: "COMMENT_ADDED",
                    description: "Added a comment",
                    metadata: { commentId: createdComment._id.toString() }
                }
            ],
            opts
        );

        return createdComment;
    });

    return Comment.findById(comment._id).populate("userId", SAFE_USER_FIELDS);
};

const listComments = async (incidentId, queryParams, actor) => {
    const incident = await Incident.findById(incidentId).select("projectId");
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    await assertProjectAccess(incident.projectId, actor);

    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 10;
    const skip = (page - 1) * limit;

    const [comments, total] = await Promise.all([
        Comment.find({ incidentId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("userId", SAFE_USER_FIELDS),
        Comment.countDocuments({ incidentId })
    ]);

    return {
        comments,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 0
        }
    };
};

const listActivity = async (incidentId, queryParams, actor) => {
    const incident = await Incident.findById(incidentId).select("projectId");
    if (!incident) {
        throw new AppError("Incident not found", 404);
    }

    await assertProjectAccess(incident.projectId, actor);

    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 20;
    const skip = (page - 1) * limit;

    const [activities, total] = await Promise.all([
        Activity.find({ incidentId })
            .sort({ createdAt: 1 })
            .skip(skip)
            .limit(limit)
            .populate("performedBy", SAFE_USER_FIELDS),
        Activity.countDocuments({ incidentId })
    ]);

    return {
        activities,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 0
        }
    };
};

const getIncidentStats = async (queryParams, actor) => {
    const matchFilter = {};

    if (queryParams?.projectId) {
        await assertProjectAccess(queryParams.projectId, actor);
        matchFilter.projectId = new mongoose.Types.ObjectId(queryParams.projectId);
    } else {
        const accessibleIds = await getAccessibleProjectIds(actor.id);
        matchFilter.projectId = { $in: accessibleIds };
    }

    const pipeline = [{ $match: matchFilter }];
    pipeline.push({
        $facet: {
            total: [{ $count: "count" }],
            bySeverity: [{ $group: { _id: "$severity", count: { $sum: 1 } } }],
            byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }]
        }
    });

    const [aggregated] = await Incident.aggregate(pipeline);

    const bySeverity = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const item of aggregated?.bySeverity || []) {
        if (item._id in bySeverity) {
            bySeverity[item._id] = item.count;
        }
    }

    const byStatus = { open: 0, in_progress: 0, resolved: 0, closed: 0 };
    for (const item of aggregated?.byStatus || []) {
        if (item._id in byStatus) {
            byStatus[item._id] = item.count;
        }
    }

    return {
        total: aggregated?.total?.[0]?.count || 0,
        open: byStatus.open,
        inProgress: byStatus.in_progress,
        resolved: byStatus.resolved,
        closed: byStatus.closed,
        critical: bySeverity.critical,
        bySeverity,
        byStatus
    };
};

export {
    ALLOWED_STATUS_TRANSITIONS,
    createIncident,
    listIncidents,
    getIncidentById,
    updateIncident,
    deleteIncident,
    assignIncident,
    updateIncidentStatus,
    addComment,
    listComments,
    listActivity,
    getIncidentStats
};
