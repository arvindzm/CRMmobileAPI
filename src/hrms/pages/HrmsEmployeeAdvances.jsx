import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Check, X as XIcon, CreditCard, Eye, Ban } from "lucide-react";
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

export default function HrmsEmployeeAdvances() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_advance_create");
  const canApprove = hasHrmsAction(me, "hrms_advance_approve");
  const canPay = hasHrmsAction(me, "hrms_advance_pay");

  const [advances, setAdvances] = useState([]);
  const [summary, setSummary] = useState({
    totalAdvances: 0,
    disbursedAmount: 0,
    recoveredAmount: 0,
    outstandingBalance: 0,
  });
  const [employees, setEmployees] = useState([]);
  const [empFilter, setEmpFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employeeId: "",
    amount: "",
    recoveryMode: "Monthly Installment",
    monthlyInstallment: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Bank Transfer",
    transactionRef: "",
    reason: "",
    remarks: "",
  });

  const [disburseTarget, setDisburseTarget] = useState(null);
  const [disburseForm, setDisburseForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Bank Transfer",
    transactionRef: "",
    remarks: "",
  });
  const [detailTarget, setDetailTarget] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [aRes, eRes] = await Promise.all([
        hrmsApi.listAdvances({
          employeeId: empFilter || undefined,
          status: statusFilter,
        }),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      ]);
      setAdvances(aRes.data || []);
      if (aRes.summary) setSummary(aRes.summary);
      setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load employee advances.",
      });
    } finally {
      setLoading(false);
    }
  }, [empFilter, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await hrmsApi.createAdvance({
        ...form,
        amount: Number(form.amount),
        recoveryMode: form.recoveryMode,
        monthlyInstallment:
          form.recoveryMode === "Monthly Installment"
            ? Number(form.monthlyInstallment)
            : Number(form.amount),
      });
      setFeedback({ type: "success", text: res.message || "Advance created." });
      setCreateOpen(false);
      setForm({
        employeeId: "",
        amount: "",
        recoveryMode: "Monthly Installment",
        monthlyInstallment: "",
        paymentDate: new Date().toISOString().slice(0, 10),
        paymentMode: "Bank Transfer",
        transactionRef: "",
        reason: "",
        remarks: "",
      });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to create advance.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (id, decision) => {
    try {
      const res = await hrmsApi.reviewAdvance(id, { decision });
      setFeedback({ type: "success", text: res.message || `Advance ${decision}.` });
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Review failed.",
      });
    }
  };

  const openDisburse = (adv) => {
    setDisburseTarget(adv);
    setDisburseForm({
      paymentDate: adv.paymentDate || new Date().toISOString().slice(0, 10),
      paymentMode: adv.paymentMode || "Bank Transfer",
      transactionRef: adv.transactionRef || "",
      remarks: adv.remarks || "",
    });
  };

  const handleDisburse = async (e) => {
    e.preventDefault();
    if (!disburseTarget) return;
    try {
      setSaving(true);
      const res = await hrmsApi.disburseAdvance(disburseTarget._id, disburseForm);
      setFeedback({ type: "success", text: res.message || "Advance disbursed." });
      setDisburseTarget(null);
      load();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Disbursement failed.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      const res = await hrmsApi.cancelAdvance(id, {
        cancelReason: "Cancelled from Employee Advances",
      });
      setFeedback({ type: "success", text: res.message || "Advance cancelled." });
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
        <KpiCard label="Total Advances" value={formatINR(summary.totalAdvances)} />
        <KpiCard label="Disbursed Amount" value={formatINR(summary.disbursedAmount)} />
        <KpiCard label="Recovered Amount" value={formatINR(summary.recoveredAmount)} />
        <KpiCard
          label="Outstanding Balance"
          value={formatINR(summary.outstandingBalance)}
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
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
              <option value="Paid">Paid</option>
              <option value="Partially Recovered">Partially Recovered</option>
              <option value="Recovered">Recovered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} /> New Employee Advance
            </button>
          )}
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading employee advances..." />
        ) : advances.length === 0 ? (
          <EmptyState text="No employee advance records found." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1280px] text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Advance Code</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Employee</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Payment Date</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Advance Amount</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Recovery Mode</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Monthly Installment</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Recovered Amount</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Outstanding Balance</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Recovery Progress</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Reason</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advances.map((a) => {
                  const totalAmt = Number(a.amount || 0);
                  const recoveredAmt = Number(a.recoveredAmount || 0);
                  const progressPct =
                    totalAmt > 0
                      ? Math.min(100, Math.max(0, Math.round((recoveredAmt / totalAmt) * 100)))
                      : 0;
                  return (
                  <tr key={a._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-bold whitespace-nowrap">
                      {a.advanceCode}
                    </td>
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {a.employeeId?.fullName || "—"}{" "}
                      <span className="font-mono text-slate-500">
                        ({a.employeeId?.employeeCode})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      {a.paymentDate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                      {formatINR(a.amount)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          a.recoveryMode === "Full Deduction"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : "bg-sky-50 text-sky-700 border-sky-200"
                        }`}
                      >
                        {a.recoveryMode || "Monthly Installment"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                      {a.recoveryMode === "Full Deduction"
                        ? "Full Balance"
                        : `${formatINR(a.monthlyInstallment)}/mo`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(a.recoveredAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-rose-700 tabular-nums whitespace-nowrap">
                      {formatINR(a.outstandingBalance)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2 min-w-[110px]">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-[11px] text-slate-700 tabular-nums w-9 text-right">
                          {progressPct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[180px] truncate" title={a.reason}>
                      {a.reason}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(a)}
                        className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"
                        title="History & Details"
                      >
                        <Eye size={13} />
                      </button>
                      {a.status === "Pending" && canApprove && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleReview(a._id, "Approved")}
                            className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer"
                            title="Approve"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(a._id, "Cancelled")}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            title="Reject"
                          >
                            <XIcon size={13} />
                          </button>
                        </>
                      )}
                      {a.status === "Approved" && canPay && (
                        <button
                          type="button"
                          onClick={() => openDisburse(a)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <CreditCard size={12} /> Disburse
                        </button>
                      )}
                      {["Pending", "Approved", "Paid"].includes(a.status) &&
                        Number(a.recoveredAmount || 0) === 0 &&
                        (canCreate || canApprove) && (
                          <button
                            type="button"
                            onClick={() => handleCancel(a._id)}
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"
                            title="Cancel Advance"
                          >
                            <Ban size={13} />
                          </button>
                        )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Advance Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">Create Employee Advance</h3>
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

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Advance Amount (₹)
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
                <label className="text-[11px] font-bold text-slate-600">
                  Recovery Mode
                </label>
                <select
                  value={form.recoveryMode}
                  onChange={(e) =>
                    setForm({ ...form, recoveryMode: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold bg-white"
                >
                  <option value="Monthly Installment">Monthly Installment</option>
                  <option value="Full Deduction">Full Deduction</option>
                </select>
              </div>
            </div>

            {form.recoveryMode === "Monthly Installment" ? (
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Monthly Installment Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder="e.g. 5000"
                  value={form.monthlyInstallment}
                  onChange={(e) =>
                    setForm({ ...form, monthlyInstallment: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
                <p className="text-[10.5px] text-slate-500 mt-1">
                  Deducted every month from salary until fully recovered. Final installment automatically adjusts to remaining balance.
                </p>
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-[11px] text-purple-800 font-semibold">
                Full Deduction: Entire outstanding advance will be deducted from the next eligible monthly salary (or capped to available net salary with balance carried forward).
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={form.paymentDate}
                  onChange={(e) => setForm({ ...form, paymentDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Payment Mode
                </label>
                <select
                  value={form.paymentMode}
                  onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Payment Reference / Ref No. (optional)
              </label>
              <input
                value={form.transactionRef}
                onChange={(e) => setForm({ ...form, transactionRef: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">Reason</label>
              <input
                required
                placeholder="Medical, emergency, travel advance..."
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Remarks / Notes (optional)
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
                {saving ? "Saving..." : "Save Advance"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Disburse Modal */}
      {disburseTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form
            onSubmit={handleDisburse}
            className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">
                Disburse Advance ({disburseTarget.advanceCode})
              </h3>
              <button
                type="button"
                onClick={() => setDisburseTarget(null)}
                className="text-slate-400 cursor-pointer"
              >
                <XIcon size={16} />
              </button>
            </div>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              Amount: <strong className="font-mono">{formatINR(disburseTarget.amount)}</strong> •
              Monthly Recovery:{" "}
              <strong className="font-mono">
                {formatINR(disburseTarget.monthlyInstallment)}
              </strong>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={disburseForm.paymentDate}
                  onChange={(e) =>
                    setDisburseForm({ ...disburseForm, paymentDate: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Mode</label>
                <select
                  value={disburseForm.paymentMode}
                  onChange={(e) =>
                    setDisburseForm({ ...disburseForm, paymentMode: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600">
                Transaction Reference
              </label>
              <input
                required
                placeholder="UTR / Cheque / Receipt No."
                value={disburseForm.transactionRef}
                onChange={(e) =>
                  setDisburseForm({ ...disburseForm, transactionRef: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDisburseTarget(null)}
                className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
              >
                {saving ? "Saving..." : "Mark Paid"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail & Recovery History Modal */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">
                Advance Ledger — {detailTarget.advanceCode}
              </h3>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="text-slate-400 cursor-pointer"
              >
                <XIcon size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                Employee:{" "}
                <strong>
                  {detailTarget.employeeId?.fullName} (
                  {detailTarget.employeeId?.employeeCode})
                </strong>
              </div>
              <div>
                Status: <StatusBadge status={detailTarget.status} />
              </div>
              <div>
                Total Advance: <strong className="font-mono">{formatINR(detailTarget.amount)}</strong>
              </div>
              <div>
                Recovery Mode:{" "}
                <strong>{detailTarget.recoveryMode || "Monthly Installment"}</strong>
                {detailTarget.recoveryMode !== "Full Deduction" && (
                  <span className="font-mono text-slate-500">
                    {" "}({formatINR(detailTarget.monthlyInstallment)}/mo)
                  </span>
                )}
              </div>
              <div>
                Recovered:{" "}
                <strong className="font-mono text-emerald-700">
                  {formatINR(detailTarget.recoveredAmount)}
                </strong>
              </div>
              <div>
                Outstanding:{" "}
                <strong className="font-mono text-rose-700">
                  {formatINR(detailTarget.outstandingBalance)}
                </strong>
              </div>
              <div className="col-span-2">
                Reason: <strong>{detailTarget.reason}</strong>
              </div>
              {detailTarget.remarks && (
                <div className="col-span-2 text-slate-600">
                  Remarks: {detailTarget.remarks}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase text-slate-500">
                Payroll Recovery History
              </div>
              {(!detailTarget.recoveryHistory ||
                detailTarget.recoveryHistory.length === 0) ? (
                <div className="p-3 rounded-xl border border-slate-200 text-slate-400 text-center">
                  No payroll recoveries posted yet.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-100 font-bold text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5">Period</th>
                        <th className="py-2 px-2.5 text-right">Deducted</th>
                        <th className="py-2 px-2.5 text-right">Before</th>
                        <th className="py-2 px-2.5 text-right">After</th>
                        <th className="py-2 px-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detailTarget.recoveryHistory.map((h, i) => (
                        <tr key={i}>
                          <td className="py-2 px-2.5 font-mono">{h.periodKey}</td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold">
                            {formatINR(h.deductedAmount)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatINR(h.balanceBefore)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono">
                            {formatINR(h.balanceAfter)}
                          </td>
                          <td className="py-2 px-2.5 font-bold">{h.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
