import React from "react";
import {
  SlidersHorizontal,
  SearchX,
  AlertTriangle,
  ShieldOff,
  RotateCcw,
  Play,
} from "lucide-react";

export default function ReportState({
  state,
  reportTitle,
  errorMessage,
  permissionKey,
  onRunReport,
  onClearFilters,
  onRetry,
  columnCount = 6,
}) {
  if (state === "no-access") {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldOff size={24} />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">
          Access Restricted
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          You do not have permission to view <strong>{reportTitle}</strong>.
          {permissionKey ? ` Required permission: ${permissionKey}.` : ""}{" "}
          Please contact your System Administrator.
        </p>
      </div>
    );
  }

  if (state === "loading") {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="h-4 w-44 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
        </div>
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 6 }).map((_, rIdx) => (
            <div
              key={rIdx}
              className="px-4 py-3.5 grid gap-3"
              style={{
                gridTemplateColumns: `repeat(${Math.min(columnCount, 6)}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: Math.min(columnCount, 6) }).map((__, cIdx) => (
                <div
                  key={cIdx}
                  className="h-3.5 bg-slate-100 rounded animate-pulse"
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-10 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertTriangle size={24} />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">
          Unable to Load Report
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          {errorMessage || "An unexpected error occurred while fetching data from the server."}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#420000] text-white text-xs font-bold cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Retry</span>
          </button>
        </div>
      </div>
    );
  }

  if (state === "empty") {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <SearchX size={24} />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">
          No Matching Records Found
        </h3>
        <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
          No records matched your current filter criteria for{" "}
          <strong>{reportTitle}</strong>. Try clearing or adjusting your filters.
        </p>
        <div className="pt-1 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <RotateCcw size={14} />
            <span>Clear filters</span>
          </button>
        </div>
      </div>
    );
  }

  // initial state
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
      <div className="w-12 h-12 rounded-2xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center mx-auto">
        <SlidersHorizontal size={22} />
      </div>
      <h3 className="text-base font-extrabold text-slate-900">
        Select Filters &amp; Run {reportTitle}
      </h3>
      <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
        Choose your date range or optional filters above before running the report, or run immediately to load all available records from MongoDB.
      </p>
      <div className="pt-1">
        <button
          type="button"
          onClick={onRunReport}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#420000] text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer"
        >
          <Play size={14} />
          <span>Run Report</span>
        </button>
      </div>
    </div>
  );
}
