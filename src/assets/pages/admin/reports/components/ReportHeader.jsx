import React from "react";
import { Bookmark, Loader2 } from "lucide-react";

export default function ReportHeader({
  report,
  activeViewId,
  onSelectView,
  onHeaderAction,
  actionBusyId,
}) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#5A0000]/10 text-[#5A0000]">
            {report.category}
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
          {report.title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          {report.description}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {Array.isArray(report.savedViews) && report.savedViews.length > 0 && (
          <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
            <Bookmark size={13} className="text-slate-400 ml-1.5" />
            {report.savedViews.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectView(v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeViewId === v.id
                    ? "bg-[#5A0000] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}

        {(report.headerActions || []).map((act) => (
          <button
            key={act.id}
            type="button"
            disabled={actionBusyId === act.id}
            onClick={() => onHeaderAction(act)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              act.variant === "primary"
                ? "bg-[#5A0000] hover:bg-[#420000] text-white shadow-xs"
                : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200"
            }`}
          >
            {actionBusyId === act.id && (
              <Loader2 size={13} className="animate-spin" />
            )}
            <span>{act.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
