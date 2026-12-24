import * as incidentService from "../services/incident.service.js";

const createIncident = async (req, res, next) => {
    try {
        const incident = await incidentService.createIncident(req.body, req.user);
        return res.status(201).json({
            success: true,
            message: "Incident created successfully",
            data: { incident }
        });
    } catch (error) {
        return next(error);
    }
};

const listIncidents = async (req, res, next) => {
    try {
        const result = await incidentService.listIncidents(req.query, req.user);
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const getIncidentById = async (req, res, next) => {
    try {
        const incident = await incidentService.getIncidentById(
            req.params.id,
            req.user
        );
        return res.status(200).json({
            success: true,
            data: { incident }
        });
    } catch (error) {
        return next(error);
    }
};

const updateIncident = async (req, res, next) => {
    try {
        const incident = await incidentService.updateIncident(
            req.params.id,
            req.body,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Incident updated successfully",
            data: { incident }
        });
    } catch (error) {
        return next(error);
    }
};

const deleteIncident = async (req, res, next) => {
    try {
        await incidentService.deleteIncident(req.params.id, req.user);
        return res.status(200).json({
            success: true,
            message: "Incident deleted successfully"
        });
    } catch (error) {
        return next(error);
    }
};

const assignIncident = async (req, res, next) => {
    try {
        const incident = await incidentService.assignIncident(
            req.params.id,
            req.body.assignedTo,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Incident assignment updated successfully",
            data: { incident }
        });
    } catch (error) {
        return next(error);
    }
};

const updateIncidentStatus = async (req, res, next) => {
    try {
        const incident = await incidentService.updateIncidentStatus(
            req.params.id,
            req.body.status,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Incident status updated successfully",
            data: { incident }
        });
    } catch (error) {
        return next(error);
    }
};

const addComment = async (req, res, next) => {
    try {
        const comment = await incidentService.addComment(
            req.params.id,
            req.body.content,
            req.user
        );
        return res.status(201).json({
            success: true,
            message: "Comment added successfully",
            data: { comment }
        });
    } catch (error) {
        return next(error);
    }
};

const listComments = async (req, res, next) => {
    try {
        const result = await incidentService.listComments(
            req.params.id,
            req.query,
            req.user
        );
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const listActivity = async (req, res, next) => {
    try {
        const result = await incidentService.listActivity(
            req.params.id,
            req.query,
            req.user
        );
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const getIncidentStats = async (req, res, next) => {
    try {
        const stats = await incidentService.getIncidentStats(
            req.query,
            req.user
        );
        return res.status(200).json({
            success: true,
            data: { stats }
        });
    } catch (error) {
        return next(error);
    }
};

export {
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
