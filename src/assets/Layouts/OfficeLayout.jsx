import React, { useCallback, useEffect, useRef, useState } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import OfficeSidebar from "../components/office/OfficeSidebar";
import OfficeHeader from "../components/office/OfficeHeader";
import api from "../../services/api";

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("currentUser") || "{}");
  } catch {
    return {};
  }
};

export default function OfficeLayout() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [permissionVersion, setPermissionVersion] = useState(0);
  const [liveUser, setLiveUser] = useState(readStoredUser);
  const lastUserJsonRef = useRef(JSON.stringify(readStoredUser()));
  const syncingRef = useRef(false);

  // Sync latest permissions from server on mount or when manually requested
  const syncPermissions = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    try {
      setRefreshing(true);
      const res = await api.get("/auth/me");
      if (res.data?.success && res.data.user) {
        const nextJson = JSON.stringify(res.data.user);
        if (nextJson !== lastUserJsonRef.current) {
          lastUserJsonRef.current = nextJson;
          localStorage.setItem("currentUser", nextJson);
          setLiveUser(res.data.user);
          setPermissionVersion((v) => v + 1);
        }
      }
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        navigate("/login", { replace: true });
        return;
      }
      console.error("Failed to sync permissions:", err);
    } finally {
      syncingRef.current = false;
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    syncPermissions();
  }, [syncPermissions]);

  return (
    <div className="min-h-screen bg-[#f4f7fe] flex text-slate-900 font-sans antialiased">
      {/* Dynamic Sidebar based on permissions (kept mounted across refreshes) */}
      <OfficeSidebar
        permissionVersion={permissionVersion}
        currentUser={liveUser}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen lg:pl-64">
        {/* Top Header */}
        <OfficeHeader
          setSidebarOpen={setSidebarOpen}
          onRefreshPermissions={syncPermissions}
          refreshing={refreshing}
        />

        {/* Page Outlet */}
        <main className="flex-1 p-5 sm:p-7 lg:p-8 overflow-y-auto">
          <Outlet context={{ syncPermissions, permissionVersion, currentUser: liveUser }} />
        </main>
      </div>
    </div>
  );
}
