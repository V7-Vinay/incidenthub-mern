import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  LogOut,
  Menu,
  Plus,
  Search,
  Shield,
  User as UserIcon,
  X
} from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useProjects } from "../../context/ProjectContext.jsx";
import { getIncidentsRequest } from "../../api/incident.api.js";
import {
  getIncomingProjectInvitationsRequest,
  respondToProjectInvitationRequest
} from "../../api/project.api.js";
import {
  formatRelativeTime,
  formatShortId,
  getInitials
} from "../../utils/formatters.js";

const NAV_ITEMS = [
  { label: "Overview", to: "/", end: true },
  { label: "My Projects", to: "/projects" },
  { label: "Incidents", to: "/incidents" },
  { label: "Analytics", to: "/analytics" },
  { label: "Activity", to: "/activity" },
  { label: "Team", to: "/team" }
];

const Navbar = () => {
  const { user, logout } = useAuth();
  const { selectedProjectId, refreshProjects, selectProject } = useProjects();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [recentAlerts, setRecentAlerts] = useState([]);
  const [incomingInvitations, setIncomingInvitations] = useState([]);
  const [busyInviteId, setBusyInviteId] = useState(null);

  const profileRef = useRef(null);
  const notifRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const invRes = await getIncomingProjectInvitationsRequest();
      setIncomingInvitations(invRes.data?.invitations || []);
    } catch {
      setIncomingInvitations([]);
    }

    if (selectedProjectId) {
      try {
        const res = await getIncidentsRequest({
          projectId: selectedProjectId,
          status: "open",
          limit: 4,
          sortBy: "createdAt",
          sortOrder: "desc"
        });
        setRecentAlerts(res.data?.incidents || []);
      } catch {
        setRecentAlerts([]);
      }
    } else {
      setRecentAlerts([]);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchNotifications();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleNotifications = async () => {
    const nextState = !notifOpen;
    setNotifOpen(nextState);
    if (nextState) {
      await fetchNotifications();
    }
  };

  const handleRespondInvitation = async (invitationId, action) => {
    setBusyInviteId(invitationId);
    try {
      const res = await respondToProjectInvitationRequest(invitationId, action);
      await Promise.all([fetchNotifications(), refreshProjects()]);
      if (action === "accept" && res.data?.projectId) {
        selectProject(res.data.projectId);
        setNotifOpen(false);
        navigate(`/projects/${res.data.projectId}`);
      }
    } finally {
      setBusyInviteId(null);
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setSearchOpen(false);
    setQuickQuery("");
    navigate(
      trimmed
        ? `/incidents?search=${encodeURIComponent(trimmed)}`
        : "/incidents"
    );
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const inviteCount = incomingInvitations.length;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.04] bg-[#111114]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          to="/"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[#F5F5F7]"
        >
          <span>IncidentHub</span>
        </Link>

        {/* Center Pill Navigation (Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-white/[0.05] bg-[#19191F] p-1 lg:flex"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-medium transition xl:px-5 ${
                  isActive
                    ? "bg-[#292933] text-[#F5F5F7] shadow-sm"
                    : "text-[#A3A3AD] hover:text-[#F5F5F7]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2.5">
          {searchOpen ? (
            <form onSubmit={handleQuickSearch} className="hidden sm:flex">
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onBlur={() => {
                  if (!quickQuery) setSearchOpen(false);
                }}
                placeholder="Search incidents..."
                className="w-44 rounded-full border border-white/[0.1] bg-[#19191F] px-3.5 py-1.5 text-xs text-[#F5F5F7] placeholder-[#6E6E7A] focus:border-[#3B5BFF] focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              aria-label="Search incidents"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#19191F] text-[#A3A3AD] transition hover:bg-[#292933] hover:text-[#F5F5F7]"
            >
              <Search className="h-4 w-4" />
            </button>
          )}

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              aria-label="Notifications"
              onClick={toggleNotifications}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#19191F] text-[#A3A3AD] transition hover:bg-[#292933] hover:text-[#F5F5F7]"
            >
              <Bell className="h-4 w-4" />
              {inviteCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F43F8E] px-1 text-[10px] font-bold text-white">
                  {inviteCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/[0.08] bg-[#202027] p-4 shadow-2xl">
                {inviteCount > 0 && (
                  <div className="mb-4 border-b border-white/[0.06] pb-3">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#F5F5F7]">
                        Project Invitations ({inviteCount})
                      </span>
                      <Link
                        to="/team"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] font-medium text-[#3B5BFF] hover:underline"
                      >
                        Manage
                      </Link>
                    </div>
                    <div className="space-y-2">
                      {incomingInvitations.map((inv) => (
                        <div
                          key={inv._id}
                          className="rounded-xl border border-[#3B5BFF]/30 bg-[#3B5BFF]/10 p-2.5"
                        >
                          <p className="text-xs font-semibold text-[#F5F5F7]">
                            {inv.projectId?.name || "Project"}
                          </p>
                          <p className="text-[11px] text-[#A3A3AD]">
                            Invited by {inv.invitedBy?.name}
                          </p>
                          <div className="mt-2 flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyInviteId === inv._id}
                              onClick={() =>
                                handleRespondInvitation(inv._id, "accept")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E] px-2.5 py-1 text-[11px] font-semibold text-[#111114] disabled:opacity-60"
                            >
                              <Check className="h-3 w-3" />
                              Accept
                            </button>
                            <button
                              type="button"
                              disabled={busyInviteId === inv._id}
                              onClick={() =>
                                handleRespondInvitation(inv._id, "decline")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#292933] px-2.5 py-1 text-[11px] text-[#F5F5F7] disabled:opacity-60"
                            >
                              <X className="h-3 w-3" />
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F5F5F7]">
                    Open Incident Alerts
                  </span>
                  <Link
                    to="/incidents?status=open"
                    onClick={() => setNotifOpen(false)}
                    className="text-[11px] font-medium text-[#3B5BFF] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {recentAlerts.length === 0 ? (
                  <p className="py-3 text-center text-xs text-[#A3A3AD]">
                    No open incidents right now.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {recentAlerts.map((inc) => (
                      <Link
                        key={inc._id}
                        to={`/incidents/${inc._id}`}
                        onClick={() => setNotifOpen(false)}
                        className="block rounded-xl bg-[#292933]/70 p-2.5 transition hover:bg-[#292933]"
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#A3A3AD]">
                          <span className="font-mono">
                            {formatShortId(inc._id)}
                          </span>
                          <span>{formatRelativeTime(inc.createdAt)}</span>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-[#F5F5F7]">
                          {inc.title}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* User Avatar & Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              aria-label="User menu"
              onClick={() => setProfileOpen((v) => !v)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-[#3B5BFF] text-xs font-semibold text-white transition hover:ring-2 hover:ring-[#3B5BFF]/40"
            >
              {getInitials(user?.name)}
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-white/[0.08] bg-[#202027] p-3 shadow-2xl">
                <div className="border-b border-white/[0.06] px-2 pb-3">
                  <p className="truncate text-sm font-semibold text-[#F5F5F7]">
                    {user?.name}
                  </p>
                  <p className="truncate text-xs text-[#A3A3AD]">
                    {user?.email}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#292933] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#F5F5F7]">
                    <Shield className="h-3 w-3 text-[#3B5BFF]" />
                    {user?.role}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  <Link
                    to="/incidents/new"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#3B5BFF]" />
                    Report Incident
                  </Link>
                  <Link
                    to="/team"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
                  >
                    <UserIcon className="h-3.5 w-3.5 text-[#A3A3AD]" />
                    Team & Invitations
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-[#F43F8E] transition hover:bg-[#F43F8E]/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Mobile/Tablet Hamburger */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#19191F] text-[#F5F5F7] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile/Tablet Navigation Drawer */}
      {mobileOpen && (
        <nav className="border-t border-white/[0.06] bg-[#19191F] px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    isActive
                      ? "bg-[#292933] text-[#F5F5F7]"
                      : "text-[#A3A3AD] hover:text-[#F5F5F7]"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar;
