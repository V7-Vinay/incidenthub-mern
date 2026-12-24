import apiClient from "./axios.js";

export const getIncidentsRequest = async (params = {}) => {
  const cleanedParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );
  const { data } = await apiClient.get("/incidents", { params: cleanedParams });
  return data;
};

export const getIncidentStatsRequest = async (params = {}) => {
  const cleanedParams = Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== ""
    )
  );
  const { data } = await apiClient.get("/incidents/stats", {
    params: cleanedParams
  });
  return data;
};

export const getIncidentByIdRequest = async (id) => {
  const { data } = await apiClient.get(`/incidents/${id}`);
  return data;
};

export const createIncidentRequest = async (payload) => {
  const { data } = await apiClient.post("/incidents", payload);
  return data;
};

export const updateIncidentRequest = async (id, payload) => {
  const { data } = await apiClient.patch(`/incidents/${id}`, payload);
  return data;
};

export const deleteIncidentRequest = async (id) => {
  const { data } = await apiClient.delete(`/incidents/${id}`);
  return data;
};

export const assignIncidentRequest = async (id, assignedTo) => {
  const { data } = await apiClient.patch(`/incidents/${id}/assign`, {
    assignedTo
  });
  return data;
};

export const updateIncidentStatusRequest = async (id, status) => {
  const { data } = await apiClient.patch(`/incidents/${id}/status`, { status });
  return data;
};

export const getIncidentCommentsRequest = async (id, params = {}) => {
  const { data } = await apiClient.get(`/incidents/${id}/comments`, { params });
  return data;
};

export const addIncidentCommentRequest = async (id, content) => {
  const { data } = await apiClient.post(`/incidents/${id}/comments`, {
    content
  });
  return data;
};

export const getIncidentActivityRequest = async (id, params = {}) => {
  const { data } = await apiClient.get(`/incidents/${id}/activity`, { params });
  return data;
};
