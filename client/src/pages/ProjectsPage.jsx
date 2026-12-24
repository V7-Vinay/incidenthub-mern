import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowUpRight,
  FolderKanban,
  Plus,
  Shield,
  Users,
  X
} from "lucide-react";
import { useProjects } from "../context/ProjectContext.jsx";
import { createProjectRequest } from "../api/project.api.js";
import { extractErrorMessage } from "../api/axios.js";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

const ProjectsPage = () => {
  const navigate = useNavigate();
  const {
    projects,
    selectedProjectId,
    selectProject,
    refreshProjects,
    isLoadingProjects,
    projectsError
  } = useProjects();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", description: "" });
  const [formError, setFormError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!form.name.trim()) {
      setFormError("Project name is required.");
      return;
    }

    setIsCreating(true);
    try {
      const res = await createProjectRequest({
        name: form.name.trim(),
        description: form.description.trim()
      });
      const createdId = res.data?.project?._id;
      await refreshProjects();
      if (createdId) {
        selectProject(createdId);
      }
      setForm({ name: "", description: "" });
      setShowCreate(false);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to create project."));
    } finally {
      setIsCreating(false);
    }
  };

  if (isLoadingProjects && projects.length === 0) {
    return <LoadingSpinner label="Loading your projects..." size="lg" />;
  }

  if (projectsError) {
    return (
      <ErrorState
        title="Projects unavailable"
        message={projectsError}
        onRetry={refreshProjects}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#F5F5F7]">My Projects</h1>
          <p className="text-xs text-[#A3A3AD]">
            Create projects, manage project teams, and scope incident workflows.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#2F4CE6]"
        >
          <Plus className="h-4 w-4" />
          Create Project
        </button>
      </div>

      {/* Create Project Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
          <div className="w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#202027] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#F5F5F7]">
                Create New Project
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowCreate(false)}
                className="rounded-full p-1 text-[#A3A3AD] hover:bg-[#292933] hover:text-[#F5F5F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#A3A3AD]">
              You will automatically become the Project Head for this project.
            </p>

            {formError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-3.5 py-2.5 text-xs text-[#F43F8E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="proj-name"
                  className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
                >
                  Project Name *
                </label>
                <input
                  id="proj-name"
                  type="text"
                  maxLength={120}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Checkout Platform"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-desc"
                  className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
                >
                  Description
                </label>
                <textarea
                  id="proj-desc"
                  rows={3}
                  maxLength={2000}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Scope, services, and on-call responsibilities..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-xl border border-white/[0.08] bg-[#292933] px-4 py-2 text-xs font-medium text-[#F5F5F7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6] disabled:opacity-60"
                >
                  {isCreating ? "Creating..." : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create a project as a Team Head or accept an invitation link from a colleague."
          action={
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Project
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const isSelected = project._id === selectedProjectId;
            return (
              <div
                key={project._id}
                className={`flex flex-col justify-between rounded-3xl border p-5 transition ${
                  isSelected
                    ? "border-[#3B5BFF]/60 bg-[#202027]"
                    : "border-white/[0.06] bg-[#202027] hover:border-white/[0.14]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B5BFF]/15 text-[#3B5BFF]">
                        <FolderKanban className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="text-base font-semibold text-[#F5F5F7]">
                          {project.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 text-[11px] capitalize text-[#A3A3AD]">
                          <Shield className="h-3 w-3 text-[#3B5BFF]" />
                          {project.myRole === "project_head" ? "Project Head" : "Member"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        project.isArchived
                          ? "bg-[#292933] text-[#A3A3AD]"
                          : "bg-[#22C55E]/15 text-[#22C55E]"
                      }`}
                    >
                      {project.isArchived && <Archive className="h-3 w-3" />}
                      {project.isArchived ? "Archived" : "Active"}
                    </span>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#A3A3AD]">
                    {project.description || "No project description provided."}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-white/[0.06] pt-3.5">
                  <div className="flex items-center justify-between text-xs text-[#A3A3AD]">
                    <span>
                      Head:{" "}
                      <strong className="text-[#F5F5F7]">
                        {project.createdBy?.name || "Unknown"}
                      </strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {project.memberCount}
                      </span>
                      <span>
                        <strong className="text-[#F5F5F7]">
                          {project.incidentCount}
                        </strong>{" "}
                        incidents
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        selectProject(project._id);
                        navigate("/");
                      }}
                      className={`flex-1 rounded-xl px-3 py-2 text-xs font-medium transition ${
                        isSelected
                          ? "bg-[#3B5BFF] text-white"
                          : "bg-[#292933] text-[#F5F5F7] hover:bg-[#343442]"
                      }`}
                    >
                      {isSelected ? "Active Workspace" : "Select Workspace"}
                    </button>
                    <Link
                      to={`/projects/${project._id}`}
                      aria-label={`Open ${project.name}`}
                      className="inline-flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#292933] p-2 text-[#F5F5F7] hover:bg-[#343442]"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProjectsPage;
