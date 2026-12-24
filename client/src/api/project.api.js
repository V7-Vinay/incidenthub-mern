import apiClient from "./axios.js";

export const getProjectsRequest = async () => {
  const { data } = await apiClient.get("/projects");
  return data;
};

export const getProjectByIdRequest = async (id) => {
  const { data } = await apiClient.get(`/projects/${id}`);
  return data;
};

export const createProjectRequest = async (payload) => {
  const { data } = await apiClient.post("/projects", payload);
  return data;
};

export const updateProjectRequest = async (id, payload) => {
  const { data } = await apiClient.patch(`/projects/${id}`, payload);
  return data;
};

export const archiveProjectRequest = async (id) => {
  const { data } = await apiClient.delete(`/projects/${id}`);
  return data;
};

export const inviteToProjectRequest = async (projectId, email) => {
  const { data } = await apiClient.post(`/projects/${projectId}/invitations`, {
    email
  });
  return data;
};

export const inviteUserToProjectRequest = async (projectId, userId) => {
  const { data } = await apiClient.post(`/projects/${projectId}/invitations`, {
    userId
  });
  return data;
};

export const getAvailableProjectUsersRequest = async (
  projectId,
  params = {}
) => {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  );
  const { data } = await apiClient.get(
    `/projects/${projectId}/available-users`,
    { params: cleaned }
  );
  return data;
};

export const getIncomingProjectInvitationsRequest = async () => {
  const { data } = await apiClient.get("/invitations/incoming");
  return data;
};

export const respondToProjectInvitationRequest = async (
  invitationId,
  action
) => {
  const { data } = await apiClient.patch(
    `/invitations/by-id/${invitationId}/respond`,
    { action }
  );
  return data;
};

export const getProjectInvitationsRequest = async (projectId) => {
  const { data } = await apiClient.get(`/projects/${projectId}/invitations`);
  return data;
};

export const revokeProjectInvitationRequest = async (
  projectId,
  invitationId
) => {
  const { data } = await apiClient.delete(
    `/projects/${projectId}/invitations/${invitationId}`
  );
  return data;
};

export const removeProjectMemberRequest = async (projectId, userId) => {
  const { data } = await apiClient.delete(
    `/projects/${projectId}/members/${userId}`
  );
  return data;
};

export const validateInvitationTokenRequest = async (token) => {
  const { data } = await apiClient.get(`/invitations/${token}`);
  return data;
};

export const acceptInvitationTokenRequest = async (token) => {
  const { data } = await apiClient.post(`/invitations/${token}/accept`);
  return data;
};
