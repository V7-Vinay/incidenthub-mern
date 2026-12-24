import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Clock,
  Edit3,
  Mail,
  Shield,
  Trash2,
  UserMinus,
  UserPlus
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useProjects } from "../context/ProjectContext.jsx";
import {
  archiveProjectRequest,
  getAvailableProjectUsersRequest,
  getProjectByIdRequest,
  getProjectInvitationsRequest,
  inviteUserToProjectRequest,
  removeProjectMemberRequest,
  revokeProjectInvitationRequest,
  updateProjectRequest
} from "../api/project.api.js";
import { getIncidentStatsRequest } from "../api/incident.api.js";
import { extractErrorMessage } from "../api/axios.js";
import IncidentCard from "../components/incidents/IncidentCard.jsx";
import ActivityTimeline from "../components/incidents/ActivityTimeline.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import { formatDateTime, getInitials } from "../utils/formatters.js";

const ProjectDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { selectProject, refreshProjects } = useProjects();

  const [details, setDetails] = useState(null);
  const [stats, setStats] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);

  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", description: "" });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const loadProject = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [projRes, statsRes] = await Promise.all([
        getProjectByIdRequest(id),
        getIncidentStatsRequest({ projectId: id })
      ]);
      const data = projRes.data;
      setDetails(data);
      setStats(statsRes.data?.stats || null);
      setEditForm({
        name: data.project.name,
        description: data.project.description || ""
      });

      const isHead = data.project.myRole === "team_head" || isAdmin;
      if (isHead) {
        const [invRes, availRes] = await Promise.all([
          getProjectInvitationsRequest(id),
          getAvailableProjectUsersRequest(id, { limit: 20 })
        ]);
        setInvitations(invRes.data?.invitations || []);
        setAvailableUsers(availRes.data?.users || []);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load project details."));
    } finally {
      setIsLoading(false);
    }
  }, [id, isAdmin]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadProject();
      }
    });
    return () => {
      active = false;
    };
  }, [loadProject]);

  if (isLoading) {
    return <LoadingSpinner label="Loading project details..." size="lg" />;
  }

  if (error || !details) {
    return (
      <ErrorState
        title="Project unavailable"
        message={error || "Project not found."}
        onRetry={loadProject}
      />
    );
  }

  const { project, members, recentIncidents, recentActivity } = details;
  const isHead = project.myRole === "team_head" || isAdmin;

  const handleUpdateProject = async (e) => {
    e.preventDefault();
    setActionError("");
    setIsBusy(true);
    try {
      await updateProjectRequest(id, editForm);
      setIsEditing(false);
      await Promise.all([loadProject(), refreshProjects()]);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update project."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleArchive = async () => {
    if (!window.confirm("Archive this project? Incidents become read-only.")) {
      return;
    }
    setActionError("");
    setIsBusy(true);
    try {
      await archiveProjectRequest(id);
      await Promise.all([loadProject(), refreshProjects()]);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to archive project."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDirectInvite = async (targetUserId) => {
    setActionError("");
    setIsBusy(true);
    try {
      await inviteUserToProjectRequest(id, targetUserId);
      await loadProject();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to send invitation."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRevoke = async (invitationId) => {
    setActionError("");
    setIsBusy(true);
    try {
      await revokeProjectInvitationRequest(id, invitationId);
      await loadProject();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to revoke invitation."));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    setActionError("");
    setIsBusy(true);
    try {
      await removeProjectMemberRequest(id, memberUserId);
      await Promise.all([loadProject(), refreshProjects()]);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to remove member."));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3A3AD] hover:text-[#F5F5F7]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Projects
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              selectProject(project._id);
              navigate("/");
            }}
            className="rounded-xl bg-[#3B5BFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
          >
            Open in Dashboard
          </button>
          {isHead && !project.isArchived && (
            <>
              <button
                type="button"
                onClick={() => setIsEditing((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#202027] px-3.5 py-2 text-xs font-medium text-[#F5F5F7] hover:bg-[#292933]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {isEditing ? "Cancel" : "Edit"}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleArchive}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-3.5 py-2 text-xs font-medium text-[#F43F8E] hover:bg-[#F43F8E]/20"
              >
                <Archive className="h-3.5 w-3.5" />
                Archive
              </button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-xs text-[#F43F8E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Project Header + Stats */}
      <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
        {isEditing ? (
          <form onSubmit={handleUpdateProject} className="space-y-4">
            <input
              type="text"
              value={editForm.name}
              onChange={(e) =>
                setEditForm({ ...editForm, name: e.target.value })
              }
              className="w-full rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-2 text-sm text-[#F5F5F7]"
            />
            <textarea
              rows={3}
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
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-semibold text-[#F5F5F7]">
                  {project.name}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    project.isArchived
                      ? "bg-[#292933] text-[#A3A3AD]"
                      : "bg-[#22C55E]/15 text-[#22C55E]"
                  }`}
                >
                  {project.isArchived ? "Archived" : "Active"}
                </span>
              </div>
              <p className="mt-1.5 max-w-2xl text-sm text-[#A3A3AD]">
                {project.description || "No description provided."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { label: "Total", val: stats?.total ?? 0 },
                { label: "Open", val: stats?.open ?? 0 },
                { label: "Critical", val: stats?.critical ?? 0 },
                { label: "Members", val: members.length }
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl bg-[#292933]/70 px-4 py-3 text-center"
                >
                  <div className="text-xl font-semibold text-[#F5F5F7]">
                    {s.val}
                  </div>
                  <div className="text-[11px] text-[#A3A3AD]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Team Members & Invitations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-6">
          <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
            Project Team Members ({members.length})
          </h2>
          <div className="space-y-2.5">
            {members.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#292933]/70 p-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#3B5BFF]/20 text-xs font-semibold text-[#758EFF]">
                    {getInitials(m.user?.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#F5F5F7]">
                      {m.user?.name}
                      {m.user?._id === user?.id ? " (You)" : ""}
                    </p>
                    <p className="truncate text-xs text-[#A3A3AD]">
                      {m.user?.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#202027] px-2.5 py-0.5 text-[11px] capitalize text-[#F5F5F7]">
                    <Shield className="h-3 w-3 text-[#3B5BFF]" />
                    {m.role === "team_head" ? "Team Head" : "Member"}
                  </span>
                  {isHead && m.role !== "team_head" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRemoveMember(m.user._id)}
                      aria-label={`Remove ${m.user?.name}`}
                      className="rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 p-1.5 text-[#F43F8E] hover:bg-[#F43F8E]/20"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Available Registered Users & Pending Invitations (Team Head Only) */}
        {isHead && (
          <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-6">
            <h2 className="mb-3 flex items-center gap-2 text-base font-medium text-[#F5F5F7]">
              <UserPlus className="h-4 w-4 text-[#3B5BFF]" />
              Available Registered Users
            </h2>

            {availableUsers.length === 0 ? (
              <p className="py-3 text-xs text-[#A3A3AD]">
                All active registered users are already in this project.
              </p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {availableUsers.map((candidate) => (
                  <div
                    key={candidate.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#292933]/70 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#F5F5F7]">
                        {candidate.name}
                      </p>
                      <p className="flex items-center gap-1 truncate text-[11px] text-[#A3A3AD]">
                        <Mail className="h-3 w-3 shrink-0" />
                        {candidate.email}
                      </p>
                    </div>
                    {candidate.invitationStatus === "pending" ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-2.5 py-1 text-[11px] font-medium text-[#F59E0B]">
                        <Clock className="h-3 w-3" />
                        Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy || project.isArchived}
                        onClick={() => handleDirectInvite(candidate.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#3B5BFF] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#2F4CE6] disabled:opacity-60"
                      >
                        <UserPlus className="h-3 w-3" />
                        {candidate.invitationStatus === "declined"
                          ? "Invite Again"
                          : "Invite"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <h3 className="mt-5 mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#A3A3AD]">
              Pending Invitations ({invitations.length})
            </h3>
            {invitations.length === 0 ? (
              <p className="text-xs text-[#A3A3AD]">
                No pending invitations for this project.
              </p>
            ) : (
              <div className="space-y-2">
                {invitations.map((inv) => (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#292933]/70 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F5F5F7]">
                        {inv.email}
                      </p>
                      <p className="text-[11px] text-[#A3A3AD]">
                        Expires {formatDateTime(inv.expiresAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleRevoke(inv._id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-2.5 py-1 text-[11px] text-[#F43F8E] hover:bg-[#F43F8E]/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recent Incidents & Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-medium text-[#F5F5F7]">
              Recent Project Incidents
            </h2>
            <Link
              to="/incidents/new"
              onClick={() => selectProject(project._id)}
              className="rounded-xl bg-[#3B5BFF] px-3 py-1.5 text-xs font-medium text-white"
            >
              Report Incident
            </Link>
          </div>
          {recentIncidents.length === 0 ? (
            <p className="py-4 text-xs text-[#A3A3AD]">
              No incidents reported in this project yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {recentIncidents.slice(0, 4).map((inc) => (
                <IncidentCard key={inc._id} incident={inc} />
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
            Recent Activity
          </h2>
          <ActivityTimeline activities={recentActivity} />
        </div>
      </div>
    </div>
  );
};

export default ProjectDetailsPage;
