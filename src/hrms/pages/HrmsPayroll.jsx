import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Play, Settings, Send, Check, X as XIcon, CreditCard, Eye } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import {
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

export default function HrmsPayroll() {
  const { me } = useOutletContext() || {};
  const perms = me?.permissions || [];
  const isSuper = me?.hrmsRole === "hr_super_admin";
  const canGenerate = perms.includes("hrms_payroll_generate") || isSuper;
  const canApprove = perms.includes("hrms_payroll_approve") || isSuper;
  const canPay = perms.includes("hrms_payroll_pay") || isSuper;

  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [statusFilter, setStatusFilter] = useState("All");
  const [payrolls, setPayrolls] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [cfgModal, setCfgModal] = useState(false);
  const [cfgForm, setCfgForm] = useState({
    workingDaysBasis: "CalendarDays",
    fixedDaysPerMonth: 30,
    lateMarksPerHalfDay: 0,
    halfDayDeductionFactor: 0.5,
    overtimeHourlyBase: "Basic",
    standardHoursPerDay: 8,
    overtimeMultiplier: 1,
    unmarkedDayAsLop: false,
  });

  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Bank Transfer",
    transactionRef: "",
    remarks: "",
  });
  const [detailItem, setDetailItem] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [pRes, cRes] = await Promise.all([
        hrmsApi.listPayrolls({ month, year, status: statusFilter }),
        hrmsApi.getPayrollConfig(),
      ]);
      setPayrolls(pRes.data || []);
      setConfig(cRes.data || null);
      if (cRes.data) setCfgForm(cRes.data);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load payroll." });
    } finally {
      setLoading(false);
    }
  }, [month, year, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.savePayrollConfig(cfgForm);
      setFeedback({ type: "success", text: "Payroll rules saved." });
      setCfgModal(false);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to save rules." });
    }
  };

  const handleGenerate = async () => {
    try {
      const res = await hrmsApi.generatePayroll({ month, year });
      setFeedback({ type: "success", text: res.message || "Monthly payroll generated." });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Payroll generation failed." });
    }
  };

  const handleSubmit = async (id) => {
    try {
      await hrmsApi.submitPayroll(id);
      setFeedback({ type: "success", text: "Payroll submitted for approval." });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Submit failed." });
    }
  };

  const handleReview = async (id, decision) => {
    try {
      await hrmsApi.reviewPayroll(id, { decision });
      setFeedback({ type: "success", text: `Payroll ${decision.toLowerCase()}.` });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Review failed." });
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.payPayroll(payModal._id, payForm);
      setFeedback({ type: "success", text: "Payroll payment recorded." });
      setPayModal(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Payment recording failed." });
    }
  };

  const totalNet = payrolls.reduce((s, p) => s + Number(p.netPayable || 0), 0);
  const approvedCount = payrolls.filter((p) => p.status === "Approved").length;
  const paidCount = payrolls.filter((p) => p.status === "Paid").length;

  return (
    <div className="space-y-4">
      {!config && !loading && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900 flex items-center justify-between gap-2">
          <span>Payroll calculation rules are not configured yet. Configure Payroll Rules before generating monthly payroll.</span>
          {canGenerate && (
            <button type="button" onClick={() => setCfgModal(true)} className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-bold cursor-pointer">
              Configure Rules
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Payroll Records" value={payrolls.length} />
        <KpiCard label="Approved (Ready to Pay)" value={approvedCount} />
        <KpiCard label="Paid" value={paidCount} />
        <KpiCard label="Total Net Payable" value={`₹${totalNet.toLocaleString("en-IN")}`} />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Month {m}</option>)}
            </select>
            <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="All">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canGenerate && (
              <>
                <button type="button" onClick={() => setCfgModal(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer">
                  <Settings size={13} /> Payroll Rules
                </button>
                <button type="button" onClick={handleGenerate} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
                  <Play size={13} /> Generate Payroll
                </button>
              </>
            )}
          </div>
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading monthly payroll..." />
        ) : payrolls.length === 0 ? (
          <EmptyState text="No payroll records for the selected period." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Paid / LOP Days</th>
                  <th className="py-2.5 px-3">Gross + OT</th>
                  <th className="py-2.5 px-3">Deductions</th>
                  <th className="py-2.5 px-3">Net Payable</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrolls.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-bold">{p.employeeSnapshot?.fullName} <span className="font-mono text-slate-500">({p.employeeSnapshot?.employeeCode})</span></td>
                    <td className="py-2.5 px-3 font-mono">{p.attendanceSummary?.paidDays} / <span className="text-rose-700">{p.attendanceSummary?.lopDays}</span></td>
                    <td className="py-2.5 px-3 font-mono">₹{Number(p.earnings?.grossEarned || 0).toLocaleString("en-IN")} <span className="text-[11px] text-slate-500">(OT ₹{p.earnings?.overtimeAmount || 0})</span></td>
                    <td className="py-2.5 px-3 font-mono text-rose-700">₹{Number(p.deductionsBreakdown?.totalDeductions || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono font-black text-emerald-700">₹{Number(p.netPayable || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={p.status} /></td>
                    <td className="py-2.5 px-3 text-right space-x-1">
                      <button type="button" onClick={() => setDetailItem(p)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="Breakdown"><Eye size={13} /></button>
                      {p.status === "Draft" && canGenerate && (
                        <button type="button" onClick={() => handleSubmit(p._id)} className="p-1.5 rounded-lg bg-sky-50 text-sky-700 cursor-pointer" title="Submit for Approval"><Send size={13} /></button>
                      )}
                      {["Draft", "Pending Approval"].includes(p.status) && canApprove && (
                        <>
                          <button type="button" onClick={() => handleReview(p._id, "Approved")} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer" title="Approve"><Check size={13} /></button>
                          <button type="button" onClick={() => handleReview(p._id, "Rejected")} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Reject"><XIcon size={13} /></button>
                        </>
                      )}
                      {p.status === "Approved" && canPay && (
                        <button type="button" onClick={() => setPayModal(p)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                          <CreditCard size={12} /> Pay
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

      {/* Config Modal */}
      {cfgModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSaveConfig} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Payroll Calculation Rules</h3>
              <button type="button" onClick={() => setCfgModal(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Working Days Basis</label>
                <select value={cfgForm.workingDaysBasis} onChange={(e) => setCfgForm({ ...cfgForm, workingDaysBasis: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold">
                  <option value="CalendarDays">Calendar Days</option>
                  <option value="FixedDays">Fixed Days</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Fixed Days / Month</label>
                <input type="number" min="1" max="31" value={cfgForm.fixedDaysPerMonth} onChange={(e) => setCfgForm({ ...cfgForm, fixedDaysPerMonth: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Late Marks / Half-Day (0=off)</label>
                <input type="number" min="0" max="31" value={cfgForm.lateMarksPerHalfDay} onChange={(e) => setCfgForm({ ...cfgForm, lateMarksPerHalfDay: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Half-Day Factor</label>
                <input type="number" step="0.1" min="0" max="1" value={cfgForm.halfDayDeductionFactor} onChange={(e) => setCfgForm({ ...cfgForm, halfDayDeductionFactor: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">OT Hourly Base</label>
                <select value={cfgForm.overtimeHourlyBase} onChange={(e) => setCfgForm({ ...cfgForm, overtimeHourlyBase: e.target.value })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold">
                  <option value="Basic">Basic Salary</option>
                  <option value="Gross">Gross Salary</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">OT Multiplier</label>
                <input type="number" step="0.1" min="0" max="5" value={cfgForm.overtimeMultiplier} onChange={(e) => setCfgForm({ ...cfgForm, overtimeMultiplier: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold" />
              </div>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={cfgForm.unmarkedDayAsLop} onChange={(e) => setCfgForm({ ...cfgForm, unmarkedDayAsLop: e.target.checked })} /> Treat unmarked working days as LOP
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCfgModal(false)} className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white font-bold cursor-pointer">Save Rules</button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleRecordPayment} className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Record Payment — ₹{Number(payModal.netPayable).toLocaleString("en-IN")}</h3>
              <button type="button" onClick={() => setPayModal(null)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <input type="date" required value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
            <select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold">
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="NEFT/RTGS">NEFT/RTGS</option>
              <option value="IMPS">IMPS</option>
              <option value="UPI">UPI</option>
              <option value="Cheque">Cheque</option>
              <option value="Cash">Cash</option>
            </select>
            <input required placeholder="Transaction / Reference No." value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
            <input placeholder="Remarks (optional)" value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayModal(null)} className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Confirm Payment</button>
            </div>
          </form>
        </div>
      )}

      {/* Detail Breakdown Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">{detailItem.employeeSnapshot?.fullName} ({detailItem.periodKey})</h3>
              <button type="button" onClick={() => setDetailItem(null)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>Present: <strong>{detailItem.attendanceSummary?.presentDays}</strong></div>
              <div>Late: <strong>{detailItem.attendanceSummary?.lateCount}</strong></div>
              <div>Paid Leave: <strong>{detailItem.attendanceSummary?.paidLeaveDays}</strong></div>
              <div>LOP Days: <strong>{detailItem.attendanceSummary?.lopDays}</strong></div>
              <div>OT Hours: <strong>{detailItem.attendanceSummary?.approvedOvertimeHours}h</strong></div>
              <div>Net Payable: <strong className="text-emerald-700">₹{detailItem.netPayable}</strong></div>
            </div>
            {detailItem.paymentId && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                Paid on <strong>{detailItem.paymentId.paymentDate}</strong> via <strong>{detailItem.paymentId.paymentMode}</strong> (Ref: <span className="font-mono">{detailItem.paymentId.transactionRef}</span>)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
