import { describe, test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "../components/common/ProtectedRoute.jsx";
import { useAuth } from "../context/AuthContext.jsx";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: vi.fn()
}));

const renderWithRouter = () =>
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route path="/login" element={<div>Login Page</div>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<div>Protected Dashboard</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute", () => {
  test("renders loading spinner during authentication initialization", () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isInitializing: true });
    renderWithRouter();

    expect(screen.getByText("Restoring session...")).toBeInTheDocument();
  });

  test("redirects to /login when unauthenticated", () => {
    useAuth.mockReturnValue({ isAuthenticated: false, isInitializing: false });
    renderWithRouter();

    expect(screen.getByText("Login Page")).toBeInTheDocument();
  });

  test("renders protected content when authenticated", () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isInitializing: false });
    renderWithRouter();

    expect(screen.getByText("Protected Dashboard")).toBeInTheDocument();
  });
});
