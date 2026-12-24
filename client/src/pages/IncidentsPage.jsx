import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LayoutGrid, List, Plus } from "lucide-react";
import { getIncidentsRequest } from "../api/incident.api.js";
import { extractErrorMessage } from "../api/axios.js";
import { useProjects } from "../context/ProjectContext.jsx";
import ProjectSelector from "../components/projects/ProjectSelector.jsx";
import SearchBar from "../components/common/SearchBar.jsx";
import FilterDropdown from "../components/common/FilterDropdown.jsx";
import Pagination from "../components/common/Pagination.jsx";
import IncidentTable from "../components/incidents/IncidentTable.jsx";
import IncidentCard from "../components/incidents/IncidentCard.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

const IncidentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectedProjectId, selectedProject } = useProjects();

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [severity, setSeverity] = useState(searchParams.get("severity") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "createdAt");
  const [sortOrder, setSortOrder] = useState(
    searchParams.get("sortOrder") || "desc"
  );
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [viewMode, setViewMode] = useState("table");

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchIncidents = useCallback(async () => {
    if (!selectedProjectId) {
      setIncidents([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const res = await getIncidentsRequest({
        projectId: selectedProjectId,
        search: search.trim() || undefined,
        severity: severity || undefined,
        status: status || undefined,
        category: category || undefined,
        sortBy,
        sortOrder,
        page,
        limit: 10
      });
      setIncidents(res.data?.incidents || []);
      setPagination(
        res.data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 0 }
      );
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load incidents."));
    } finally {
      setIsLoading(false);
    }
  }, [selectedProjectId, search, severity, status, category, sortBy, sortOrder, page]);

  useEffect(() => {
    const nextParams = {};
    if (search.trim()) nextParams.search = search.trim();
    if (severity) nextParams.severity = severity;
    if (status) nextParams.status = status;
    if (category) nextParams.category = category;
    if (sortBy !== "createdAt") nextParams.sortBy = sortBy;
    if (sortOrder !== "desc") nextParams.sortOrder = sortOrder;
    if (page > 1) nextParams.page = String(page);
    setSearchParams(nextParams, { replace: true });
  }, [search, severity, status, category, sortBy, sortOrder, page, setSearchParams]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchIncidents();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchIncidents]);

  const resetPageAndSet = (setter) => (val) => {
    setPage(1);
    setter(val);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-[#F5F5F7]">Incidents</h1>
            <ProjectSelector />
          </div>
          <p className="mt-1 text-xs text-[#A3A3AD]">
            {selectedProject
              ? `Showing incidents for ${selectedProject.name}.`
              : "Select or create a project to view incidents."}
          </p>
        </div>

        <Link
          to="/incidents/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#2F4CE6]"
        >
          <Plus className="h-4 w-4" />
          Create Incident
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#202027] p-4 lg:flex-row lg:items-center lg:justify-between">
        <SearchBar
          value={search}
          onChange={resetPageAndSet(setSearch)}
          placeholder="Search by title or description..."
          className="w-full lg:max-w-xs"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <FilterDropdown
            label="Severity"
            value={severity}
            onChange={resetPageAndSet(setSeverity)}
            allLabel="All Severities"
            options={[
              { value: "critical", label: "Critical" },
              { value: "high", label: "High" },
              { value: "medium", label: "Medium" },
              { value: "low", label: "Low" }
            ]}
          />
          <FilterDropdown
            label="Status"
            value={status}
            onChange={resetPageAndSet(setStatus)}
            allLabel="All Statuses"
            options={[
              { value: "open", label: "Open" },
              { value: "in_progress", label: "In Progress" },
              { value: "resolved", label: "Resolved" },
              { value: "closed", label: "Closed" }
            ]}
          />
          <FilterDropdown
            label="Category"
            value={category}
            onChange={resetPageAndSet(setCategory)}
            allLabel="All Categories"
            options={[
              { value: "infrastructure", label: "Infrastructure" },
              { value: "application", label: "Application" },
              { value: "database", label: "Database" },
              { value: "network", label: "Network" },
              { value: "security", label: "Security" },
              { value: "other", label: "Other" }
            ]}
          />
          <FilterDropdown
            label="Sort"
            value={`${sortBy}:${sortOrder}`}
            onChange={(val) => {
              const [field, order] = val.split(":");
              setPage(1);
              setSortBy(field);
              setSortOrder(order);
            }}
            allLabel=""
            options={[
              { value: "createdAt:desc", label: "Newest Created" },
              { value: "createdAt:asc", label: "Oldest Created" },
              { value: "updatedAt:desc", label: "Recently Updated" },
              { value: "updatedAt:asc", label: "Least Recently Updated" }
            ]}
          />

          <div className="ml-auto inline-flex rounded-xl border border-white/[0.08] bg-[#19191F] p-0.5">
            <button
              type="button"
              aria-label="Table view"
              onClick={() => setViewMode("table")}
              className={`rounded-lg p-1.5 ${
                viewMode === "table"
                  ? "bg-[#292933] text-[#F5F5F7]"
                  : "text-[#A3A3AD]"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Card view"
              onClick={() => setViewMode("cards")}
              className={`rounded-lg p-1.5 ${
                viewMode === "cards"
                  ? "bg-[#292933] text-[#F5F5F7]"
                  : "text-[#A3A3AD]"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <LoadingSpinner label="Loading incidents..." />
      ) : error ? (
        <ErrorState
          title="Could not load incidents"
          message={error}
          onRetry={fetchIncidents}
        />
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No incidents found"
          description="Try clearing your filters or create a new incident."
          action={
            <Link
              to="/incidents/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#3B5BFF] px-4 py-2 text-xs font-medium text-white hover:bg-[#2F4CE6]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Incident
            </Link>
          }
        />
      ) : viewMode === "table" ? (
        <IncidentTable incidents={incidents} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {incidents.map((inc) => (
            <IncidentCard key={inc._id} incident={inc} />
          ))}
        </div>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        onPageChange={setPage}
      />
    </div>
  );
};

export default IncidentsPage;
