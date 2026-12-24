import apiClient from "./axios.js";

export const getMyTeamRequest = async () => {
  const { data } = await apiClient.get("/teams/my-team");
  return data;
};

export const getAvailableUsersRequest = async (params = {}) => {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(
      ([, v]) => v !== undefined && v !== null && v !== ""
    )
  );
  const { data } = await apiClient.get("/teams/available-users", {
    params: cleaned
  });
  return data;
};

export const sendTeamInvitationRequest = async (userId) => {
  const { data } = await apiClient.post("/teams/invitations", { userId });
  return data;
};

export const getPendingInvitationsRequest = async () => {
  const { data } = await apiClient.get("/teams/invitations/pending");
  return data;
};

export const cancelTeamInvitationRequest = async (invitationId) => {
  const { data } = await apiClient.delete(`/teams/invitations/${invitationId}`);
  return data;
};

export const removeTeamMemberRequest = async (memberId) => {
  const { data } = await apiClient.delete(`/teams/members/${memberId}`);
  return data;
};

export const getIncomingInvitationsRequest = async () => {
  const { data } = await apiClient.get("/teams/invitations/incoming");
  return data;
};

export const respondToInvitationRequest = async (invitationId, action) => {
  const { data } = await apiClient.patch(
    `/teams/invitations/${invitationId}/respond`,
    { action }
  );
  return data;
};
