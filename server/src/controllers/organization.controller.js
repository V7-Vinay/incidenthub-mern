import * as organizationService from "../services/organization.service.js";

const createOrganization = async (req, res, next) => {
    try {
        const organization = await organizationService.createOrganization(
            req.body,
            req.user
        );
        return res.status(201).json({
            success: true,
            message: "Organization created successfully",
            data: { organization }
        });
    } catch (error) {
        return next(error);
    }
};

const listMyOrganizations = async (req, res, next) => {
    try {
        const organizations = await organizationService.listMyOrganizations(
            req.user
        );
        return res.status(200).json({
            success: true,
            data: { organizations }
        });
    } catch (error) {
        return next(error);
    }
};

const addOrganizationMember = async (req, res, next) => {
    try {
        const membership = await organizationService.addOrganizationMember(
            req.params.id,
            req.body,
            req.user
        );
        return res.status(201).json({
            success: true,
            message: "Organization member added successfully",
            data: { membership }
        });
    } catch (error) {
        return next(error);
    }
};

export {
    createOrganization,
    listMyOrganizations,
    addOrganizationMember
};
