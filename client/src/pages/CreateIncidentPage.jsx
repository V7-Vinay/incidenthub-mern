import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, PlusCircle } from "lucide-react";
import { createIncidentRequest } from "../api/incident.api.js";
import { getProjectByIdRequest } from "../api/project.api.js";
import { useProjects } from "../context/ProjectContext.jsx";
import { extractErrorMessage } from "../api/axios.js";

const CreateIncidentPage = () => {
  const navigate = useNavigate();
  const { projects, selectedProjectId, selectProject } = useProjects();

  const [form, setForm] = useState({
    projectId: selectedProjectId || "",
    title: "",
    description: "",
    severity: "medium",
    category: "application",
    affectedService: "",
    assignedTo: ""
  });
  const [knownEngineers, setKnownEngineers] = useState([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeProjectId = form.projectId || selectedProjectId;
  const activeProject = projects.find((p) => p._id === activeProjectId);
  const canAssignOnCreate = activeProject?.myRole === "project_head";

  useEffect(() => {
    let active = true;
    const loadProjectEngineers = async () => {
      if (!activeProjectId || !canAssignOnCreate) {
        if (active) setKnownEngineers([]);
        return;
      }
      try {
        const res = await getProjectByIdRequest(activeProjectId);
        const members = res.data?.members || [];
        if (active) {
          setKnownEngineers(
            members
              .map((m) => m.user)
              .filter((u) => u && u.role === "engineer" && u.isActive !== false)
          );
        }
      } catch {
        if (active) setKnownEngineers([]);
      }
    };
    Promise.resolve().then(loadProjectEngineers);
    return () => {
      active = false;
    };
  }, [activeProjectId, canAssignOnCreate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!activeProjectId) {
      setError("Please select a project first.");
      return;
    }

    if (!form.title.trim() || !form.description.trim() || !form.affectedService.trim()) {
      setError("Title, description, and affected service are required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        projectId: activeProjectId,
        title: form.title.trim(),
        description: form.description.trim(),
        severity: form.severity,
        category: form.category,
        affectedService: form.affectedService.trim()
      };
      if (canAssignOnCreate && form.assignedTo.trim()) {
        payload.assignedTo = form.assignedTo.trim();
      }
      const res = await createIncidentRequest(payload);
      const createdId = res.data?.incident?._id;
      navigate(createdId ? `/incidents/${createdId}` : "/incidents", {
        replace: true
      });
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to create incident."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        to="/incidents"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3AD] hover:text-[#F5F5F7]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to incidents
      </Link>

      <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-[#F5F5F7]">
          Report New Incident
        </h1>
        <p className="mt-1 text-xs text-[#A3A3AD]">
          Provide clear details to help engineers triage and resolve the issue.
        </p>

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-xs text-[#F43F8E]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="inc-project"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Project *
            </label>
            <select
              id="inc-project"
              value={activeProjectId}
              onChange={(e) => {
                selectProject(e.target.value);
                setForm({ ...form, projectId: e.target.value, assignedTo: "" });
              }}
              className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:border-[#3B5BFF] focus:outline-none"
            >
              <option value="">Select a project...</option>
              {projects
                .filter((p) => !p.isArchived)
                .map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="inc-title"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Title *
            </label>
            <input
              id="inc-title"
              type="text"
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Checkout API returning 502 Bad Gateway"
              className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="inc-severity"
                className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
              >
                Severity *
              </label>
              <select
                id="inc-severity"
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
                className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:border-[#3B5BFF] focus:outline-none"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="inc-category"
                className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
              >
                Category *
              </label>
              <select
                id="inc-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:border-[#3B5BFF] focus:outline-none"
              >
                <option value="infrastructure">Infrastructure</option>
                <option value="application">Application</option>
                <option value="database">Database</option>
                <option value="network">Network</option>
                <option value="security">Security</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="inc-service"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Affected Service *
            </label>
            <input
              id="inc-service"
              type="text"
              maxLength={150}
              value={form.affectedService}
              onChange={(e) =>
                setForm({ ...form, affectedService: e.target.value })
              }
              placeholder="e.g., api-gateway, orders-db"
              className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="inc-description"
              className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
            >
              Description *
            </label>
            <textarea
              id="inc-description"
              rows={4}
              maxLength={5000}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe symptoms, impact, and initial observations..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
            />
          </div>

          {canAssignOnCreate && (
            <div>
              <label
                htmlFor="inc-assignee"
                className="mb-1.5 block text-xs font-medium text-[#A3A3AD]"
              >
                Assign Engineer (optional)
              </label>
              {knownEngineers.length > 0 ? (
                <select
                  id="inc-assignee"
                  value={form.assignedTo}
                  onChange={(e) =>
                    setForm({ ...form, assignedTo: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] focus:border-[#3B5BFF] focus:outline-none"
                >
                  <option value="">Unassigned</option>
                  {knownEngineers.map((eng) => (
                    <option key={eng._id} value={eng._id}>
                      {eng.name} ({eng.email})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id="inc-assignee"
                  type="text"
                  value={form.assignedTo}
                  onChange={(e) =>
                    setForm({ ...form, assignedTo: e.target.value })
                  }
                  placeholder="Optional engineer User ID"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
                />
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/incidents"
              className="rounded-xl border border-white/[0.08] bg-[#292933] px-4 py-2.5 text-xs font-medium text-[#F5F5F7] hover:bg-[#343442]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-5 py-2.5 text-xs font-medium text-white transition hover:bg-[#2F4CE6] disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              {isSubmitting ? "Creating..." : "Create Incident"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateIncidentPage;
