import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Loader2,
  PlaneTakeoff,
  RefreshCw,
  Upload,
  XCircle,
} from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { EmptyState, FeedbackBanner, LoadingState, StatusBadge } from "../components/HrmsUi";

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const getCurrentFyStart = () => {
  const now = new Date();
  return now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
};

const formatFyLabel = (fyStart) =>
  `${fyStart}-${String((Number(fyStart) + 1) % 100).padStart(2, "0")}`;

export default function EmployeeLeaves() {
  const [year, setYear] = useState(getCurrentFyStart);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [cancellingId, setCancellingId] = useState("");
  const [feedback, setFeedback] = useState(null);

  const [form, setForm] = useState({
    leaveTypeId: "",
    fromDate: "",
    toDate: "",
    isHalfDay: false,
    reason: "",
    documentFileId: "",
  });

  const loadLeaves = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.getMyLeaves({ year });
      setData(res.data || null);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load your leave records.",
      });
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleUploadDoc = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      setUploadingDoc(true);
      const res = await hrmsApi.uploadMyLeaveDocument(fd);
      setForm((p) => ({ ...p, documentFileId: res.data?.id || "" }));
      setFeedback({ type: "success", text: "Supporting document uploaded." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Document upload failed.",
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      setFeedback(null);
      const payload = {
        leaveTypeId: form.leaveTypeId,
        fromDate: form.fromDate,
        toDate: form.isHalfDay ? form.fromDate : form.toDate,
        isHalfDay: Boolean(form.isHalfDay),
        reason: form.reason,
        documentFileId: form.documentFileId || undefined,
      };
      const res = await hrmsApi.applyMyLeave(payload);
      setFeedback({
        type: "success",
        text: res.message || "Leave request submitted and pending HR approval.",
      });
      setForm({
        leaveTypeId: "",
        fromDate: "",
        toDate: "",
        isHalfDay: false,
        reason: "",
        documentFileId: "",
      });
      await loadLeaves();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to submit leave request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (app) => {
    if (cancellingId) return;
    let reason = "";
    if (app.status === "Approved") {
      reason = window.prompt("Enter cancellation reason for HR approval:") || "";
      if (!reason.trim()) return;
    }
    try {
      setCancellingId(app._id);
      const res = await hrmsApi.cancelMyLeave(app._id, reason ? { reason } : {});
      setFeedback({ type: "success", text: res.message || "Leave updated." });
      await loadLeaves();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Cancellation failed.",
      });
    } finally {
      setCancellingId("");
    }
  };

  const handleMarkNotificationsRead = async () => {
    try {
      await hrmsApi.markMyLeaveNotificationsRead();
      await loadLeaves();
    } catch {
      // Ignore
    }
  };

  const leaveTypes = data?.leaveTypes || [];
  const balances = data?.balances || [];
  const applications = data?.applications || [];
  const notifications = data?.notifications || [];
  const unreadNotifications = notifications.filter((n) => !n.isRead);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Leaves</h1>
          <p className="text-xs text-slate-500">
            View your leave balances, apply for leave, and track HR approval status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
          />
          <button
            type="button"
            onClick={loadLeaves}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {/* Unread Employee Leave Notifications */}
      {unreadNotifications.length > 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-black text-sky-900">
              <Bell size={15} className="text-sky-600" />
              Leave Notifications ({unreadNotifications.length} unread)
            </div>
            <button
              type="button"
              onClick={handleMarkNotificationsRead}
              className="text-[11px] font-bold text-sky-700 hover:underline cursor-pointer"
            >
              Mark all as read
            </button>
          </div>
          <div className="space-y-1.5">
            {unreadNotifications.map((n) => (
              <div
                key={n._id}
                className="rounded-xl border border-sky-200 bg-white px-3 py-2 text-xs flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-slate-900">{n.title}</div>
                  <div className="text-slate-600">{n.message}</div>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{formatDate(n.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-slate-200">
          <LoadingState text="Loading your leave balances and applications..." />
        </div>
      ) : (
        <>
          {/* Leave Balances */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <PlaneTakeoff size={16} className="text-[#5A0000]" /> Leave Balances (FY {data?.fyLabel || formatFyLabel(year)})
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                01 Apr {year} – 31 Mar {Number(year) + 1} · Paid: 1/mo (12/FY) · Unpaid: 2/mo (24/FY)
              </span>
            </div>
            {leaveTypes.length === 0 || balances.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-xs font-semibold text-slate-600">
                No leave types or balances have been configured. Please contact HR.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {balances.map((b) => {
                  const totalCredited = Number(b.openingBalance || 0) + Number(b.credited || 0);
                  const monthlyRate =
                    b.leaveTypeId?.monthlyCredit ?? (b.leaveTypeId?.isPaid !== false ? 1 : 2);
                  const annualCap =
                    b.leaveTypeId?.defaultAnnualQuota ?? (b.leaveTypeId?.isPaid !== false ? 12 : 24);
                  const monthsCredited = Array.isArray(b.creditedMonths) ? b.creditedMonths.length : 0;
                  return (
                    <div
                      key={b._id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-900 text-xs">
                          {b.leaveTypeId?.name || "Leave"}{" "}
                          <span className="font-mono text-slate-400">({b.leaveTypeId?.code})</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            b.leaveTypeId?.isPaid !== false
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {b.leaveTypeId?.isPaid !== false ? "Paid" : "Unpaid"} · {monthlyRate}/mo
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-white rounded-lg p-2 border border-slate-200/70">
                        <div>
                          <div className="text-slate-400">FY Credited</div>
                          <div className="font-bold text-slate-800">{totalCredited} / {annualCap}</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Used</div>
                          <div className="font-bold text-amber-700">{b.used ?? 0}</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Remaining</div>
                          <div className="font-black text-emerald-700">{b.remaining ?? 0}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>Months Credited: {monthsCredited}/12</span>
                        <span>Resets 01 Apr</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Apply for Leave & My Leave Requests */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Apply Form */}
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs h-fit"
            >
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <CalendarDays size={16} className="text-[#5A0000]" /> Apply for Leave
              </h2>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Leave Type</label>
                <select
                  required
                  disabled={leaveTypes.length === 0 || submitting}
                  value={form.leaveTypeId}
                  onChange={(e) => setForm({ ...form, leaveTypeId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white disabled:bg-slate-100"
                >
                  <option value="">Select Leave Type</option>
                  {leaveTypes.map((lt) => (
                    <option key={lt._id} value={lt._id}>
                      {lt.name} ({lt.isPaid ? "Paid" : "Unpaid"})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">From Date</label>
                  <input
                    type="date"
                    required
                    disabled={submitting}
                    value={form.fromDate}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        fromDate: e.target.value,
                        toDate: p.isHalfDay ? e.target.value : p.toDate,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">To Date</label>
                  <input
                    type="date"
                    required
                    disabled={submitting || form.isHalfDay}
                    value={form.isHalfDay ? form.fromDate : form.toDate}
                    onChange={(e) => setForm({ ...form, toDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold disabled:bg-slate-100"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isHalfDay}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      isHalfDay: e.target.checked,
                      toDate: e.target.checked ? p.fromDate : p.toDate,
                    }))
                  }
                />
                Half-Day Leave (0.5 day)
              </label>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Reason</label>
                <textarea
                  required
                  rows={3}
                  disabled={submitting}
                  placeholder="Reason for leave..."
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold cursor-pointer">
                <Upload size={13} />
                {uploadingDoc ? "Uploading..." : "Attach Document (Optional)"}
                <input
                  type="file"
                  disabled={uploadingDoc || submitting}
                  className="hidden"
                  onChange={(e) => handleUploadDoc(e.target.files?.[0])}
                />
              </label>
              {form.documentFileId && (
                <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 size={12} /> Document attached
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || leaveTypes.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#5A0000] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#450000] disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 size={14} className="animate-spin" />}
                {submitting ? "Submitting..." : "Submit Leave Request"}
              </button>
            </form>

            {/* My Leave Requests Table */}
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 shadow-2xs">
              <h2 className="text-sm font-black text-slate-900">
                My Leave Requests ({applications.length})
              </h2>
              {applications.length === 0 ? (
                <EmptyState text="You have not submitted any leave requests yet." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                      <tr>
                        <th className="py-2.5 px-3">Leave Type</th>
                        <th className="py-2.5 px-3">Dates</th>
                        <th className="py-2.5 px-3">Days</th>
                        <th className="py-2.5 px-3">Reason &amp; Remarks</th>
                        <th className="py-2.5 px-3">Applied / Reviewed</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {applications.map((a) => (
                        <tr key={a._id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-bold text-slate-800">
                            {a.leaveTypeId?.name || "—"}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">
                            {a.fromDate} → {a.toDate}
                          </td>
                          <td className="py-2.5 px-3 font-bold">{a.totalDays}</td>
                          <td className="py-2.5 px-3 text-slate-600 max-w-[200px]">
                            <div>{a.reason}</div>
                            {a.reviewRemarks && (
                              <div className="mt-1 text-[11px] font-semibold text-rose-700">
                                HR: {a.reviewRemarks}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-500">
                            <div>Applied: {formatDate(a.createdAt)}</div>
                            {a.reviewedAt && <div>Reviewed: {formatDate(a.reviewedAt)}</div>}
                          </td>
                          <td className="py-2.5 px-3">
                            <StatusBadge status={a.status} />
                            {a.cancellationRequested && a.status === "Approved" && (
                              <div className="text-[10px] font-bold text-amber-700 mt-0.5">
                                Cancel Requested
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {(a.status === "Pending" ||
                              (a.status === "Approved" && !a.cancellationRequested)) && (
                              <button
                                type="button"
                                disabled={cancellingId === a._id}
                                onClick={() => handleCancel(a)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle size={12} />
                                {a.status === "Pending" ? "Cancel" : "Request Cancel"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
