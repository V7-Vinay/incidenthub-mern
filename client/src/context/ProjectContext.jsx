import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import { useAuth } from "./AuthContext.jsx";
import { getProjectsRequest } from "../api/project.api.js";
import { extractErrorMessage } from "../api/axios.js";

const STORAGE_KEY = "incidenthub_selected_project";
const ProjectContext = createContext(null);

export const ProjectProvider = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => sessionStorage.getItem(STORAGE_KEY) || ""
  );
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);
  const [projectsError, setProjectsError] = useState("");

  const selectProject = useCallback((projectId) => {
    setSelectedProjectId(projectId || "");
    if (projectId) {
      sessionStorage.setItem(STORAGE_KEY, projectId);
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const refreshProjects = useCallback(async () => {
    if (!isAuthenticated) {
      setProjects([]);
      return [];
    }

    setIsLoadingProjects(true);
    setProjectsError("");
    try {
      const res = await getProjectsRequest();
      const list = res.data?.projects || [];
      setProjects(list);

      const activeList = list.filter((p) => !p.isArchived);
      const currentValid = list.some((p) => p._id === selectedProjectId);
      if (!currentValid) {
        const fallback = activeList[0]?._id || list[0]?._id || "";
        selectProject(fallback);
      }
      return list;
    } catch (err) {
      setProjectsError(extractErrorMessage(err, "Failed to load projects."));
      return [];
    } finally {
      setIsLoadingProjects(false);
    }
  }, [isAuthenticated, selectedProjectId, selectProject]);

  useEffect(() => {
    if (isInitializing) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      if (!isAuthenticated) {
        setProjects([]);
        selectProject("");
      } else {
        refreshProjects();
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, isInitializing, refreshProjects, selectProject]);

  const selectedProject = useMemo(
    () => projects.find((p) => p._id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const value = useMemo(
    () => ({
      projects,
      selectedProject,
      selectedProjectId,
      selectProject,
      refreshProjects,
      isLoadingProjects,
      projectsError
    }),
    [
      projects,
      selectedProject,
      selectedProjectId,
      selectProject,
      refreshProjects,
      isLoadingProjects,
      projectsError
    ]
  );

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useProjects = () => {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error("useProjects must be used within a ProjectProvider");
  }
  return ctx;
};
