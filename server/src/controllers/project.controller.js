import * as projectService from "../services/project.service.js";

const createProject = async (req, res, next) => {
    try {
        const data = await projectService.createProject(req.body, req.user);
        return res.status(201).json({
            success: true,
            message: "Project created successfully",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const listProjects = async (req, res, next) => {
    try {
        const projects = await projectService.listProjects(req.user);
        return res.status(200).json({
            success: true,
            data: { projects }
        });
    } catch (error) {
        return next(error);
    }
};

const getProjectById = async (req, res, next) => {
    try {
        const data = await projectService.getProjectById(req.params.id, req.user);
        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

const updateProject = async (req, res, next) => {
    try {
        const data = await projectService.updateProject(
            req.params.id,
            req.body,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Project updated successfully",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const archiveProject = async (req, res, next) => {
    try {
        const project = await projectService.archiveProject(
            req.params.id,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Project archived successfully",
            data: { project }
        });
    } catch (error) {
        return next(error);
    }
};

const createInvitation = async (req, res, next) => {
    try {
        const result = await projectService.createInvitation(
            req.params.id,
            { email: req.body.email, userId: req.body.userId },
            req.user
        );
        return res.status(201).json({
            success: true,
            message: "Project invitation created successfully",
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const listProjectInvitations = async (req, res, next) => {
    try {
        const invitations = await projectService.listProjectInvitations(
            req.params.id,
            req.user
        );
        return res.status(200).json({
            success: true,
            data: { invitations }
        });
    } catch (error) {
        return next(error);
    }
};

const revokeInvitation = async (req, res, next) => {
    try {
        await projectService.revokeInvitation(
            req.params.id,
            req.params.invitationId,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Invitation revoked successfully"
        });
    } catch (error) {
        return next(error);
    }
};

const removeProjectMember = async (req, res, next) => {
    try {
        await projectService.removeProjectMember(
            req.params.id,
            req.params.userId,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Project member removed successfully"
        });
    } catch (error) {
        return next(error);
    }
};

const validateInvitation = async (req, res, next) => {
    try {
        const invitation = await projectService.validateInvitationToken(
            req.params.token
        );
        return res.status(200).json({
            success: true,
            data: { invitation }
        });
    } catch (error) {
        return next(error);
    }
};

const acceptInvitation = async (req, res, next) => {
    try {
        const data = await projectService.acceptInvitationToken(
            req.params.token,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: "Invitation accepted successfully",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const getAvailableProjectUsers = async (req, res, next) => {
    try {
        const result = await projectService.getAvailableProjectUsers(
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

const listIncomingProjectInvitations = async (req, res, next) => {
    try {
        const invitations =
            await projectService.listIncomingProjectInvitations(req.user);
        return res.status(200).json({
            success: true,
            data: { invitations }
        });
    } catch (error) {
        return next(error);
    }
};

const respondToProjectInvitationById = async (req, res, next) => {
    try {
        const result = await projectService.respondToProjectInvitationById(
            req.params.invitationId,
            req.body.action,
            req.user
        );
        return res.status(200).json({
            success: true,
            message: `Invitation ${req.body.action}ed successfully`,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

export {
    createProject,
    listProjects,
    getProjectById,
    updateProject,
    archiveProject,
    createInvitation,
    listProjectInvitations,
    revokeInvitation,
    removeProjectMember,
    validateInvitation,
    acceptInvitation,
    getAvailableProjectUsers,
    listIncomingProjectInvitations,
    respondToProjectInvitationById
};
