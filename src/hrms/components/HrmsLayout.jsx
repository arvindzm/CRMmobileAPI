import React, { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import hrmsApi from "../services/hrmsApi";

export default function HrmsLayout() {
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    hrmsApi
      .getMe()
      .then((res) => {
        if (active) setMe(res.data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message || "Unable to verify HRMS access."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12">
      {/* Compact HR Admin Header */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3.5 sm:px-6 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              HR Management
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#5A0000]/10 text-[#5A0000]">
              HRMS
            </span>
          </div>
          <p className="text-xs text-slate-500">
            RBAC, Employees, Departments, Sites, Attendance, Shifts, Leaves, Holidays, Overtime &amp; Audit Logs
          </p>
        </div>

        {me && (
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold text-slate-700">
              {me.name} ({me.loginId})
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold uppercase text-[11px]">
              {me.hrmsRole}
            </span>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Full-width Module Content (Submodule navigation is in AdminSidebar -> HR Management) */}
      <div className="w-full min-w-0">
        <Outlet context={{ me }} />
      </div>
    </div>
  );
}
