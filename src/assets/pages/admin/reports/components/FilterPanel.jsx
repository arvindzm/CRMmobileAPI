import React from "react";
import { Filter, Play, RotateCcw } from "lucide-react";

export default function FilterPanel({
  filters,
  values,
  meta,
  loading,
  onChange,
  onRun,
  onReset,
}) {
  if (!Array.isArray(filters) || filters.length === 0) return null;

  const renderControl = (f) => {
    const val = values[f.key] ?? "";

    if (f.type === "date") {
      return (
        <input
          type="date"
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        />
      );
    }

    if (f.type === "select") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          {(f.options || []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "siteSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="">All Sites</option>
          {(meta?.sites || []).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "sectorSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="">All Sectors</option>
          {(meta?.sectors || []).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "blockSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="">All Blocks</option>
          {(meta?.blocks || []).map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "bankSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="All">All Banks</option>
          {(meta?.banks || []).map((b) => (
            <option key={b.id} value={b.bankName}>
              {b.label}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "paymentModeSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="All">All Modes</option>
          {(meta?.paymentModes || []).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "associateSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="">All Associates</option>
          {(meta?.associates || []).map((a) => (
            <option key={a.code} value={a.code}>
              {a.name} ({a.code})
            </option>
          ))}
        </select>
      );
    }

    if (f.type === "customerSelect") {
      return (
        <select
          value={val}
          onChange={(e) => onChange(f.key, e.target.value)}
          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
        >
          <option value="">All Customers</option>
          {(meta?.customers || []).map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        type="text"
        value={val}
        onChange={(e) => onChange(f.key, e.target.value)}
        placeholder={f.placeholder || ""}
        className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
      />
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="bg-[#5A0000] text-white px-5 py-2.5 flex items-center gap-2 font-bold text-xs sm:text-sm">
        <Filter size={15} />
        <span>Report Filters</span>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRun();
        }}
        className="p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {filters.map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                {f.label}
              </label>
              {renderControl(f)}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1 border-t border-slate-100">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#420000] text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-60"
          >
            <Play size={13} />
            <span>{loading ? "Running..." : "Run Report"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
