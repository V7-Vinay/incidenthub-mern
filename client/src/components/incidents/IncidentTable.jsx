import { useNavigate } from "react-router-dom";
import StatusBadge from "../common/StatusBadge.jsx";
import SeverityBadge from "../common/SeverityBadge.jsx";
import { formatDateTime, formatShortId } from "../../utils/formatters.js";

const IncidentTable = ({ incidents }) => {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto rounded-2xl border border-white/[0.06] bg-[#202027]">
      <table className="w-full min-w-[780px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-[11px] font-semibold uppercase tracking-wider text-[#A3A3AD]">
            <th className="px-5 py-3.5">ID</th>
            <th className="px-5 py-3.5">Incident</th>
            <th className="px-5 py-3.5">Severity</th>
            <th className="px-5 py-3.5">Status</th>
            <th className="px-5 py-3.5">Service</th>
            <th className="px-5 py-3.5">Assignee</th>
            <th className="px-5 py-3.5">Created</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {incidents.map((inc) => (
            <tr
              key={inc._id}
              onClick={() => navigate(`/incidents/${inc._id}`)}
              className="cursor-pointer transition hover:bg-[#292933]/70"
            >
              <td className="px-5 py-3.5 font-mono text-xs text-[#A3A3AD]">
                {formatShortId(inc._id)}
              </td>
              <td className="px-5 py-3.5">
                <div className="max-w-xs truncate font-medium text-[#F5F5F7]">
                  {inc.title}
                </div>
                <div className="text-xs capitalize text-[#A3A3AD]">
                  {inc.category}
                </div>
              </td>
              <td className="px-5 py-3.5">
                <SeverityBadge severity={inc.severity} />
              </td>
              <td className="px-5 py-3.5">
                <StatusBadge status={inc.status} />
              </td>
              <td className="px-5 py-3.5 text-xs text-[#F5F5F7]/90">
                {inc.affectedService}
              </td>
              <td className="px-5 py-3.5 text-xs text-[#A3A3AD]">
                {inc.assignedTo ? inc.assignedTo.name : "Unassigned"}
              </td>
              <td className="px-5 py-3.5 text-xs text-[#A3A3AD]">
                {formatDateTime(inc.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default IncidentTable;
