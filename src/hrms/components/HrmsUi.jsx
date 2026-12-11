import React from "react";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";

const STATUS_STYLES = {
  Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Present: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Inactive: "bg-slate-100 text-slate-600 border-slate-200",
  None: "bg-slate-100 text-slate-500 border-slate-200",
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Late: "bg-amber-50 text-amber-800 border-amber-200",
  "On Leave": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Half-Day": "bg-sky-50 text-sky-700 border-sky-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  Cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  Absent: "bg-rose-50 text-rose-700 border-rose-200",
  Terminated: "bg-rose-50 text-rose-700 border-rose-200",
};

export function StatusBadge({ status }) {
  const label = status || "—";
  const cls =
    STATUS_STYLES[label] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cls}`}
    >
      {label}
    </span>
  );
}

export function KpiCard({ label, value, subtext, icon: Icon, tone = "bg-slate-100 text-slate-700" }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate">
          {label}
        </p>
        <p className="text-2xl font-black text-slate-900 mt-0.5">{value}</p>
        {subtext && (
          <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate">
            {subtext}
          </p>
        )}
      </div>
      {Icon && (
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
          <Icon size={18} />
        </div>
      )}
    </div>
  );
}

export function FeedbackBanner({ feedback, onClose }) {
  if (!feedback) return null;
  const isOk = feedback.type === "success";
  return (
    <div
      className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
        isOk
          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
          : "bg-rose-50 text-rose-800 border-rose-200"
      }`}
    >
      <div className="flex items-center gap-2">
        {isOk ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
        <span>{feedback.text}</span>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} className="opacity-70 hover:opacity-100 cursor-pointer">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function LoadingState({ text = "Loading..." }) {
  return (
    <div className="py-10 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
      <Loader2 size={16} className="animate-spin text-[#5A0000]" />
      <span>{text}</span>
    </div>
  );
}

export function EmptyState({ text = "No records found." }) {
  return (
    <div className="py-10 text-center text-xs font-semibold text-slate-400">
      {text}
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = "Confirm", danger = false, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-2xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-xl border border-slate-200">
        <div className="space-y-1">
          <h3 className="text-sm font-black text-slate-900">{title}</h3>
          <p className="text-xs text-slate-600 leading-relaxed">{message}</p>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${
              danger ? "bg-rose-600 hover:bg-rose-700" : "bg-[#5A0000] hover:bg-[#450000]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
