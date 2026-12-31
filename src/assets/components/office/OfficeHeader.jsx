import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import adiShaktiLogo from "../../adi-shakti-logo.png";
import SecureImage from "../SecureImage";
import {
  Menu,
  LogOut,
  User,
  ShieldAlert,
  RotateCcw,
  CheckCircle2,
  Building2,
  BadgeCheck,
} from "lucide-react";
import api from "../../../services/api";

export default function OfficeHeader({
  setSidebarOpen,
  onRefreshPermissions,
  refreshing,
}) {
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  // Retrieve current user from localStorage
  let currentUser = {};
  try {
    currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
  } catch (e) {
    currentUser = {};
  }

  const handleLogout = () => {
    setLoggingOut(true);
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    navigate("/login", { replace: true });
  };

  const assignedCount = Array.isArray(currentUser.permissions)
    ? currentUser.permissions.length
    : 0;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3 transition-all shadow-2xs">
      <div className="flex items-center justify-between gap-4">
        {/* Left: Mobile Drawer Trigger & Portal Title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Toggle Menu"
          >
            <Menu size={20} />
          </button>

          <div className="flex items-center gap-2.5">
            <img
              src={adiShaktiLogo}
              alt="Adi Shakti"
              className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 border border-slate-100 shadow-sm shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-slate-900 tracking-tight">
                  Adi Shakti
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#5A0000]/10 text-[#5A0000] border border-[#5A0000]/20">
                  Office User Portal
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden md:block">
                Employee Management & Permission-Controlled Workspace
              </p>
            </div>
          </div>
        </div>

        {/* Right: User Profile, Department Badge, Refresh & Logout */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Refresh Permissions Button */}
          {onRefreshPermissions && (
            <button
              type="button"
              onClick={onRefreshPermissions}
              disabled={refreshing}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh permissions from server"
            >
              <RotateCcw
                size={13}
                className={refreshing ? "animate-spin text-[#5A0000]" : "text-slate-500"}
              />
              <span>{refreshing ? "Updating..." : "Sync Access"}</span>
            </button>
          )}

          {/* User Profile Card */}
          <div className="flex items-center gap-2.5 pl-2 sm:pl-3 border-l border-slate-200">
            <SecureImage
              src={currentUser.identity?.photo}
              alt={currentUser.name}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full object-cover border border-slate-200 shrink-0"
              fallback={
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#5A0000]/10 text-[#5A0000] font-black text-xs sm:text-sm flex items-center justify-center shrink-0 border border-[#5A0000]/20">
                  {(currentUser.name || "U").charAt(0).toUpperCase()}
                </div>
              }
            />

            <div className="text-left hidden sm:block">
              <div className="text-xs font-black text-slate-900 leading-tight">
                {currentUser.name || "Office Employee"}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                <span className="font-mono font-bold text-[#5A0000]">
                  {currentUser.employeeCode || currentUser.loginId}
                </span>
                <span>•</span>
                <span className="font-semibold text-slate-600">
                  {currentUser.userType || "Office Staff"}
                </span>
              </div>
            </div>
          </div>

          {/* Logout Button */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200/80 transition-colors cursor-pointer disabled:opacity-50 shrink-0 ml-1"
            title="Sign out of account"
          >
            <LogOut size={13} />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
