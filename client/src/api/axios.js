import axios from "axios";

const resolveApiBaseUrl = () => {
  const configuredUrl = import.meta.env.VITE_API_URL?.trim();

  if (import.meta.env.PROD && !configuredUrl) {
    throw new Error(
      "Missing required environment variable: VITE_API_URL. Set VITE_API_URL to your backend API URL (e.g. https://api.example.com/api/v1) for production builds."
    );
  }

  const targetUrl = configuredUrl || "http://localhost:5000/api/v1";

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error(
      `Invalid VITE_API_URL "${targetUrl}": must be a valid http or https URL.`
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `Invalid VITE_API_URL "${targetUrl}": protocol must be http or https.`
    );
  }

  return targetUrl.replace(/\/+$/, "");
};

const API_BASE_URL = resolveApiBaseUrl();

let inMemoryAccessToken = null;
let unauthorizedHandler = null;
let isRefreshing = false;
let failedQueue = [];
let lastCrossTabRefreshAt = 0;

const AUTH_CHANNEL_NAME = "incidenthub_auth_sync";
const AUTH_LOCK_NAME = "incidenthub_auth_refresh";

const authChannel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(AUTH_CHANNEL_NAME)
    : null;

if (authChannel) {
  authChannel.onmessage = (event) => {
    const { type, accessToken } = event.data || {};
    if (type === "TOKEN_REFRESHED" && accessToken) {
      inMemoryAccessToken = accessToken;
      lastCrossTabRefreshAt = Date.now();
    } else if (type === "LOGOUT") {
      inMemoryAccessToken = null;
      lastCrossTabRefreshAt = 0;
      if (typeof unauthorizedHandler === "function") {
        unauthorizedHandler();
      }
    }
  };
}

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const getAccessToken = () => inMemoryAccessToken;

export const broadcastLogout = () => {
  lastCrossTabRefreshAt = 0;
  authChannel?.postMessage({ type: "LOGOUT" });
};

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

const runWithCrossTabLock = async (work) => {
  if (typeof navigator !== "undefined" && navigator?.locks?.request) {
    return navigator.locks.request(AUTH_LOCK_NAME, work);
  }
  return work();
};

const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  failedQueue = [];
};

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json"
  }
});

apiClient.interceptors.request.use(
  (config) => {
    if (inMemoryAccessToken) {
      config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout"
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || "";

    const shouldSkipRefresh = AUTH_SKIP_REFRESH_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (status === 401 && !originalRequest?._retry && !shouldSkipRefresh) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;
      const tokenAtFailure = inMemoryAccessToken;

      try {
        const newToken = await runWithCrossTabLock(async () => {
          const recentlyRefreshedByOtherTab =
            inMemoryAccessToken &&
            (inMemoryAccessToken !== tokenAtFailure ||
              Date.now() - lastCrossTabRefreshAt < 5000);

          if (recentlyRefreshedByOtherTab) {
            return inMemoryAccessToken;
          }

          const refreshRes = await apiClient.post("/auth/refresh");
          const refreshedToken = refreshRes.data?.data?.accessToken;
          if (!refreshedToken) {
            throw new Error("Missing access token in refresh response");
          }
          setAccessToken(refreshedToken);
          authChannel?.postMessage({
            type: "TOKEN_REFRESHED",
            accessToken: refreshedToken
          });
          return refreshedToken;
        });

        processQueue(null, newToken);
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        processQueue(refreshError, null);
        if (typeof unauthorizedHandler === "function") {
          unauthorizedHandler();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const extractErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again."
) => {
  const data = error?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((e) => e.message).join(" • ");
  }
  return data?.message || error?.message || fallback;
};

export default apiClient;
