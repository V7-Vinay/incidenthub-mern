import { describe, test, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import TeamPage from "../pages/TeamPage.jsx";
import CreateIncidentPage from "../pages/CreateIncidentPage.jsx";
import IncidentDetailsPage from "../pages/IncidentDetailsPage.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useProjects } from "../context/ProjectContext.jsx";
import * as projectApi from "../api/project.api.js";
import * as incidentApi from "../api/incident.api.js";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: vi.fn()
}));

vi.mock("../context/ProjectContext.jsx", () => ({
  useProjects: vi.fn()
}));

vi.mock("../api/project.api.js", () => ({
  getAvailableProjectUsersRequest: vi.fn(),
  getIncomingProjectInvitationsRequest: vi.fn(),
  getProjectByIdRequest: vi.fn(),
  getProjectInvitationsRequest: vi.fn(),
  inviteUserToProjectRequest: vi.fn(),
  removeProjectMemberRequest: vi.fn(),
  respondToProjectInvitationRequest: vi.fn(),
  revokeProjectInvitationRequest: vi.fn()
}));

vi.mock("../api/incident.api.js", () => ({
  createIncidentRequest: vi.fn(),
  getIncidentByIdRequest: vi.fn(),
  getIncidentCommentsRequest: vi.fn(),
  getIncidentActivityRequest: vi.fn(),
  updateIncidentRequest: vi.fn(),
  updateIncidentStatusRequest: vi.fn(),
  assignIncidentRequest: vi.fn(),
  deleteIncidentRequest: vi.fn(),
  addIncidentCommentRequest: vi.fn()
}));

const baseProject = {
  _id: "proj-1",
  name: "Core API",
  description: "API project",
  isArchived: false,
  myRole: "project_head"
};

describe("Role-Based UI Permissions, Project Failures & Incident Forms", () => {
  beforeEach(() => {
    useAuth.mockReturnValue({
      user: { id: "u1", name: "Alice Head", email: "alice@example.com", role: "engineer" }
    });
    useProjects.mockReturnValue({
      selectedProjectId: "proj-1",
      projects: [baseProject],
      isLoadingProjects: false,
      refreshProjects: vi.fn(),
      selectProject: vi.fn()
    });
  });

  test("TeamPage shows invite and remove controls for project_head and hides them for member", async () => {
    projectApi.getIncomingProjectInvitationsRequest.mockResolvedValue({
      data: { invitations: [] }
    });
    projectApi.getProjectInvitationsRequest.mockResolvedValue({
      data: { invitations: [] }
    });
    projectApi.getAvailableProjectUsersRequest.mockResolvedValue({
      data: {
        users: [
          { id: "u3", name: "Charlie Eng", email: "charlie@example.com", invitationStatus: "none" }
        ],
        pagination: { page: 1, limit: 8, total: 1, totalPages: 1 }
      }
    });
    projectApi.getProjectByIdRequest.mockResolvedValueOnce({
      data: {
        project: { ...baseProject, myRole: "project_head" },
        members: [
          { id: "m1", role: "project_head", user: { _id: "u1", name: "Alice Head", email: "alice@example.com" } },
          { id: "m2", role: "member", user: { _id: "u2", name: "Bob Member", email: "bob@example.com" } }
        ]
      }
    });

    const { unmount } = render(
      <MemoryRouter>
        <TeamPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Remove Bob Member" })).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Invite" })).toBeInTheDocument();

    unmount();

    // Now render as regular member
    projectApi.getProjectByIdRequest.mockResolvedValueOnce({
      data: {
        project: { ...baseProject, myRole: "member" },
        members: [
          { id: "m1", role: "project_head", user: { _id: "u1", name: "Alice Head", email: "alice@example.com" } },
          { id: "m2", role: "member", user: { _id: "u2", name: "Bob Member", email: "bob@example.com" } }
        ]
      }
    });

    render(
      <MemoryRouter>
        <TeamPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Bob Member")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Remove Bob Member" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Invite" })).not.toBeInTheDocument();
  });

  test("TeamPage renders ErrorState when project details API fails", async () => {
    projectApi.getIncomingProjectInvitationsRequest.mockResolvedValueOnce({
      data: { invitations: [] }
    });
    projectApi.getProjectByIdRequest.mockRejectedValueOnce({
      response: { data: { message: "Project lookup failed" } }
    });

    render(
      <MemoryRouter>
        <TeamPage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Project lookup failed")).toBeInTheDocument();
    });
  });

  test("IncidentDetailsPage shows assignment and delete controls only to project_head", async () => {
    incidentApi.getIncidentByIdRequest.mockResolvedValue({
      data: {
        incident: {
          _id: "inc-1",
          projectId: { _id: "proj-1", name: "Core API", isArchived: false },
          title: "DB Timeout",
          description: "High latency",
          severity: "high",
          status: "open",
          category: "database",
          affectedService: "orders-db",
          reportedBy: { _id: "u2", name: "Bob Member" },
          assignedTo: null,
          createdAt: new Date().toISOString()
        }
      }
    });
    incidentApi.getIncidentCommentsRequest.mockResolvedValue({ data: { comments: [] } });
    incidentApi.getIncidentActivityRequest.mockResolvedValue({ data: { activities: [] } });
    projectApi.getProjectByIdRequest.mockResolvedValue({ data: { members: [] } });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/incidents/inc-1"]}>
        <Routes>
          <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Assign Engineer")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Delete/i })).toBeInTheDocument();

    unmount();

    useProjects.mockReturnValue({
      selectedProjectId: "proj-1",
      projects: [{ ...baseProject, myRole: "member" }],
      isLoadingProjects: false,
      refreshProjects: vi.fn(),
      selectProject: vi.fn()
    });

    render(
      <MemoryRouter initialEntries={["/incidents/inc-1"]}>
        <Routes>
          <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("DB Timeout")).toBeInTheDocument();
    });
    expect(screen.queryByText("Assign Engineer")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/i })).not.toBeInTheDocument();
  });

  test("CreateIncidentPage validates required fields, submits valid incident, and handles API errors", async () => {
    projectApi.getProjectByIdRequest.mockResolvedValue({ data: { members: [] } });
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/incidents/new"]}>
        <Routes>
          <Route path="/incidents/new" element={<CreateIncidentPage />} />
          <Route path="/incidents/:id" element={<div>Incident Created Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    const submitBtn = screen.getByRole("button", { name: /Create Incident|Report Incident|Submit/i });
    await user.click(submitBtn);

    expect(
      screen.getByText("Title, description, and affected service are required.")
    ).toBeInTheDocument();
    expect(incidentApi.createIncidentRequest).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Title/i), "Gateway 502");
    await user.type(screen.getByLabelText(/Affected Service/i), "api-gateway");
    await user.type(screen.getByLabelText(/Description/i), "Upstream timeouts");

    incidentApi.createIncidentRequest.mockRejectedValueOnce({
      response: { data: { message: "Server rejected incident" } }
    });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Server rejected incident")).toBeInTheDocument();
    });

    incidentApi.createIncidentRequest.mockResolvedValueOnce({
      data: { incident: { _id: "inc-99" } }
    });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Incident Created Page")).toBeInTheDocument();
    });
  });
});
