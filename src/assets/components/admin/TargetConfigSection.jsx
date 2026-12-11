import React, { useEffect, useState } from "react";
import { Target, Calendar, Percent, CheckCircle2, History } from "lucide-react";
import api from "../../../services/api";

export default function TargetConfigSection({
  associateCode = "",
  associateType = "Direct",
  currentDesignation = "",
  value,
  onChange,
  mode = "create", // "create" | "edit"
}) {
  const [designations, setDesignations] = useState([]);
  const [history, setHistory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    api
      .get("/club-performance/designations")
      .then((res) => {
        if (res.data?.success && Array.isArray(res.data.designations)) {
          setDesignations(res.data.designations);
        }
      })
      .catch(() => {});
  }, []);

  const loadHistory = async () => {
    if (!associateCode) return;
    try {
      const res = await api.get(`/club-performance/targets/${associateCode}`);
      if (res.data?.success) setHistory(res.data.targets || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (mode === "edit" && associateCode) {
      loadHistory();
    }
  }, [mode, associateCode]);

  const filteredDesignations = designations.filter(
    (d) =>
      associateType === "Direct"
        ? d.category === "Direct" || d.category === "Both"
        : d.category === "Level" || d.category === "Both"
  );

  const selectedDesigObj = filteredDesignations.find(
    (d) => d.name === (value?.designation || currentDesignation)
  );

  const handleField = (field, val) => {
    if (onChange) {
      onChange({ ...value, [field]: val });
    }
  };

  const handleSaveTargetNow = async () => {
    if (!associateCode) return;
    if (!value?.targetAmount || Number(value.targetAmount) <= 0) {
      setMsg({ type: "error", text: "Enter a valid Target Amount (> 0)." });
      return;
    }
    try {
      setSaving(true);
      setMsg(null);
      const res = await api.post("/club-performance/targets", {
        associateCode,
        associateType,
        targetPeriod: value.targetPeriod || "Monthly",
        designation: value.designation || currentDesignation,
        targetAmount: Number(value.targetAmount),
        effectiveDate:
          value.effectiveDate || new Date().toISOString().slice(0, 10),
        status: value.status || "Active",
      });
      if (res.data?.success) {
        setMsg({ type: "success", text: "Target configuration saved." });
        await loadHistory();
      }
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Failed to save target.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTargetStatus = async (t) => {
    try {
      const nextStatus = t.status === "Active" ? "Inactive" : "Active";
      await api.patch(`/club-performance/targets/${t._id}`, {
        status: nextStatus,
      });
      await loadHistory();
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
          <Target size={16} className="text-[#5A0000]" />
          <span>Performance Target Configuration (Optional)</span>
        </div>
        {selectedDesigObj && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
            <Percent size={11} />
            IMR / Comm: {selectedDesigObj.commissionPercentage}%
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Target Period
          </label>
          <select
            value={value?.targetPeriod || "Monthly"}
            onChange={(e) => handleField("targetPeriod", e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="Monthly">Monthly (Calendar)</option>
            <option value="SixMonth">Six Months (Jan-Jun / Jul-Dec)</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Designation / IMR
          </label>
          <select
            value={value?.designation || currentDesignation || ""}
            onChange={(e) => handleField("designation", e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Use Associate Designation</option>
            {filteredDesignations.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name} ({d.commissionPercentage}%)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Target Amount (Rs.)
          </label>
          <input
            type="number"
            min="0"
            value={value?.targetAmount ?? ""}
            onChange={(e) => handleField("targetAmount", e.target.value)}
            placeholder="e.g. 500000"
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Effective Date
          </label>
          <div className="relative">
            <input
              type="date"
              value={
                value?.effectiveDate || new Date().toISOString().slice(0, 10)
              }
              onChange={(e) => handleField("effectiveDate", e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
            Target Status
          </label>
          <select
            value={value?.status || "Active"}
            onChange={(e) => handleField("status", e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {mode === "edit" && associateCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-xs">
            {msg && (
              <span
                className={
                  msg.type === "success"
                    ? "text-emerald-700 font-semibold"
                    : "text-rose-600 font-semibold"
                }
              >
                {msg.text}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleSaveTargetNow}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5A0000] hover:bg-[#420000] text-white text-xs font-bold disabled:opacity-50"
          >
            <CheckCircle2 size={13} />
            <span>{saving ? "Saving..." : "Add / Save Target"}</span>
          </button>
        </div>
      )}

      {mode === "edit" && history.length > 0 && (
        <div className="pt-2 border-t border-slate-200 space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-500">
            <History size={12} />
            <span>Historical & Configured Targets ({history.length})</span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {history.map((h) => (
              <div
                key={h._id}
                className="flex flex-wrap items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded border border-slate-200 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-800">
                    {h.targetPeriod === "SixMonth" ? "Six-Month" : "Monthly"}
                  </span>
                  <span>Rs. {Number(h.targetAmount || 0).toLocaleString("en-IN")}</span>
                  <span className="text-slate-500">
                    ({h.designation} • {h.commissionPercentage}%)
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Calendar size={10} />
                    Eff: {new Date(h.effectiveDate).toLocaleDateString("en-IN")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleTargetStatus(h)}
                  className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                    h.status === "Active"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {h.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
