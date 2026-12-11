import React from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  User,
  Shield,
  ShieldAlert,
  FolderKanban,
  Building2,
  Users,
  UsersRound,
  Network,
  ShieldCheck,
  RotateCcw,
  Calendar,
  Phone,
  Mail,
  CheckCircle2,
  Lock,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { OFFICE_MODULE_DEFINITIONS } from "../../components/office/OfficeSidebar";

export default function OfficeDashboard() {
  const { syncPermissions, currentUser: contextUser } = useOutletContext() || {};

  let currentUser = contextUser;
  if (!currentUser || !currentUser.loginId) {
    try {
      currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      currentUser = {};
    }
  }
  const userPermissions = Array.isArray(currentUser?.permissions)
    ? currentUser.permissions
    : [];

  // Filter authorized submodules
  const authorizedModules = OFFICE_MODULE_DEFINITIONS.filter(
    (m) => !m.isSingle
  ).map((mod) => {
    const allowed = (mod.submodules || []).filter((sub) => {
      return (
        userPermissions.includes(sub.permissionKey) ||
        (sub.altPermissionKey && userPermissions.includes(sub.altPermissionKey))
      );
    });
    return {
      ...mod,
      submodules: allowed,
    };
  }).filter((mod) => mod.submodules.length > 0);

  const hasAnyPermissions = authorizedModules.length > 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans antialiased text-slate-800">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-[#5A0000] to-[#7B1113] rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-white text-xs font-bold tracking-wide">
              <span>OFFICE USER PORTAL</span>
              <span>•</span>
              <span className="font-mono">{currentUser.employeeCode || currentUser.loginId}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Welcome back, {currentUser.name || "Employee"}!
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl">
              Department:{" "}
              <strong className="text-white">
                {currentUser.userType || "Office Staff"}
              </strong>
              . Your workspace displays only the modules and tools authorized by the System Administrator.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {syncPermissions && (
              <button
                type="button"
                onClick={syncPermissions}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-all cursor-pointer backdrop-blur-xs"
                title="Refresh permission assignments from server"
              >
                <RotateCcw size={14} />
                <span>Sync Access</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/office/attendance"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#5A0000] text-xs font-bold shadow-xs hover:bg-slate-100"
            >
              My Attendance <ArrowRight size={13} />
            </Link>
            <Link
              to="/office/leaves"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-bold hover:bg-white/25"
            >
              Apply / My Leaves <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Subtle background decoration */}
        <div className="absolute right-0 bottom-0 translate-x-8 translate-y-8 w-64 h-64 rounded-full bg-white/5 pointer-events-none" />
      </div>

      {/* User Information & Access Summary Card */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Employee Code */}
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Employee Code
          </span>
          <div className="text-base font-mono font-black text-[#5A0000]">
            {currentUser.employeeCode || currentUser.loginId || "-"}
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            System Login ID
          </div>
        </div>

        {/* Card 2: User Type / Department */}
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            User Type / Department
          </span>
          <div className="text-base font-black text-slate-800 truncate">
            {currentUser.userType || "Staff"}
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            Assigned Designation
          </div>
        </div>

        {/* Card 3: Joining Date */}
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Joining Date
          </span>
          <div className="text-base font-black text-slate-800">
            {currentUser.joiningDate || "Active"}
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            Service Record
          </div>
        </div>

        {/* Card 4: Permission Count */}
        <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
            Active Permissions
          </span>
          <div className="text-base font-black text-emerald-700">
            {userPermissions.length} Granted
          </div>
          <div className="text-[11px] text-slate-500 font-medium">
            Admin Controlled Access
          </div>
        </div>
      </div>

      {/* Main Workspace Section: Authorized Modules or Empty State */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#5A0000]" />
            <span>Authorized Work Modules</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            {authorizedModules.length} Active Module(s)
          </span>
        </div>

        {/* If NO permissions are assigned */}
        {!hasAnyPermissions ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-sm space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <ShieldAlert size={32} />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-lg font-black text-slate-900">
                No modules have been assigned. Please contact Admin.
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Your employee account is active, but the System Administrator has not yet assigned any functional modules to your profile. Please request the administrator to configure your permissions in{" "}
                <strong className="text-slate-700">Admin Panel → Permission → Set Permission</strong>.
              </p>
            </div>
            <div className="pt-2">
              {syncPermissions && (
                <button
                  type="button"
                  onClick={syncPermissions}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <RotateCcw size={14} />
                  <span>Check For New Permissions</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Grid of Authorized Modules */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {authorizedModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.moduleKey}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center font-bold">
                        <Icon size={20} />
                      </div>
                      <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        {mod.submodules.length} Authorized
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        {mod.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Authorized tools and submodules for {mod.title}.
                      </p>
                    </div>

                    {/* Submodule Quick Links */}
                    <div className="pt-1 space-y-1.5 border-t border-slate-100">
                      {mod.submodules.map((sub) => {
                        const SubIcon = sub.icon;
                        return (
                          <Link
                            key={sub.path}
                            to={sub.path}
                            className="flex items-center justify-between p-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#5A0000] transition-colors group cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <SubIcon
                                size={14}
                                className="text-slate-400 group-hover:text-[#5A0000]"
                              />
                              <span>{sub.title}</span>
                            </div>
                            <ArrowRight
                              size={12}
                              className="text-slate-300 group-hover:text-[#5A0000] group-hover:translate-x-0.5 transition-transform"
                            />
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <Link
                      to={mod.submodules[0]?.path || "#"}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
                    >
                      <span>Open {mod.title}</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
