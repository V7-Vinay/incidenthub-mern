import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  ShieldAlert
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useProjects } from "../context/ProjectContext.jsx";
import {
  acceptInvitationTokenRequest,
  validateInvitationTokenRequest
} from "../api/project.api.js";
import { extractErrorMessage } from "../api/axios.js";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";

const AcceptInvitationPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, isInitializing } = useAuth();
  const { refreshProjects, selectProject } = useProjects();

  const [invitation, setInvitation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [acceptError, setAcceptError] = useState("");
  const [isAccepting, setIsAccepting] = useState(false);

  useEffect(() => {
    let active = true;
    const validate = async () => {
      try {
        const res = await validateInvitationTokenRequest(token);
        if (active) {
          setInvitation(res.data?.invitation || null);
        }
      } catch (err) {
        if (active) {
          setError(extractErrorMessage(err, "Invalid or expired invitation."));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };
    validate();
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async () => {
    setAcceptError("");
    setIsAccepting(true);
    try {
      const res = await acceptInvitationTokenRequest(token);
      const projectId = res.data?.project?._id;
      await refreshProjects();
      if (projectId) {
        selectProject(projectId);
        navigate(`/projects/${projectId}`, { replace: true });
      } else {
        navigate("/projects", { replace: true });
      }
    } catch (err) {
      setAcceptError(extractErrorMessage(err, "Could not accept invitation."));
    } finally {
      setIsAccepting(false);
    }
  };

  if (isLoading || isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#111114]">
        <LoadingSpinner label="Validating project invitation..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#111114] px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/[0.06] bg-[#19191F] p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#3B5BFF] text-white">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-[#F5F5F7]">
              IncidentHub Invitation
            </h1>
            <p className="text-xs text-[#A3A3AD]">Project Team Access</p>
          </div>
        </div>

        {error || !invitation ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-sm text-[#F43F8E]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error || "Invitation is unavailable."}</span>
            </div>
            <Link
              to="/"
              className="block w-full rounded-xl bg-[#292933] py-2.5 text-center text-xs font-medium text-[#F5F5F7]"
            >
              Return to IncidentHub
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-2xl border border-white/[0.06] bg-[#202027] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
                <FolderKanban className="h-4 w-4 text-[#3B5BFF]" />
                {invitation.projectId?.name}
              </div>
              {invitation.projectId?.description && (
                <p className="mt-1.5 text-xs text-[#A3A3AD]">
                  {invitation.projectId.description}
                </p>
              )}
              <div className="mt-3 space-y-1 border-t border-white/[0.06] pt-3 text-xs text-[#A3A3AD]">
                <p>
                  Invited by:{" "}
                  <strong className="text-[#F5F5F7]">
                    {invitation.invitedBy?.name}
                  </strong>
                </p>
                <p>
                  Invited email:{" "}
                  <strong className="text-[#F5F5F7]">{invitation.email}</strong>
                </p>
              </div>
            </div>

            {acceptError && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#F43F8E]/30 bg-[#F43F8E]/10 px-4 py-3 text-xs text-[#F43F8E]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{acceptError}</span>
              </div>
            )}

            {!isAuthenticated ? (
              <div className="space-y-2.5">
                <p className="text-xs text-[#A3A3AD]">
                  Sign in with <strong>{invitation.email}</strong> to join this
                  project.
                </p>
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="block w-full rounded-xl bg-[#3B5BFF] py-2.5 text-center text-xs font-medium text-white hover:bg-[#2F4CE6]"
                >
                  Sign in to Accept
                </Link>
                <Link
                  to="/register"
                  state={{ from: location }}
                  className="block w-full rounded-xl border border-white/[0.08] bg-[#202027] py-2.5 text-center text-xs font-medium text-[#F5F5F7]"
                >
                  Create Account
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-[#A3A3AD]">
                  Signed in as{" "}
                  <strong className="text-[#F5F5F7]">{user?.email}</strong>
                </p>
                <button
                  type="button"
                  disabled={isAccepting}
                  onClick={handleAccept}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#22C55E] py-2.5 text-xs font-semibold text-[#111114] transition hover:bg-[#1EB054] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isAccepting ? "Joining project..." : "Accept Invitation"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AcceptInvitationPage;
