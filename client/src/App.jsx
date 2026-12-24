import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ProjectProvider } from "./context/ProjectContext.jsx";
import ProtectedRoute from "./components/common/ProtectedRoute.jsx";
import LoadingSpinner from "./components/common/LoadingSpinner.jsx";
import Layout from "./components/layout/Layout.jsx";

const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));
const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage.jsx"));
const ProjectDetailsPage = lazy(() => import("./pages/ProjectDetailsPage.jsx"));
const AcceptInvitationPage = lazy(() => import("./pages/AcceptInvitationPage.jsx"));
const IncidentsPage = lazy(() => import("./pages/IncidentsPage.jsx"));
const CreateIncidentPage = lazy(() => import("./pages/CreateIncidentPage.jsx"));
const IncidentDetailsPage = lazy(() => import("./pages/IncidentDetailsPage.jsx"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage.jsx"));
const ActivityPage = lazy(() => import("./pages/ActivityPage.jsx"));
const TeamPage = lazy(() => import("./pages/TeamPage.jsx"));

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <ProjectProvider>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#111114]">
              <LoadingSpinner label="Loading IncidentHub..." size="lg" />
            </div>
          }
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/invitations/:token" element={<AcceptInvitationPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectDetailsPage />} />
                <Route path="/incidents" element={<IncidentsPage />} />
                <Route path="/incidents/new" element={<CreateIncidentPage />} />
                <Route path="/incidents/:id" element={<IncidentDetailsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/activity" element={<ActivityPage />} />
                <Route path="/team" element={<TeamPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ProjectProvider>
    </AuthProvider>
  </BrowserRouter>
);

export default App;
