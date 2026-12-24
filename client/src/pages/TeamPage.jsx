import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  Mail,
  Plus,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useProjects } from "../context/ProjectContext.jsx";
import {
  getAvailableProjectUsersRequest,
  getIncomingProjectInvitationsRequest,
  getProjectByIdRequest,
  getProjectInvitationsRequest,
  inviteUserToProjectRequest,
  removeProjectMemberRequest,
  respondToProjectInvitationRequest,
  revokeProjectInvitationRequest
} from "../api/project.api.js";
import { extractErrorMessage } from "../api/axios.js";
import ProjectSelector from "../components/projects/ProjectSelector.jsx";
import SearchBar from "../components/common/SearchBar.jsx";
import FilterDropdown from "../components/common/FilterDropdown.jsx";
import Pagination from "../components/common/Pagination.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import { formatDateTime, getInitials } from "../utils/formatters.js";

const TeamPage = () => {
  const { user } = useAuth();
  const {
    selectedProjectId,
    projects,
    isLoadingProjects,
    refreshProjects,
    selectProject
  } = useProjects();

  const [details, setDetails] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [incomingInvitations, setIncomingInvitations] = useState([]);

  // Available registered users directory
  const [availableUsers, setAvailableUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [invitationFilter, setInvitationFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 8,
    total: 0,
    totalPages: 0
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadDirectory = useCallback(
    async (projectId, isHead) => {
      if (!projectId || !isHead) {
        setAvailableUsers([]);
        return;
      }
      const res = await getAvailableProjectUsersRequest(projectId, {
        search: search.trim() || undefined,
        invitationStatus: invitationFilter,
        page,
        limit: 8
      });
      setAvailableUsers(res.data?.users || []);
      setPagination(
        res.data?.pagination || { page: 1, limit: 8, total: 0, totalPages: 0 }
      );
    },
    [search, invitationFilter, page]
  );

  const loadTeam = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const incomingRes = await getIncomingProjectInvitationsRequest();
      setIncomingInvitations(incomingRes.data?.invitations || []);

      if (!selectedProjectId) {
        setDetails(null);
        setInvitations([]);
        setAvailableUsers([]);
        return;
      }

      const projRes = await getProjectByIdRequest(selectedProjectId);
      const data = projRes.data;
      setDetails(data);

      const isHead = data?.project?.myRole === "project_head";
      if (isHead) {
        const [invRes] = await Promise.all([
          getProjectInvitationsRequest(selectedProjectId),
          loadDirectory(selectedProjectId, true)
        ]);
        setInvitations(invRes.data?.invitations || []);
      } else {
        setInvitations([]);
        setAvailableUsers([]);
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load project team."));
    } finally {
      setIsLoading(false);
    }
  }, [selectedProjectId, loadDirectory]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadTeam();
      }
    });
    return () => {
      active = false;
    };
  }, [loadTeam]);

  const handleDirectInvite = async (targetUserId) => {
    setActionError("");
    setBusyId(targetUserId);
    try {
      await inviteUserToProjectRequest(selectedProjectId, targetUserId);
      await loadTeam();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to send invitation."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRevoke = async (invitationId) => {
    setActionError("");
    setBusyId(invitationId);
    try {
      await revokeProjectInvitationRequest(selectedProjectId, invitationId);
      await loadTeam();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to revoke invitation."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveMember = async (memberUserId) => {
    setActionError("");
    setBusyId(memberUserId);
    try {
      await removeProjectMemberRequest(selectedProjectId, memberUserId);
      await Promise.all([loadTeam(), refreshProjects()]);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to remove member."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondIncoming = async (invitationId, action) => {
    setActionError("");
    setBusyId(invitationId);
    try {
      const res = await respondToProjectInvitationRequest(invitationId, action);
      await refreshProjects();
      if (action === "accept" && res.data?.projectId) {
        selectProject(res.data.projectId);
      }
      await loadTeam();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to respond to invitation."));
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading || isLoadingProjects) {
    return <LoadingSpinner label="Loading project team..." size="lg" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-[#F5F5F7]">
              Project Team
            </h1>
            <ProjectSelector />
          </div>
          <p className="mt-1 text-xs text-[#A3A3AD]">
            {details
              ? details.project.myRole === "project_head"
                ? `You are the Project Head of ${details.project.name}. Invite members directly.`
                : `Viewing team members for ${details.project.name}.`
              : "Create a project or accept an invitation below."}
          </p>
        </div>

        {details && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#202027] px-3.5 py-1.5 text-xs text-[#F5F5F7]">
            <Shield className="h-3.5 w-3.5 text-[#3B5BFF]" />
            {details.project.myRole === "project_head"
              ? "Project Head"
              : "Project Member"}
          </span>
        )}
      </div>

      {actionError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-xs text-[#F43F8E]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Incoming Project Invitations for the Logged-In User */}
      {incomingInvitations.length > 0 && (
        <section className="rounded-3xl border border-[#3B5BFF]/30 bg-[#3B5BFF]/10 p-5">
          <h2 className="text-sm font-semibold text-[#F5F5F7]">
            Incoming Project Invitations ({incomingInvitations.length})
          </h2>
          <div className="mt-3 space-y-2.5">
            {incomingInvitations.map((inv) => (
              <div
                key={inv._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#202027] p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F5F5F7]">
                    {inv.projectId?.name || "Project"}
                  </p>
                  <p className="text-xs text-[#A3A3AD]">
                    Invited by {inv.invitedBy?.name} ({inv.invitedBy?.email}) •{" "}
                    {formatDateTime(inv.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === inv._id}
                    onClick={() => handleRespondIncoming(inv._id, "accept")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#22C55E] px-3.5 py-1.5 text-xs font-semibold text-[#111114] transition hover:bg-[#1EB054] disabled:opacity-60"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </button>
                  <button
                    type="button"
                    disabled={busyId === inv._id}
                    onClick={() => handleRespondIncoming(inv._id, "decline")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#292933] px-3.5 py-1.5 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#343442] disabled:opacity-60"
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {projects.length === 0 ? (
        <EmptyState
          title="No project selected"
          description="Create a project to become its Team Head and invite registered users."
          action={
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
            >
              <Plus className="h-3.5 w-3.5" />
              Go to My Projects
            </Link>
          }
        />
      ) : error || !details ? (
        <ErrorState
          title="Team data unavailable"
          message={error || "Project team not found."}
          onRetry={loadTeam}
        />
      ) : (
        <>
          {(() => {
            const { project, members } = details;
            const isHead = project.myRole === "project_head";
            const projectHeadMember = members.find(
              (m) => m.role === "project_head"
            );

            return (
              <>
                {/* Team Overview */}
                <section className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
                  <h2 className="text-base font-medium text-[#F5F5F7]">
                    Team Overview
                  </h2>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="min-w-0 rounded-2xl bg-[#292933]/70 p-4">
                      <span className="text-xs text-[#A3A3AD]">Project</span>
                      <p className="mt-1 truncate text-sm font-semibold text-[#F5F5F7]">
                        {project.name}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-2xl bg-[#292933]/70 p-4">
                      <span className="text-xs text-[#A3A3AD]">Project Head</span>
                      <p className="mt-1 truncate text-sm font-semibold text-[#F5F5F7]">
                        {projectHeadMember?.user?.name || project.createdBy?.name}
                      </p>
                      <p className="truncate text-xs text-[#A3A3AD]">
                        {projectHeadMember?.user?.email || project.createdBy?.email}
                      </p>
                    </div>
                    <div className="min-w-0 rounded-2xl bg-[#292933]/70 p-4">
                      <span className="text-xs text-[#A3A3AD]">
                        Total Members
                      </span>
                      <p className="mt-1 flex items-center gap-2 text-2xl font-semibold text-[#F5F5F7]">
                        <Users className="h-5 w-5 text-[#3B5BFF]" />
                        {members.length}
                      </p>
                    </div>
                  </div>
                </section>

                {/* Current Team Members */}
                <section className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
                  <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
                    Current Team Members ({members.length})
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.05] bg-[#292933]/70 p-4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3B5BFF]/20 text-xs font-semibold text-[#758EFF]">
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
                            <span className="mt-1 inline-block rounded-full bg-[#202027] px-2 py-0.5 text-[10px] capitalize text-[#A3A3AD]">
                              {m.role === "project_head" ? "Project Head" : "Member"}
                            </span>
                          </div>
                        </div>

                        {isHead && m.role !== "project_head" && (
                          <button
                            type="button"
                            disabled={busyId === m.user._id}
                            onClick={() => handleRemoveMember(m.user._id)}
                            aria-label={`Remove ${m.user?.name}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#F43F8E] transition hover:bg-[#F43F8E]/20 disabled:opacity-50"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Available Registered Users Directory (Team Head Only) */}
                {isHead && (
                  <section className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
                    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <h2 className="text-base font-medium text-[#F5F5F7]">
                          Available Registered Users
                        </h2>
                        <p className="text-xs text-[#A3A3AD]">
                          Invite any registered user directly to {project.name}.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <SearchBar
                          value={search}
                          onChange={(val) => {
                            setPage(1);
                            setSearch(val);
                          }}
                          placeholder="Search name or email..."
                          className="w-full sm:w-56"
                        />
                        <FilterDropdown
                          label="Status"
                          value={invitationFilter}
                          onChange={(val) => {
                            setPage(1);
                            setInvitationFilter(val);
                          }}
                          allLabel=""
                          options={[
                            { value: "all", label: "All Users" },
                            { value: "none", label: "Not Invited" },
                            { value: "pending", label: "Invitation Pending" },
                            { value: "declined", label: "Declined" }
                          ]}
                        />
                      </div>
                    </div>

                    {availableUsers.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#A3A3AD]">
                        No matching registered users available to invite.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        {availableUsers.map((candidate) => (
                          <div
                            key={candidate.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.05] bg-[#292933]/70 p-4"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3B5BFF]/20 text-xs font-semibold text-[#758EFF]">
                                {getInitials(candidate.name)}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#F5F5F7]">
                                  {candidate.name}
                                </p>
                                <p className="flex items-center gap-1 truncate text-xs text-[#A3A3AD]">
                                  <Mail className="h-3 w-3 shrink-0" />
                                  {candidate.email}
                                </p>
                                <span className="mt-1 inline-block rounded-full bg-[#202027] px-2 py-0.5 text-[10px] capitalize text-[#A3A3AD]">
                                  {candidate.role}
                                </span>
                              </div>
                            </div>

                            <div>
                              {candidate.invitationStatus === "pending" ? (
                                <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-medium text-[#F59E0B]">
                                  <Clock className="h-3.5 w-3.5" />
                                  Invitation Pending
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={
                                    busyId === candidate.id ||
                                    project.isArchived
                                  }
                                  onClick={() =>
                                    handleDirectInvite(candidate.id)
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BFF] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#2F4CE6] disabled:opacity-60"
                                >
                                  <UserPlus className="h-3.5 w-3.5" />
                                  {candidate.invitationStatus === "declined"
                                    ? "Invite Again"
                                    : "Invite"}
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <Pagination
                      page={pagination.page}
                      totalPages={pagination.totalPages}
                      total={pagination.total}
                      onPageChange={setPage}
                    />
                  </section>
                )}

                {/* Pending Invitations (Team Head Only) */}
                {isHead && (
                  <section className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
                    <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
                      Pending Invitations ({invitations.length})
                    </h2>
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
                                Sent {formatDateTime(inv.createdAt)} • Expires{" "}
                                {formatDateTime(inv.expiresAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busyId === inv._id}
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
                  </section>
                )}
              </>
            );
          })()}
        </>
      )}
    </div>
  );
};

export default TeamPage;
