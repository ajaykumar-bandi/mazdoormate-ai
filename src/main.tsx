import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthProvider";
import { AppLayout } from "./layouts/AppLayout";
import { AuthPage } from "./pages/AuthPage";
import { GuardianPage } from "./pages/GuardianPage";
import { HomePage } from "./pages/HomePage";
import { PassportPage } from "./pages/PassportPage";
import { ProfilePage } from "./pages/ProfilePage";
import { WelcomePage } from "./pages/WelcomePage";
import { WorkHistoryPage } from "./pages/WorkHistoryPage";
import "./styles.css";
import "./premium.css";

function AppRoutes() {
  const { state, session } = useAuth();
  if (state === "loading") {
    return <main className="app-loading" role="status">Loading your workspace…</main>;
  }
  const hasWorkspace = state === "account" && Boolean(session);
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
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);
