import { ChevronDown, FolderKanban } from "lucide-react";
import { useProjects } from "../../context/ProjectContext.jsx";

const ProjectSelector = ({ className = "" }) => {
  const { projects, selectedProjectId, selectProject } = useProjects();

  if (projects.length === 0) return null;

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <FolderKanban className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#3B5BFF]" />
      <select
        aria-label="Select active project"
        value={selectedProjectId}
        onChange={(e) => selectProject(e.target.value)}
        className="max-w-[220px] appearance-none truncate rounded-xl border border-white/[0.08] bg-[#202027] py-1.5 pr-8 pl-8 text-xs font-medium text-[#F5F5F7] transition hover:border-white/[0.16] focus:border-[#3B5BFF] focus:outline-none sm:max-w-xs"
      >
        {projects.map((p) => (
          <option key={p._id} value={p._id} className="bg-[#202027]">
            {p.name}
            {p.isArchived ? " (Archived)" : ""}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A3A3AD]" />
    </div>
  );
};

export default ProjectSelector;
