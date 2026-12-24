import { describe, test, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider, useAuth } from "../context/AuthContext.jsx";
import * as authApi from "../api/auth.api.js";
import { getAccessToken } from "../api/axios.js";

vi.mock("../api/auth.api.js", () => ({
  registerRequest: vi.fn(),
  registerTeamHeadRequest: vi.fn(),
  loginRequest: vi.fn(),
  refreshSessionRequest: vi.fn(),
  logoutRequest: vi.fn(),
  getCurrentUserRequest: vi.fn()
}));

const AuthConsumer = () => {
  const { user, isAuthenticated, isInitializing, logout } = useAuth();
  return (
    <div>
      <span data-testid="init">{String(isInitializing)}</span>
      <span data-testid="auth">{String(isAuthenticated)}</span>
      <span data-testid="user">{user ? user.email : "none"}</span>
      <button onClick={logout}>Logout</button>
    </div>
  );
};

describe("AuthContext", () => {
  test("restores session on mount via refresh and /auth/me", async () => {
    authApi.refreshSessionRequest.mockResolvedValueOnce({
      data: { accessToken: "restored-token" }
    });
    authApi.getCurrentUserRequest.mockResolvedValueOnce({
      data: { user: { id: "u1", email: "eng@example.com", role: "engineer" } }
    });

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    expect(screen.getByTestId("init").textContent).toBe("true");

    await waitFor(() => {
      expect(screen.getByTestId("init").textContent).toBe("false");
    });
    expect(screen.getByTestId("auth").textContent).toBe("true");
    expect(screen.getByTestId("user").textContent).toBe("eng@example.com");
    expect(getAccessToken()).toBe("restored-token");
  });

  test("clears session when initial refresh fails", async () => {
    authApi.refreshSessionRequest.mockRejectedValueOnce(new Error("401"));

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("init").textContent).toBe("false");
    });
    expect(screen.getByTestId("auth").textContent).toBe("false");
    expect(screen.getByTestId("user").textContent).toBe("none");
    expect(getAccessToken()).toBeNull();
  });

  test("logout clears authentication state and access token", async () => {
    authApi.refreshSessionRequest.mockResolvedValueOnce({
      data: { accessToken: "active-token" }
    });
    authApi.getCurrentUserRequest.mockResolvedValueOnce({
      data: { user: { id: "u1", email: "eng@example.com", role: "engineer" } }
    });
    authApi.logoutRequest.mockResolvedValueOnce({ success: true });

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth").textContent).toBe("true");
    });

    await user.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => {
      expect(screen.getByTestId("auth").textContent).toBe("false");
    });
    expect(screen.getByTestId("user").textContent).toBe("none");
    expect(getAccessToken()).toBeNull();
  });
});
