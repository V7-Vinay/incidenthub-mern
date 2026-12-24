import { describe, test, expect, vi, beforeEach } from "vitest";
import apiClient, {
  getAccessToken,
  setAccessToken,
  setUnauthorizedHandler
} from "../api/axios.js";

describe("Axios Interceptors & Refresh Queue", () => {
  beforeEach(() => {
    setAccessToken(null);
    setUnauthorizedHandler(null);
  });

  test("retries 401 request after refreshing token and updates Authorization header", async () => {
    setAccessToken("expired-token");
    const adapter = vi.fn(async (config) => {
      if (config.url === "/auth/refresh") {
        return {
          status: 200,
          data: { data: { accessToken: "fresh-token" } },
          headers: {},
          config
        };
      }
      if (config.headers.Authorization === "Bearer expired-token") {
        const err = new Error("Unauthorized");
        err.response = { status: 401, data: {} };
        err.config = config;
        throw err;
      }
      return {
        status: 200,
        data: { ok: true },
        headers: {},
        config
      };
    });

    apiClient.defaults.adapter = adapter;

    const res = await apiClient.get("/incidents");

    expect(res.data).toEqual({ ok: true });
    expect(getAccessToken()).toBe("fresh-token");
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  test("queues concurrent 401 requests so /auth/refresh is called only once", async () => {
    setAccessToken("old-token");
    let refreshCount = 0;

    apiClient.defaults.adapter = vi.fn(async (config) => {
      if (config.url === "/auth/refresh") {
        refreshCount += 1;
        await new Promise((r) => setTimeout(r, 20));
        return {
          status: 200,
          data: { data: { accessToken: "new-token" } },
          headers: {},
          config
        };
      }
      if (config.headers.Authorization === "Bearer old-token") {
        const err = new Error("Unauthorized");
        err.response = { status: 401, data: {} };
        err.config = config;
        throw err;
      }
      return { status: 200, data: { url: config.url }, headers: {}, config };
    });

    const [r1, r2] = await Promise.all([
      apiClient.get("/projects"),
      apiClient.get("/incidents")
    ]);

    expect(refreshCount).toBe(1);
    expect(r1.data.url).toBe("/projects");
    expect(r2.data.url).toBe("/incidents");
  });

  test("skips refresh for /auth/login and /auth/refresh", async () => {
    let refreshCalled = false;
    apiClient.defaults.adapter = vi.fn(async (config) => {
      if (config.url === "/auth/refresh") refreshCalled = true;
      const err = new Error("Unauthorized");
      err.response = { status: 401, data: {} };
      err.config = config;
      throw err;
    });

    await expect(apiClient.post("/auth/login", {})).rejects.toThrow("Unauthorized");
    expect(refreshCalled).toBe(false);
  });

  test("invokes unauthorizedHandler and clears token when refresh fails", async () => {
    setAccessToken("stale-token");
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    apiClient.defaults.adapter = vi.fn(async (config) => {
      const err = new Error("Unauthorized");
      err.response = { status: 401, data: {} };
      err.config = config;
      throw err;
    });

    await expect(apiClient.get("/projects")).rejects.toThrow("Unauthorized");
    expect(getAccessToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
