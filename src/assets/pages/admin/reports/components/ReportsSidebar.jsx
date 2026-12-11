import React from "react";
import { NavLink } from "react-router-dom";
import { BarChart3, LayoutGrid } from "lucide-react";
import { REPORT_DEFINITIONS } from "../reportDefinitions";

export default function ReportsSidebar() {
  return (
    <aside className="w-full lg:w-64 shrink-0 bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs h-fit">
      <NavLink
        to="/admin/reports"
        end
        className={({ isActive }) =>
          `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-extrabold transition-colors mb-2 ${
            isActive
              ? "bg-[#5A0000] text-white"
              : "text-slate-700 hover:bg-slate-100"
          }`
        }
      >
        <LayoutGrid size={14} />
        <span>Reports Overview</span>
      </NavLink>

      <div className="space-y-1">
        {REPORT_DEFINITIONS.map((r) => (
          <NavLink
            key={r.id}
            to={r.route}
            className={({ isActive }) =>
              `flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-[#5A0000] text-white font-bold"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <BarChart3 size={13} className="shrink-0" />
            <span className="truncate">{r.title}</span>
          </NavLink>
        ))}
      </div>
    </aside>
  );
}
