import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  FolderOpen,
  Info,
  Layers,
  Plus,
  Search
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import { useProjects } from "../context/ProjectContext.jsx";
import {
  getIncidentsRequest,
  getIncidentStatsRequest
} from "../api/incident.api.js";
import { extractErrorMessage } from "../api/axios.js";
import ProjectSelector from "../components/projects/ProjectSelector.jsx";
import IncidentChart from "../components/charts/IncidentChart.jsx";
import SeverityChart from "../components/charts/SeverityChart.jsx";
import IncidentCard from "../components/incidents/IncidentCard.jsx";
import StatCard from "../components/incidents/StatCard.jsx";
import FilterDropdown from "../components/common/FilterDropdown.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

const DashboardPage = () => {
  const { user } = useAuth();
  const { selectedProjectId, selectedProject, projects, isLoadingProjects } =
    useProjects();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  const [quickSearch, setQuickSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboardData = useCallback(async () => {
    if (!selectedProjectId) {
      setStats(null);
      setIncidents([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const [statsRes, incidentsRes] = await Promise.all([
        getIncidentStatsRequest({ projectId: selectedProjectId }),
        getIncidentsRequest({
          projectId: selectedProjectId,
          limit: 50,
          sortBy: "createdAt",
          sortOrder: "desc"
        })
      ]);
      setStats(statsRes.data?.stats || null);
      setIncidents(incidentsRes.data?.incidents || []);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load dashboard metrics."));
    } finally {
      setIsLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchDashboardData();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchDashboardData]);

  const activeIncidents = useMemo(() => {
    const filtered = statusFilter
      ? incidents.filter((i) => i.status === statusFilter)
      : incidents;
    const sorted = [...filtered].sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortOrder === "asc" ? ta - tb : tb - ta;
    });
    return sorted.slice(0, 2);
  }, [incidents, statusFilter, sortOrder]);

  const mostAffectedService = useMemo(() => {
    if (incidents.length === 0) return "No services impacted";
    const counts = {};
    for (const inc of incidents) {
      const svc = inc.affectedService || "Unknown";
      counts[svc] = (counts[svc] || 0) + 1;
    }
    const [topService, count] = Object.entries(counts).sort(
      (a, b) => b[1] - a[1]
    )[0];
    return `${topService} (${count} incident${count === 1 ? "" : "s"})`;
  }, [incidents]);

  const statusPills = useMemo(() => {
    const total = stats?.total || 0;
    const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return [
      {
        label: "Open",
        pct: pct(stats?.open || 0),
        cls: "bg-[#F43F8E] text-white"
      },
      {
        label: "In Progress",
        pct: pct(stats?.inProgress || 0),
        cls: "bg-[#F5F5F7] text-[#111114]"
      },
      {
        label: "Resolved",
        pct: pct(stats?.resolved || 0),
        cls: "bg-[#292933] text-[#F5F5F7]"
      },
      {
        label: "Closed",
        pct: pct(stats?.closed || 0),
        cls: "bg-[#202027] bg-hatch-subtle text-[#A3A3AD] border border-white/[0.08]"
      }
    ];
  }, [stats]);

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/incidents?search=${encodeURIComponent(q)}` : "/incidents");
  };

  if (isLoading || isLoadingProjects) {
    return <LoadingSpinner label="Loading IncidentHub overview..." size="lg" />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        title="No project selected"
        description="Create your first project or accept an invitation link to start managing project incidents."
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
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Dashboard unavailable"
        message={error}
        onRetry={fetchDashboardData}
      />
    );
  }

  const firstName = user?.name?.split(" ")[0] || "Engineer";

  return (
    <div className="space-y-5">
      {/* Welcome & Top KPI Row */}
      <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F7] sm:text-3xl">
              Welcome back,{" "}
              <span className="font-normal text-[#A3A3AD]">{user?.name}</span>
            </h1>
            <ProjectSelector />
          </div>
          {selectedProject && (
            <p className="text-xs text-[#A3A3AD]">
              Active project:{" "}
              <strong className="text-[#F5F5F7]">{selectedProject.name}</strong>{" "}
              ({selectedProject.myRole === "project_head" ? "Project Head" : "Member"})
            </p>
          )}

          {/* 4 Compact Status Distribution Pills */}
          <div className="grid max-w-xl grid-cols-2 gap-2.5 sm:grid-cols-4">
            {statusPills.map((pill) => (
              <div key={pill.label} className="space-y-1">
                <span className="block text-[11px] text-[#A3A3AD]">
                  {pill.label}
                </span>
                <div
                  className={`flex h-8 items-center rounded-full px-3.5 text-xs font-semibold ${pill.cls}`}
                >
                  {pill.pct}%
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Large KPI Numerals */}
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4 lg:gap-8">
          <StatCard
            label="Total Incidents"
            value={stats?.total ?? 0}
            icon={Layers}
            accentColor="text-[#3B5BFF]"
          />
          <StatCard
            label="Critical"
            value={stats?.critical ?? 0}
            icon={AlertOctagon}
            accentColor="text-[#F43F8E]"
          />
          <StatCard
            label="Open"
            value={stats?.open ?? 0}
            icon={FolderOpen}
            accentColor="text-[#F59E0B]"
          />
          <StatCard
            label="Resolved"
            value={stats?.resolved ?? 0}
            icon={CheckCircle2}
            accentColor="text-[#22C55E]"
          />
        </div>
      </section>

      {/* Middle Row: Summary + Incident Frequency + Critical Incident Blue Card */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Summary + Frequency Combined Panel */}
        <div className="grid grid-cols-1 gap-6 rounded-3xl border border-white/[0.06] bg-[#202027] p-5 sm:p-6 lg:col-span-9 lg:grid-cols-12">
          {/* Left: Summary Panel */}
          <div className="flex flex-col justify-between lg:col-span-4">
            <div>
              <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
                Summary
              </h2>
              <div className="space-y-2.5">
                {[
                  {
                    label: "Open",
                    count: stats?.byStatus?.open ?? 0,
                    dot: "bg-[#3B5BFF]"
                  },
                  {
                    label: "In Progress",
                    count: stats?.byStatus?.in_progress ?? 0,
                    dot: "bg-[#F59E0B]"
                  },
                  {
                    label: "Resolved",
                    count: stats?.byStatus?.resolved ?? 0,
                    dot: "bg-[#22C55E]"
                  },
                  {
                    label: "Closed",
                    count: stats?.byStatus?.closed ?? 0,
                    dot: "bg-[#A3A3AD]"
                  }
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.04] bg-[#292933]/75 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2 w-2 rounded-full ${row.dot}`} />
                      <span className="text-xs font-medium text-[#F5F5F7]">
                        {row.label}
                      </span>
                    </div>
                    <span className="rounded-full bg-[#202027] px-3 py-0.5 font-mono text-xs font-semibold text-[#F5F5F7]">
                      {row.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#A3A3AD]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A3A3AD]" />
              <span>
                Status distribution reflects live records in MongoDB.
              </span>
            </div>
          </div>

          {/* Right: Incident Frequency Chart */}
          <div className="lg:col-span-8">
            <IncidentChart incidents={incidents} />
          </div>
        </div>

        {/* Right: Electric Blue Critical Incident Panel */}
        <div className="flex flex-col justify-between rounded-3xl bg-[#2557FF] p-5 text-white shadow-lg sm:p-6 lg:col-span-3">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Critical Incidents
              </h2>
              <Link
                to="/incidents?severity=critical"
                aria-label="View critical incidents"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-white/85">
              Most affected service:{" "}
              <strong className="font-semibold text-white">
                {mostAffectedService}
              </strong>
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <Link
              to="/incidents?severity=critical"
              className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-[#111114] shadow-md transition hover:bg-white/95"
            >
              <span className="text-xs font-semibold">Critical Severity</span>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#111114] px-2 font-mono text-xs font-semibold text-white">
                {stats?.critical ?? 0}
              </span>
            </Link>

            <Link
              to="/incidents?severity=high"
              className="flex items-center justify-between rounded-2xl bg-white/90 px-4 py-3 text-[#111114] shadow-md transition hover:bg-white"
            >
              <span className="text-xs font-semibold">High Severity</span>
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#111114] px-2 font-mono text-xs font-semibold text-white">
                {stats?.bySeverity?.high ?? 0}
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Row: Active Incidents + Statistics + Quick Actions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Active Incidents + Statistics Combined Panel */}
        <div className="grid grid-cols-1 gap-6 rounded-3xl border border-white/[0.06] bg-[#202027] p-5 sm:p-6 lg:col-span-8 lg:grid-cols-12">
          {/* Active Incidents */}
          <div className="flex flex-col justify-between lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-medium text-[#F5F5F7]">
                Active incidents
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <FilterDropdown
                  value={sortOrder}
                  onChange={setSortOrder}
                  allLabel=""
                  options={[
                    { value: "desc", label: "Newest" },
                    { value: "asc", label: "Oldest" }
                  ]}
                />
                <FilterDropdown
                  value={statusFilter}
                  onChange={setStatusFilter}
                  allLabel="All"
                  options={[
                    { value: "open", label: "Open" },
                    { value: "in_progress", label: "In Progress" },
                    { value: "resolved", label: "Resolved" },
                    { value: "closed", label: "Closed" }
                  ]}
                />
                <Link
                  to="/incidents"
                  className="rounded-xl bg-[#292933] px-3 py-1.5 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#343442]"
                >
                  View all
                </Link>
              </div>
            </div>

            {activeIncidents.length === 0 ? (
              <EmptyState
                title="No matching incidents"
                description="Create a new incident or adjust your status filter."
                action={
                  <Link
                    to="/incidents/new"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#3B5BFF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Report Incident
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeIncidents.map((inc) => (
                  <IncidentCard key={inc._id} incident={inc} />
                ))}
              </div>
            )}
          </div>

          {/* Statistics Panel */}
          <div className="flex flex-col justify-between border-t border-white/[0.06] pt-5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-medium text-[#F5F5F7]">
                Statistics
              </h2>
              <Link
                to="/analytics"
                aria-label="Open analytics"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#292933] text-[#F5F5F7] transition hover:bg-[#343442]"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <SeverityChart bySeverity={stats?.bySeverity} />
          </div>
        </div>

        {/* Bottom-Right: Quick Actions Panel */}
        <div className="flex flex-col justify-between rounded-3xl border border-white/[0.06] bg-[#202027] p-5 sm:p-6 lg:col-span-4">
          <div>
            <p className="text-xs text-[#A3A3AD]">Hi, {firstName}</p>
            <h2 className="mt-1 text-lg font-medium text-[#F5F5F7]">
              Quick incident actions
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link
                to="/incidents/new"
                className="flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-[#292933]/80 px-3.5 py-3 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
              >
                <Plus className="h-4 w-4 text-[#3B5BFF]" />
                Report incident
              </Link>
              <Link
                to="/incidents?status=open"
                className="flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-[#292933]/80 px-3.5 py-3 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
              >
                <FolderOpen className="h-4 w-4 text-[#F43F8E]" />
                Open queue
              </Link>
              <Link
                to="/analytics"
                className="flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-[#292933]/80 px-3.5 py-3 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
              >
                <BarChart3 className="h-4 w-4 text-[#22C55E]" />
                Analytics
              </Link>
              <Link
                to="/activity"
                className="flex items-center gap-2.5 rounded-2xl border border-white/[0.05] bg-[#292933]/80 px-3.5 py-3 text-xs font-medium text-[#F5F5F7] transition hover:bg-[#292933]"
              >
                <Activity className="h-4 w-4 text-[#F59E0B]" />
                Activity log
              </Link>
            </div>
          </div>

          <form onSubmit={handleQuickSearchSubmit} className="mt-4">
            <div className="relative">
              <input
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Search incidents by title or keyword..."
                className="w-full rounded-2xl border border-white/[0.06] bg-[#292933]/70 py-2.5 pr-10 pl-4 text-xs text-[#F5F5F7] placeholder-[#A3A3AD] focus:border-[#3B5BFF] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Run incident search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#A3A3AD] hover:text-[#F5F5F7]"
              >
                <Search className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
