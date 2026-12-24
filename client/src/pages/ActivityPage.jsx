import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  getIncidentActivityRequest,
  getIncidentsRequest
} from "../api/incident.api.js";
import { useProjects } from "../context/ProjectContext.jsx";
import ProjectSelector from "../components/projects/ProjectSelector.jsx";
import { extractErrorMessage } from "../api/axios.js";
import ActivityTimeline from "../components/incidents/ActivityTimeline.jsx";
import LoadingSpinner from "../components/common/LoadingSpinner.jsx";
import ErrorState from "../components/common/ErrorState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import { formatShortId } from "../utils/formatters.js";

const ActivityPage = () => {
  const { selectedProjectId, selectedProject } = useProjects();
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadActivityFeed = useCallback(async () => {
    if (!selectedProjectId) {
      setEntries([]);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const incRes = await getIncidentsRequest({
        projectId: selectedProjectId,
        limit: 10,
        sortBy: "updatedAt",
        sortOrder: "desc"
      });
      const incidents = incRes.data?.incidents || [];

      const timelineResponses = await Promise.all(
        incidents.map(async (inc) => {
          const actRes = await getIncidentActivityRequest(inc._id, {
            limit: 10
          });
          return (actRes.data?.activities || []).map((act) => ({
            ...act,
            incidentTitle: inc.title,
            incidentRefId: inc._id
          }));
        })
      );

      const merged = timelineResponses
        .flat()
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

      setEntries(merged);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load activity feed."));
    } finally {
      setIsLoading(false);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadActivityFeed();
      }
    });
    return () => {
      active = false;
    };
  }, [loadActivityFeed]);

  if (isLoading) {
    return <LoadingSpinner label="Loading recent incident activity..." size="lg" />;
  }

  if (error) {
    return (
      <ErrorState
        title="Activity unavailable"
        message={error}
        onRetry={loadActivityFeed}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-[#F5F5F7]">Activity</h1>
            <ProjectSelector />
          </div>
          <p className="mt-1 text-xs text-[#A3A3AD]">
            {selectedProject
              ? `Audit trail for ${selectedProject.name}.`
              : "Select a project to view its activity timeline."}
          </p>
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="No activity yet"
          description="Activity will appear here as incidents are created, assigned, updated, and resolved."
        />
      ) : (
        <div className="space-y-4 rounded-3xl border border-white/[0.06] bg-[#202027] p-6">
          {entries.map((entry) => (
            <div key={entry._id} className="space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] text-[#A3A3AD]">
                <Link
                  to={`/incidents/${entry.incidentRefId}`}
                  className="font-mono font-semibold text-[#3B5BFF] hover:underline"
                >
                  {formatShortId(entry.incidentRefId)}
                </Link>
                <span>•</span>
                <Link
                  to={`/incidents/${entry.incidentRefId}`}
                  className="truncate text-[#F5F5F7]/80 hover:underline"
                >
                  {entry.incidentTitle}
                </Link>
              </div>
              <ActivityTimeline activities={[entry]} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityPage;
