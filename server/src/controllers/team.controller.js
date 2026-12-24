import * as teamService from "../services/team.service.js";

const getMyTeam = async (req, res, next) => {
    try {
        const result = await teamService.getMyTeam(req.user);
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const getAvailableUsers = async (req, res, next) => {
    try {
        const result = await teamService.getAvailableUsers(req.user, req.query);
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const sendInvitation = async (req, res, next) => {
    try {
        const invitation = await teamService.sendInvitation(
            req.user,
            req.body.userId
        );
        return res.status(201).json({
            success: true,
            message: "Invitation sent successfully",
            data: { invitation }
        });
    } catch (error) {
        return next(error);
    }
};

const listPendingInvitations = async (req, res, next) => {
    try {
        const invitations = await teamService.listPendingInvitations(req.user);
        return res.status(200).json({
            success: true,
            data: { invitations }
        });
    } catch (error) {
        return next(error);
    }
};

const cancelInvitation = async (req, res, next) => {
    try {
        await teamService.cancelInvitation(req.user, req.params.invitationId);
        return res.status(200).json({
            success: true,
            message: "Invitation cancelled successfully"
        });
    } catch (error) {
        return next(error);
    }
};

const removeMember = async (req, res, next) => {
    try {
        const team = await teamService.removeMember(req.user, req.params.memberId);
        return res.status(200).json({
            success: true,
            message: "Team member removed successfully",
            data: { team }
        });
    } catch (error) {
        return next(error);
    }
};

const listIncomingInvitations = async (req, res, next) => {
    try {
        const invitations = await teamService.listIncomingInvitations(req.user);
        return res.status(200).json({
            success: true,
            data: { invitations }
        });
    } catch (error) {
        return next(error);
    }
};

const respondToInvitation = async (req, res, next) => {
    try {
        const invitation = await teamService.respondToInvitation(
            req.user,
            req.params.invitationId,
            req.body.action
        );
        return res.status(200).json({
            success: true,
            message: `Invitation ${req.body.action}ed successfully`,
            data: { invitation }
        });
    } catch (error) {
        return next(error);
    }
};

export {
    getMyTeam,
    getAvailableUsers,
    sendInvitation,
    listPendingInvitations,
    cancelInvitation,
    removeMember,
    listIncomingInvitations,
    respondToInvitation
};
