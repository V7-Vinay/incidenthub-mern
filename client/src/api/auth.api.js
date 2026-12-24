import apiClient from "./axios.js";

export const registerRequest = async (payload) => {
  const { data } = await apiClient.post("/auth/register", payload);
  return data;
};

export const registerTeamHeadRequest = async (payload) => {
  const { data } = await apiClient.post("/auth/register-team-head", payload);
  return data;
};

export const loginRequest = async (payload) => {
  const { data } = await apiClient.post("/auth/login", payload);
  return data;
};

export const refreshSessionRequest = async () => {
  const { data } = await apiClient.post("/auth/refresh");
  return data;
};

export const logoutRequest = async () => {
  const { data } = await apiClient.post("/auth/logout");
  return data;
};

export const getCurrentUserRequest = async () => {
  const { data } = await apiClient.get("/auth/me");
  return data;
};
