import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Check, X as XIcon, TimerReset, Clock, CheckCircle2 } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

export default function HrmsOvertime() {
  const { me } = useOutletContext() || {};
  const canApprove = hasHrmsAction(me, "hrms_overtime_approve");
  const canCreate = hasHrmsAction(me, "hrms_overtime_create", "hrms_overtime_manage");

  const [tab, setTab] = useState("requests");
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState({ employeeId: "", status: "All", fromDate: "", toDate: "" });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ employeeId: "", workDate: new Date().toISOString().slice(0, 10), requestedHours: "2", reason: "" });

  const [reviewModal, setReviewModal] = useState({ open: false, item: null, decision: "Approved", approvedHours: "", reviewRemarks: "" });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [rRes, sRes, eRes] = await Promise.all([
        hrmsApi.listOvertime(filters),
        hrmsApi.getOvertimeSummary(filters),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      ]);
      setRequests(rRes.data || []);
      setSummary(sRes.data || []);
      setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load overtime." });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) void loadAll();
    });

    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.createOvertime({ ...form, requestedHours: Number(form.requestedHours) });
      setFeedback({ type: "success", text: "Overtime request submitted." });
      setModalOpen(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Overtime request failed." });
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.reviewOvertime(reviewModal.item._id, {
        decision: reviewModal.decision,
        approvedHours: reviewModal.decision === "Approved" ? Number(reviewModal.approvedHours) : 0,
        reviewRemarks: reviewModal.reviewRemarks,
      });
      setFeedback({ type: "success", text: `Overtime ${reviewModal.decision.toLowerCase()}.` });
      setReviewModal({ open: false, item: null, decision: "Approved", approvedHours: "", reviewRemarks: "" });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Review failed." });
    }
  };

  const pendingCount = requests.filter((r) => r.status === "Pending").length;
  const approvedCount = requests.filter((r) => r.status === "Approved").length;
  const totalReqHrs = requests.reduce((s, r) => s + Number(r.requestedHours || 0), 0);
  const totalAppHrs = requests.reduce((s, r) => s + Number(r.approvedHours || 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Pending Requests" value={pendingCount} icon={TimerReset} tone="bg-amber-50 text-amber-700" />
        <KpiCard label="Approved Requests" value={approvedCount} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" />
        <KpiCard label="Requested Hours" value={`${totalReqHrs}h`} icon={Clock} tone="bg-blue-50 text-blue-700" />
        <KpiCard label="Approved Hours" value={`${totalAppHrs}h`} icon={Clock} tone="bg-purple-50 text-purple-700" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setTab("requests")} className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "requests" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
              Overtime Requests ({requests.length})
            </button>
            <button type="button" onClick={() => setTab("summary")} className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "summary" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
              Employee Summary
            </button>
          </div>

          {canCreate && (
            <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
              <Plus size={14} /> Apply Overtime
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={filters.employeeId} onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
            <option value="">All Employees</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
          </select>
          {tab === "requests" && (
            <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          )}
          <input type="date" value={filters.fromDate} onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          <input type="date" value={filters.toDate} onChange={(e) => setFilters({ ...filters, toDate: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading overtime data..." />
        ) : tab === "requests" ? (
          requests.length === 0 ? <EmptyState text="No overtime requests found." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Calculated / Requested / Approved</th>
                    <th className="py-2.5 px-3">Reason</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono">{r.workDate}</td>
                      <td className="py-2.5 px-3 font-bold">{r.employeeId?.fullName || "—"} ({r.employeeId?.employeeCode})</td>
                      <td className="py-2.5 px-3 font-mono">
                        <span className="text-slate-600">{r.calculatedHours ?? 0}h</span>
                        {" / "}
                        <span>{r.requestedHours}h</span>
                        {" / "}
                        <strong className="text-emerald-700">{r.approvedHours || 0}h</strong>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{r.reason}</td>
                      <td className="py-2.5 px-3"><StatusBadge status={r.status} /></td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        {r.status === "Pending" && canApprove && (
                          <>
                            <button type="button" onClick={() => setReviewModal({ open: true, item: r, decision: "Approved", approvedHours: String(r.requestedHours), reviewRemarks: "" })} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer" title="Approve"><Check size={13} /></button>
                            <button type="button" onClick={() => setReviewModal({ open: true, item: r, decision: "Rejected", approvedHours: "0", reviewRemarks: "" })} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Reject"><XIcon size={13} /></button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : summary.length === 0 ? <EmptyState text="No overtime summary available." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Requests</th>
                  <th className="py-2.5 px-3">Approved</th>
                  <th className="py-2.5 px-3">Requested Hours</th>
                  <th className="py-2.5 px-3">Approved Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.map((s) => (
                  <tr key={s.employeeId}>
                    <td className="py-2.5 px-3 font-bold">{s.fullName} ({s.employeeCode})</td>
                    <td className="py-2.5 px-3">{s.totalRequests}</td>
                    <td className="py-2.5 px-3">{s.approvedCount}</td>
                    <td className="py-2.5 px-3 font-mono">{s.requestedHours}h</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">{s.approvedHours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Apply Overtime</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={form.workDate} onChange={(e) => setForm({ ...form, workDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" step="0.5" min="0.5" max="16" required placeholder="Hours" value={form.requestedHours} onChange={(e) => setForm({ ...form, requestedHours: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <textarea required rows={2} placeholder="Overtime reason..." value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Submit</button>
            </div>
          </form>
        </div>
      )}

      {reviewModal.open && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={submitReview} className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{reviewModal.decision} Overtime</h3>
              <button type="button" onClick={() => setReviewModal({ ...reviewModal, open: false })} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            {reviewModal.decision === "Approved" && (
              <div>
                <label className="text-[11px] font-bold text-slate-500">Approved Hours (max {reviewModal.item?.requestedHours}h)</label>
                <input type="number" step="0.5" min="0.5" max={reviewModal.item?.requestedHours} required value={reviewModal.approvedHours} onChange={(e) => setReviewModal({ ...reviewModal, approvedHours: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
            )}
            <textarea rows={2} placeholder="Review remarks (optional)" value={reviewModal.reviewRemarks} onChange={(e) => setReviewModal({ ...reviewModal, reviewRemarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReviewModal({ ...reviewModal, open: false })} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer ${reviewModal.decision === "Approved" ? "bg-emerald-600" : "bg-rose-600"}`}>
                Confirm {reviewModal.decision}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
