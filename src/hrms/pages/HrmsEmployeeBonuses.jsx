import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Check, X as XIcon, Ban } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const formatINR = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;

export default function HrmsEmployeeBonuses() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_bonus_create");
  const canApprove = hasHrmsAction(me, "hrms_bonus_approve");

  const [bonuses, setBonuses] = useState([]);
  const [summary, setSummary] = useState({
    totalAmount: 0,
    pendingAmount: 0,
    approvedAmount: 0,
    includedAmount: 0,
  });
  const [employees, setEmployees] = useState([]);
  const [empFilter, setEmpFilter] = useState("");
  const [month, setMonth] = useState("all");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    bonusType: "One-Time",
    reason: "",
    remarks: "",
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [bRes, eRes] = await Promise.all([
        hrmsApi.listBonuses({
          employeeId: empFilter || undefined,
          month,
          year,
          status: statusFilter,
        }),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      ]);
      setBonuses(bRes.data || []);
      if (bRes.summary) setSummary(bRes.summary);
      setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load employee bonuses.",
      });
    } finally {
      setLoading(false);
    }
  }, [empFilter, month, year, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await hrmsApi.createBonus({
        ...form,
        amount: Number(form.amount),
        month: Number(form.month),
        year: Number(form.year),
      });
      setFeedback({ type: "success", text: res.message || "Bonus created." });
      setCreateOpen(false);
      setForm({
        employeeId: "",
        amount: "",
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        bonusType: "One-Time",
        reason: "",
        remarks: "",
      });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to create bonus.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (id, decision) => {
    try {
      const res = await hrmsApi.reviewBonus(id, { decision });
      setFeedback({ type: "success", text: res.message || `Bonus ${decision}.` });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Review failed.",
      });
    }
  };

  const handleCancel = async (id) => {
    try {
      const res = await hrmsApi.cancelBonus(id, {
        cancelReason: "Cancelled from Employee Bonus",
      });
      setFeedback({ type: "success", text: res.message || "Bonus cancelled." });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Cancel failed.",
      });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Total Bonuses" value={formatINR(summary.totalAmount)} />
        <KpiCard label="Pending Approval" value={formatINR(summary.pendingAmount)} />
        <KpiCard label="Approved (Ready)" value={formatINR(summary.approvedAmount)} />
        <KpiCard
          label="Included in Payroll"
          value={formatINR(summary.includedAmount)}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="all">All Months</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={String(m)}>
                  Month {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-24 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            />
            <select
              value={empFilter}
              onChange={(e) => setEmpFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Included in Payroll">Included in Payroll</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} /> Add Employee Bonus
            </button>
          )}
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading employee bonuses..." />
        ) : bonuses.length === 0 ? (
          <EmptyState text="No employee bonus records found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Bonus Code</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Employee</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Period</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Type</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Amount</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Reason</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bonuses.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                      {b.bonusCode}
                    </td>
                    <td className="py-2.5 px-3 font-bold">
                      {b.employeeId?.fullName || "—"}{" "}
                      <span className="font-mono text-slate-500">
                        ({b.employeeId?.employeeCode})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      {b.periodKey}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{b.bonusType}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(b.amount)}
                    </td>
                    <td className="py-2.5 px-3 max-w-[200px] truncate" title={b.reason}>
                      {b.reason}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                      {b.status === "Pending" && canApprove && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReview(b._id, "Approved")}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer"
                            title="Approve"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(b._id, "Cancelled")}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            title="Reject"
                          >
                            <XIcon size={13} />
                          </button>
                        </>
                      )}
                      {["Pending", "Approved"].includes(b.status) &&
                        (canCreate || canApprove) && (
                          <button
                            type="button"
                            onClick={() => handleCancel(b._id)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            title="Cancel Bonus"
                          >
                            <Ban size={13} />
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

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">Add Employee Bonus</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 cursor-pointer"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">Employee</label>
              <select
                required
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              >
                <option value="">Select Employee</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.fullName} ({e.employeeCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Bonus Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Month</label>
                <select
                  value={form.month}
                  onChange={(e) =>
                    setForm({ ...form, month: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                >
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <option key={m} value={m}>
                      Month {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Year</label>
                <input
                  type="number"
                  min="2000"
                  max="2100"
                  required
                  value={form.year}
                  onChange={(e) =>
                    setForm({ ...form, year: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">Bonus Type</label>
              <select
                value={form.bonusType}
                onChange={(e) => setForm({ ...form, bonusType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              >
                <option value="One-Time">One-Time</option>
                <option value="Recurring">Recurring</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">Reason</label>
              <input
                required
                placeholder="Performance bonus, festival bonus, incentive..."
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Remarks (optional)
              </label>
              <textarea
                rows={2}
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#5A0000] text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Bonus"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
