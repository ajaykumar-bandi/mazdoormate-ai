import React, { lazy, Suspense } from "react";
import "./redesign.css";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { isSupabaseConfigured } from "./auth/supabase";
import { hasWorkspaceAccess } from "./auth/workspaceAccess";
import { AppLayout } from "./layouts/AppLayout";
import { AuthPage } from "./pages/AuthPage";
const GuardianPage = lazy(() => import("./pages/GuardianPage").then(module => ({ default: module.GuardianPage })));
import { HomePage } from "./pages/HomePage";
const PassportPage = lazy(() => import("./pages/PassportPage").then(module => ({ default: module.PassportPage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then(module => ({ default: module.ProfilePage })));
import { WelcomePage } from "./pages/WelcomePage";
const WorkHistoryPage = lazy(() => import("./pages/WorkHistoryPage").then(module => ({ default: module.WorkHistoryPage })));
import "./styles.css";
import "./premium.css";
import "./redesign.css";
import "./theme.css";
import "./mm-refresh.css";

function AppRoutes() {
  const { state, session } = useAuth();
  if (state === "loading") {
    return <main className="app-loading" role="status">Loading your workspace…</main>;
  }
  const hasWorkspace = hasWorkspaceAccess(state, Boolean(session), isSupabaseConfigured);
  return (
    <Routes>
      <Route path="/welcome" element={state === "account" ? <Navigate to="/" replace /> : <WelcomePage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={hasWorkspace ? <AppLayout key={session?.user.id} /> : <Navigate to="/welcome" replace />}>
        <Route index element={<HomePage />} />
        <Route path="work" element={<WorkHistoryPage />} />
        <Route path="guardian" element={<GuardianPage />} />
        <Route path="passport" element={<PassportPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to={hasWorkspace ? "/" : "/welcome"} replace />} />
    </Routes>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<main className="app-loading" role="status">Loading…</main>}><AppRoutes /></Suspense>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);
