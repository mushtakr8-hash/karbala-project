import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Splash from "./pages/Splash";
import Login from "./pages/Login";
import AgentDashboard from "./pages/agent/AgentDashboard";
import ReportCase from "./pages/agent/ReportCase";
import Search from "./pages/agent/Search";
import MyCases from "./pages/agent/MyCases";
import AllCasesLog from "./pages/agent/AllCasesLog";
import Location from "./pages/agent/Location";
import CaseDetail from "./pages/agent/CaseDetail";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AgentsManagement from "./pages/admin/AgentsManagement";
import AgentDetail from "./pages/admin/AgentDetail";
import CasesManagement from "./pages/admin/CasesManagement";
import AdminCaseDetail from "./pages/admin/AdminCaseDetail";
import AddCase from "./pages/admin/AddCase";
import LiveMap from "./pages/admin/LiveMap";
import Settings from "./pages/admin/Settings";
import RouteRecorder from "./pages/admin/RouteRecorder";
// 💬 استيراد صفحات الدردشة
import AgentChat from "./pages/agent/AgentChat";
import AdminChat from "./pages/admin/AdminChat";
import { useAuth } from "./hooks/useAuth";
import { useTheme } from "./hooks/useTheme";
import { initSync } from "./offline/sync";

function App() {
  const { user, role, restoreSession } = useAuth();
  const { initTheme } = useTheme();

  useEffect(() => {
    initTheme();
    initSync().catch(console.error);
    restoreSession().catch(console.error);
  }, [restoreSession, initTheme]);

  return (
    <BrowserRouter>
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            fontFamily: "IBM Plex Sans Arabic, Cairo, sans-serif",
            direction: "rtl",
            background: "var(--bg-card)",
            color: "var(--text-primary)",
            border: "1px solid var(--border)",
          },
        }}
      />

      <Routes>
        <Route path="/splash" element={<Splash />} />

        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={role === "admin" ? "/admin" : "/agent"} replace />
            ) : (
              <Login />
            )
          }
        />

        <Route path="/" element={<Navigate to="/splash" replace />} />

        {/* بوابة العنصر الميداني */}
        <Route
          path="/agent"
          element={
            user && role === "agent" ? (
              <AgentDashboard />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/report"
          element={
            user && role === "agent" ? (
              <ReportCase />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/search"
          element={
            user && role === "agent" ? (
              <Search />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/my-cases"
          element={
            user && role === "agent" ? (
              <MyCases />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/all-cases"
          element={
            user && role === "agent" ? (
              <AllCasesLog />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/location"
          element={
            user && role === "agent" ? (
              <Location />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/agent/case/:id"
          element={
            user && role === "agent" ? (
              <CaseDetail />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* 💬 دردشة العنصر */}
        <Route
          path="/agent/chat"
          element={
            user && role === "agent" ? (
              <AgentChat />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* لوحة الإدارة */}
        <Route
          path="/admin"
          element={
            user && role === "admin" ? (
              <AdminDashboard />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/agents"
          element={
            user && role === "admin" ? (
              <AgentsManagement />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/agents/:code"
          element={
            user && role === "admin" ? (
              <AgentDetail />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/cases"
          element={
            user && role === "admin" ? (
              <CasesManagement />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/cases/add"
          element={
            user && role === "admin" ? (
              <AddCase />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/cases/:id"
          element={
            user && role === "admin" ? (
              <AdminCaseDetail />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/map"
          element={
            user && role === "admin" ? (
              <LiveMap />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/route-recorder"
          element={
            user && role === "admin" ? (
              <RouteRecorder />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/admin/settings"
          element={
            user && role === "admin" ? (
              <Settings />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        {/* 💬 دردشة الأدمن */}
        <Route
          path="/admin/chat"
          element={
            user && role === "admin" ? (
              <AdminChat />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to="/splash" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;