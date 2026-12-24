import { describe, test, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ProjectProvider, useProjects } from "../context/ProjectContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import * as projectApi from "../api/project.api.js";

vi.mock("../context/AuthContext.jsx", () => ({
  useAuth: vi.fn()
}));

vi.mock("../api/project.api.js", () => ({
  getProjectsRequest: vi.fn()
}));

const ProjectConsumer = () => {
  const {
    projects,
    selectedProjectId,
    selectProject,
    isLoadingProjects,
    projectsError
  } = useProjects();

  return (
    <div>
      <span data-testid="loading">{String(isLoadingProjects)}</span>
      <span data-testid="count">{projects.length}</span>
      <span data-testid="selected">{selectedProjectId}</span>
      <span data-testid="error">{projectsError}</span>
      <button onClick={() => selectProject("p2")}>Select P2</button>
    </div>
  );
};

describe("ProjectContext", () => {
  test("loads projects and falls back to first active project when stored selection is invalid", async () => {
    sessionStorage.setItem("incidenthub_selected_project", "nonexistent");
    useAuth.mockReturnValue({ isAuthenticated: true, isInitializing: false });
    projectApi.getProjectsRequest.mockResolvedValueOnce({
      data: {
        projects: [
          { _id: "p0", name: "Archived", isArchived: true },
          { _id: "p1", name: "Active Alpha", isArchived: false },
          { _id: "p2", name: "Active Beta", isArchived: false }
        ]
      }
    });

    render(
      <ProjectProvider>
        <ProjectConsumer />
      </ProjectProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("count").textContent).toBe("3");
    });

    expect(screen.getByTestId("selected").textContent).toBe("p1");
    expect(sessionStorage.getItem("incidenthub_selected_project")).toBe("p1");

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Select P2" }));
    expect(screen.getByTestId("selected").textContent).toBe("p2");
    expect(sessionStorage.getItem("incidenthub_selected_project")).toBe("p2");
  });

  test("clears projects and selection when unauthenticated", async () => {
    sessionStorage.setItem("incidenthub_selected_project", "p1");
    useAuth.mockReturnValue({ isAuthenticated: false, isInitializing: false });

    render(
      <ProjectProvider>
        <ProjectConsumer />
      </ProjectProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("selected").textContent).toBe("");
    });
    expect(screen.getByTestId("count").textContent).toBe("0");
    expect(sessionStorage.getItem("incidenthub_selected_project")).toBeNull();
  });

  test("exposes projectsError and stops loading when API fails", async () => {
    useAuth.mockReturnValue({ isAuthenticated: true, isInitializing: false });
    projectApi.getProjectsRequest.mockRejectedValueOnce({
      response: { data: { message: "Database unavailable" } }
    });

    render(
      <ProjectProvider>
        <ProjectConsumer />
      </ProjectProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("error").textContent).toBe("Database unavailable");
    });
    expect(screen.getByTestId("loading").textContent).toBe("false");
  });
});
