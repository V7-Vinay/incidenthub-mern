import {
  Activity as ActivityIcon,
  CheckCircle2,
  GitCommit,
  MessageSquare,
  PlusCircle,
  ShieldAlert,
  UserCheck
} from "lucide-react";
import { formatDateTime } from "../../utils/formatters.js";

const ACTION_META = {
  INCIDENT_CREATED: {
    icon: PlusCircle,
    color: "text-[#3B5BFF] bg-[#3B5BFF]/15"
  },
  INCIDENT_UPDATED: {
    icon: GitCommit,
    color: "text-[#A3A3AD] bg-[#292933]"
  },
  STATUS_CHANGED: {
    icon: ActivityIcon,
    color: "text-[#F59E0B] bg-[#F59E0B]/15"
  },
  SEVERITY_CHANGED: {
    icon: ShieldAlert,
    color: "text-[#F43F8E] bg-[#F43F8E]/15"
  },
  ENGINEER_ASSIGNED: {
    icon: UserCheck,
    color: "text-[#3B5BFF] bg-[#3B5BFF]/15"
  },
  COMMENT_ADDED: {
    icon: MessageSquare,
    color: "text-[#A3A3AD] bg-[#292933]"
  },
  INCIDENT_RESOLVED: {
    icon: CheckCircle2,
    color: "text-[#22C55E] bg-[#22C55E]/15"
  },
  INCIDENT_CLOSED: {
    icon: CheckCircle2,
    color: "text-[#A3A3AD] bg-[#292933]"
  }
};

const ActivityTimeline = ({ activities }) => {
  if (!activities || activities.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-[#A3A3AD]">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {activities.map((item) => {
        const meta = ACTION_META[item.action] || ACTION_META.INCIDENT_UPDATED;
        const Icon = meta.icon;

        return (
          <div key={item._id} className="flex items-start gap-3">
            <div
              className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${meta.color}`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 rounded-xl border border-white/[0.05] bg-[#292933]/60 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F5F5F7]">
                  {item.description}
                </span>
                <span className="text-[11px] text-[#A3A3AD]">
                  {formatDateTime(item.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#A3A3AD]">
                By{" "}
                <span className="text-[#F5F5F7]">
                  {item.performedBy?.name || "System"}
                </span>{" "}
                ({item.performedBy?.role || "system"})
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ActivityTimeline;
