import { useNavigate } from "react-router-dom";
import StatusBadge from "../common/StatusBadge.jsx";
import SeverityBadge from "../common/SeverityBadge.jsx";
import {
  formatRelativeTime,
  formatShortId,
  getInitials
} from "../../utils/formatters.js";

const IncidentCard = ({ incident }) => {
  const navigate = useNavigate();
  const person = incident.assignedTo || incident.reportedBy;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/incidents/${incident._id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigate(`/incidents/${incident._id}`);
        }
      }}
      className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-white/[0.06] bg-[#292933]/75 p-4 transition hover:border-white/[0.15] hover:bg-[#292933]"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={incident.status} />
            <SeverityBadge severity={incident.severity} />
          </div>
          <div className="text-right text-[11px] leading-tight text-[#A3A3AD]">
            <div className="font-mono font-medium text-[#F5F5F7]/80">
              {formatShortId(incident._id)}
            </div>
            <div>{formatRelativeTime(incident.createdAt)}</div>
          </div>
        </div>

        <h4 className="mt-3 line-clamp-1 text-sm font-semibold text-[#F5F5F7] group-hover:text-white">
          {incident.title}
        </h4>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A3A3AD]">
          {incident.description}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2.5 pt-2">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3B5BFF]/20 text-[11px] font-semibold text-[#758EFF]">
          {getInitials(person?.name || "Unassigned")}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-[#F5F5F7]">
            {incident.assignedTo ? incident.assignedTo.name : "Unassigned"}
          </p>
          <p className="truncate text-[11px] text-[#A3A3AD]">
            {incident.assignedTo?.email ||
              `Reported by ${incident.reportedBy?.name || "Unknown"}`}
          </p>
        </div>
      </div>
    </div>
  );
};

export default IncidentCard;
