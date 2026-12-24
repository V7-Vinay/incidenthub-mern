import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Edit3,
  Trash2,
  UserCheck
} from "lucide-react";
import {
  addIncidentCommentRequest,
  assignIncidentRequest,
  deleteIncidentRequest,
  getIncidentActivityRequest,
  getIncidentByIdRequest,
  getIncidentCommentsRequest,
  updateIncidentRequest,
  updateIncidentStatusRequest
} from "../api/incident.api.js";
import { getProjectByIdRequest } from "../api/project.api.js";
import { useProjects } from "../context/ProjectContext.jsx";
import { extractErrorMessage } from "../api/axios.js";
import StatusBadge from "../components/common/StatusBadge.jsx";
import SeverityBadge from "../components/common/SeverityBadge.jsx";
import CommentSection from "../components/incidents/CommentSection.jsx";
import ActivityTimeline from "../components/incidents/ActivityTimeline.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import { formatDateTime, formatShortId } from "../utils/formatters.js";

const ALLOWED_TRANSITIONS = {
  open: ["in_progress", "resolved", "closed"],
  in_progress: ["open", "resolved", "closed"],
  resolved: ["open", "in_progress", "closed"],
  closed: ["open", "in_progress"]
};

const IncidentDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects } = useProjects();

  const [incident, setIncident] = useState(null);
  const [comments, setComments] = useState([]);
  const [activities, setActivities] = useState([]);
  const [knownEngineers, setKnownEngineers] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    severity: "medium",
    category: "application",
    affectedService: ""
  });
  const [assigneeInput, setAssigneeInput] = useState("");

  const loadDetails = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [incRes, commRes, actRes] = await Promise.all([
        getIncidentByIdRequest(id),
        getIncidentCommentsRequest(id, { limit: 50 }),
        getIncidentActivityRequest(id, { limit: 50 })
      ]);
      const inc = incRes.data?.incident;
      setIncident(inc);
      setComments(commRes.data?.comments || []);
      setActivities(actRes.data?.activities || []);
      setEditForm({
        title: inc.title,
        description: inc.description,
        severity: inc.severity,
        category: inc.category,
        affectedService: inc.affectedService
      });
      setAssigneeInput(inc.assignedTo?._id || "");
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load incident details."));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadDetails();
      }
    });
    return () => {
      active = false;
    };
  }, [loadDetails]);

  const incidentProjectId = incident?.projectId?._id || incident?.projectId;
  const incidentProject = projects.find((p) => p._id === incidentProjectId);
  const isProjectHead = incidentProject?.myRole === "project_head";
  const isProjectArchived = Boolean(incident?.projectId?.isArchived);

  useEffect(() => {
    const projectId = incident?.projectId?._id || incident?.projectId;
    if (!isProjectHead || !projectId) return;
    const loadEngineers = async () => {
      try {
        const res = await getProjectByIdRequest(projectId);
        const members = res.data?.members || [];
        setKnownEngineers(
          members
            .map((m) => m.user)
            .filter((u) => u && u.role === "engineer" && u.isActive !== false)
        );
      } catch {
        setKnownEngineers([]);
      }
    };
    loadEngineers();
  }, [isProjectHead, incident]);

  if (isLoading) {
    return <LoadingSpinner label="Loading incident details..." size="lg" />;
  }

  if (error || !incident) {
    return (
      <ErrorState
        title="Incident unavailable"
        message={error || "Incident not found."}
        onRetry={loadDetails}
      />
    );
  }

  const canModify = !isProjectArchived;

  const allowedNextStatuses = ALLOWED_TRANSITIONS[incident.status] || [];

  const handleStatusChange = async (newStatus) => {
    setActionError("");
    setIsBusy(true);
    try {
      await updateIncidentStatusRequest(id, newStatus);
      await loadDetails();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update status."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setActionError("");
    setIsBusy(true);
    try {
      await updateIncidentRequest(id, editForm);
      setIsEditing(false);
      await loadDetails();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update incident."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setActionError("");
    setIsBusy(true);
    try {
      await assignIncidentRequest(id, assigneeInput.trim() || null);
      await loadDetails();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update assignment."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this incident and all comments/activity?")) {
      return;
    }
    setActionError("");
    setIsBusy(true);
    try {
      await deleteIncidentRequest(id);
      navigate("/incidents", { replace: true });
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete incident."));
      setIsBusy(false);
    }
  };

  const handleAddComment = async (content) => {
    setActionError("");
    setIsBusy(true);
    try {
      await addIncidentCommentRequest(id, content);
      await loadDetails();
      return true;
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to post comment."));
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3AD] hover:text-[#F5F5F7]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to incidents
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canModify && (
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#202027] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] hover:bg-[#292933]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              {isEditing ? "Cancel Edit" : "Edit Incident"}
            </button>
          )}
          {isProjectHead && !isProjectArchived && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-3.5 py-2 text-xs font-medium text-[#F43F8E] hover:bg-[#F43F8E]/20 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-xs text-[#F43F8E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#292933] px-2.5 py-1 font-mono text-xs text-[#A3A3AD]">
                  {formatShortId(incident._id)}
                </span>
                <StatusBadge status={incident.status} />
                <SeverityBadge severity={incident.severity} />
              </div>
              <span className="text-xs text-[#A3A3AD]">
                Created {formatDateTime(incident.createdAt)}
              </span>
            </div>

            {isEditing ? (
              <form onSubmit={handleEditSave} className="mt-5 space-y-4">
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2 text-sm text-[#F5F5F7]"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <select
                    value={editForm.severity}
                    onChange={(e) =>
                      setEditForm({ ...editForm, severity: e.target.value })
                    }
                    className="rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-2 text-xs text-[#F5F5F7]"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <select
                    value={editForm.category}
                    onChange={(e) =>
                      setEditForm({ ...editForm, category: e.target.value })
                    }
                    className="rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-2 text-xs text-[#F5F5F7]"
                  >
                    <option value="infrastructure">Infrastructure</option>
                    <option value="application">Application</option>
                    <option value="database">Database</option>
                    <option value="network">Network</option>
                    <option value="security">Security</option>
                    <option value="other">Other</option>
                  </select>
                  <input
                    type="text"
                    value={editForm.affectedService}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        affectedService: e.target.value
                      })
                    }
                    className="rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-2 text-xs text-[#F5F5F7]"
                  />
                </div>
                <textarea
                  rows={4}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm({ ...editForm, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2 text-sm text-[#F5F5F7]"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h1 className="mt-4 text-xl font-semibold text-[#F5F5F7]">
                  {incident.title}
                </h1>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#A3A3AD]">
                  {incident.description}
                </p>

                <div className="mt-6 grid grid-cols-2 gap-4 border-t border-white/[0.06] pt-4 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-[#A3A3AD]">Service</span>
                    <p className="mt-0.5 font-medium text-[#F5F5F7]">
                      {incident.affectedService}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#A3A3AD]">Category</span>
                    <p className="mt-0.5 font-medium capitalize text-[#F5F5F7]">
                      {incident.category}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#A3A3AD]">Reported by</span>
                    <p className="mt-0.5 font-medium text-[#F5F5F7]">
                      {incident.reportedBy?.name || "Unknown"}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#A3A3AD]">Assigned to</span>
                    <p className="mt-0.5 font-medium text-[#F5F5F7]">
                      {incident.assignedTo?.name || "Unassigned"}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
            <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
              Comments ({comments.length})
            </h2>
            <CommentSection
              comments={comments}
              onAddComment={handleAddComment}
              isSubmitting={isBusy}
              readOnly={isProjectArchived}
            />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-4">
          {!isProjectArchived && (
            <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-5">
              <h2 className="text-sm font-semibold text-[#F5F5F7]">
                Status Transition
              </h2>
              <p className="mt-1 text-xs text-[#A3A3AD]">
                Move this incident to an allowed next state.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {allowedNextStatuses.map((target) => (
                  <button
                    key={target}
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleStatusChange(target)}
                    className="rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-1.5 text-xs font-medium capitalize text-[#F5F5F7] transition hover:border-[#3B5BFF] hover:bg-[#3B5BFF]/20 disabled:opacity-50"
                  >
                    {target.replace("_", " ")}
                  </button>
                ))}
              </div>
              {incident.resolvedAt && (
                <p className="mt-3 text-[11px] text-[#22C55E]">
                  Resolved at: {formatDateTime(incident.resolvedAt)}
                </p>
              )}
            </div>
          )}

          {isProjectHead && !isProjectArchived && (
            <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
                <UserCheck className="h-4 w-4 text-[#3B5BFF]" />
                Assign Engineer
              </h2>
              <form onSubmit={handleAssign} className="mt-3 space-y-2.5">
                {knownEngineers.length > 0 ? (
                  <select
                    value={assigneeInput}
                    onChange={(e) => setAssigneeInput(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-2 text-xs text-[#F5F5F7]"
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
                    type="text"
                    value={assigneeInput}
                    onChange={(e) => setAssigneeInput(e.target.value)}
                    placeholder="Engineer User ID (blank to unassign)"
                    className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3 py-2 text-xs text-[#F5F5F7]"
                  />
                )}
                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full rounded-xl bg-[#3B5BFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6] disabled:opacity-60"
                >
                  Update Assignment
                </button>
              </form>
            </div>
          )}

          <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-5">
            <h2 className="mb-4 text-sm font-semibold text-[#F5F5F7]">
              Activity Timeline
            </h2>
            <ActivityTimeline activities={activities} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default IncidentDetailsPage;
