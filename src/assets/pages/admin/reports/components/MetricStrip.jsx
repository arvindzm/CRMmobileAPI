import React from "react";

const formatKpiVal = (val, format) => {
  if (format === "currency") {
    return `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (format === "number") {
    return Number(val || 0).toLocaleString("en-IN");
  }
  return String(val ?? "—");
};

export default function MetricStrip({ kpis }) {
  if (!Array.isArray(kpis) || kpis.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map((kpi) => (
        <div
          key={kpi.label}
          className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-2xs"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
            {kpi.label}
          </span>
          <span className="text-lg sm:text-xl font-black text-slate-900 mt-1 block truncate tabular-nums">
            {formatKpiVal(kpi.value, kpi.format)}
          </span>
        </div>
      ))}
    </div>
  );
}
