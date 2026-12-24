import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  getIncidentsRequest,
  getIncidentStatsRequest
} from "../api/incident.api.js";
import { useProjects } from "../context/ProjectContext.jsx";
import ProjectSelector from "../components/projects/ProjectSelector.jsx";
import { extractErrorMessage } from "../api/axios.js";
import IncidentChart from "../components/charts/IncidentChart.jsx";
import SeverityChart from "../components/charts/SeverityChart.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";

const AnalyticsPage = () => {
  const { selectedProjectId, selectedProject } = useProjects();
  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (!selectedProjectId) {
      setStats(null);
      setIncidents([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const [statsRes, incRes] = await Promise.all([
        getIncidentStatsRequest({ projectId: selectedProjectId }),
        getIncidentsRequest({ projectId: selectedProjectId, limit: 100 })
      ]);
      setStats(statsRes.data?.stats || null);
      setIncidents(incRes.data?.incidents || []);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load analytics."));
    } finally {
      setIsLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadAnalytics();
      }
    });
    return () => {
      active = false;
    };
  }, [loadAnalytics]);

  const categoryData = useMemo(() => {
    const counts = {
      infrastructure: 0,
      application: 0,
      database: 0,
      network: 0,
      security: 0,
      other: 0
    };
    for (const inc of incidents) {
      if (inc.category in counts) {
        counts[inc.category] += 1;
      }
    }
    return Object.entries(counts).map(([name, count]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      count
    }));
  }, [incidents]);

  if (isLoading) {
    return <LoadingSpinner label="Loading incident analytics..." size="lg" />;
  }

  if (error) {
    return (
      <ErrorState
        title="Analytics unavailable"
        message={error}
        onRetry={loadAnalytics}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-[#F5F5F7]">Analytics</h1>
            <ProjectSelector />
          </div>
          <p className="mt-1 text-xs text-[#A3A3AD]">
            {selectedProject
              ? `Real-time incident metrics for ${selectedProject.name}.`
              : "Select a project to view analytics."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total", value: stats?.total ?? 0, color: "text-[#F5F5F7]" },
          { label: "Open", value: stats?.open ?? 0, color: "text-[#3B5BFF]" },
          {
            label: "In Progress",
            value: stats?.inProgress ?? 0,
            color: "text-[#F59E0B]"
          },
          {
            label: "Resolved",
            value: stats?.resolved ?? 0,
            color: "text-[#22C55E]"
          },
          {
            label: "Closed",
            value: stats?.closed ?? 0,
            color: "text-[#A3A3AD]"
          },
          {
            label: "Critical",
            value: stats?.critical ?? 0,
            color: "text-[#F43F8E]"
          }
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-white/[0.06] bg-[#202027] p-4"
          >
            <span className="text-xs text-[#A3A3AD]">{kpi.label}</span>
            <p className={`mt-1 text-2xl font-semibold ${kpi.color}`}>
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-7">
          <IncidentChart incidents={incidents} />
        </div>
        <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6 lg:col-span-5">
          <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
            Severity Distribution
          </h2>
          <SeverityChart bySeverity={stats?.bySeverity} />
        </div>
      </div>

      <div className="rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
        <h2 className="mb-4 text-base font-medium text-[#F5F5F7]">
          Incidents by Category
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryData}
              margin={{ top: 10, right: 16, left: -20, bottom: 0 }}
            >
              <CartesianGrid
                stroke="rgba(255,255,255,0.06)"
                vertical={false}
              />
              <XAxis
                dataKey="name"
                stroke="#A3A3AD"
                tick={{ fill: "#A3A3AD", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                stroke="#A3A3AD"
                tick={{ fill: "#A3A3AD", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#292933",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: "#F5F5F7"
                }}
              />
              <Bar dataKey="count" fill="#3B5BFF" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsPage;
