import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Play, Settings, Send, Check, X as XIcon, CreditCard, Eye, Upload, RefreshCw } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

export default function HrmsPayroll() {
  const { me } = useOutletContext() || {};
  const canGenerate = hasHrmsAction(me, "hrms_payroll_generate");
  const canApprove = hasHrmsAction(me, "hrms_payroll_approve");
  const canPay = hasHrmsAction(me, "hrms_payroll_pay");

  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [statusFilter, setStatusFilter] = useState("All");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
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
    amountPaid: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Bank Transfer",
    transactionRef: "",
    remarks: "",
  });
  const [payFile, setPayFile] = useState(null);
  const [payPreviewUrl, setPayPreviewUrl] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState("");
  const [detailItem, setDetailItem] = useState(null);
  const [detailProofUrl, setDetailProofUrl] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [pRes, cRes, eRes, dRes] = await Promise.all([
        hrmsApi.listPayrolls({
          month,
          year,
          status: statusFilter,
          departmentName: departmentFilter || undefined,
          employeeId: employeeFilter || undefined,
        }),
        hrmsApi.getPayrollConfig().catch(() => ({ data: null })),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
        hrmsApi.listDepartments().catch(() => ({ data: [] })),
      ]);
      setPayrolls(pRes.data || []);
      setConfig(cRes.data || null);
      if (cRes.data) setCfgForm(cRes.data);
      setEmployees(eRes.data || []);
      setDepartments(dRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load payroll." });
    } finally {
      setLoading(false);
    }
  }, [month, year, statusFilter, departmentFilter, employeeFilter]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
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

  const handleReconcile = async () => {
    if (reconciling) return;
    try {
      setReconciling(true);
      const res = await hrmsApi.reconcilePayrollPayments();
      const d = res.data || {};
      const recCount = d.reconciled?.length || 0;
      const flagCount = d.flaggedForManualReview?.length || 0;
      setFeedback({
        type: flagCount > 0 ? "error" : "success",
        text: `Reconciliation complete: ${recCount} reconciled, ${flagCount} flagged for review, ${d.skippedNoPayment || 0} awaiting payment.`,
      });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Payment reconciliation failed." });
    } finally {
      setReconciling(false);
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

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    const fileId = detailItem?.paymentId?.paymentScreenshotFileId;
    if (!fileId) return undefined;

    hrmsApi
      .fetchPhotoBlobUrl(fileId, false)
      .then((url) => {
        if (active) {
          objectUrl = url;
          setDetailProofUrl(url);
        } else {
          URL.revokeObjectURL(url);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      setDetailProofUrl("");
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [detailItem?.paymentId?.paymentScreenshotFileId]);

  const openPayModal = (payroll) => {
    if (payPreviewUrl) URL.revokeObjectURL(payPreviewUrl);
    setPayFile(null);
    setPayPreviewUrl("");
    setPayError("");
    setPayForm({
      amountPaid: String(payroll.netPayable ?? ""),
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMode: "Bank Transfer",
      transactionRef: "",
      remarks: "",
    });
    setPayModal(payroll);
  };

  const closePayModal = () => {
    if (payPreviewUrl) URL.revokeObjectURL(payPreviewUrl);
    setPayFile(null);
    setPayPreviewUrl("");
    setPayError("");
    setPayModal(null);
  };

  const handlePayFileChange = (e) => {
    const file = e.target.files?.[0];
    if (payPreviewUrl) URL.revokeObjectURL(payPreviewUrl);
    setPayPreviewUrl("");
    setPayFile(null);
    setPayError("");
    if (!file) return;

    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setPayError("Only JPG, JPEG, PNG, or WEBP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPayError("Screenshot size must be 5 MB or less.");
      return;
    }
    setPayFile(file);
    setPayPreviewUrl(URL.createObjectURL(file));
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModal) return;
    setPayError("");
    const confirmedAmt = Math.round(Number(payForm.amountPaid || 0) * 100) / 100;
    const expectedAmt = Math.round(Number(payModal.netPayable || 0) * 100) / 100;
    if (!Number.isFinite(confirmedAmt) || confirmedAmt !== expectedAmt) {
      setPayError(`Payment amount must exactly match Net Payable (₹${expectedAmt.toLocaleString("en-IN")}).`);
      return;
    }
    if (!payFile) {
      setPayError("Payment screenshot (JPG, PNG, or WEBP) is required.");
      return;
    }

    try {
      setPaySubmitting(true);
      const fd = new FormData();
      fd.append("file", payFile);
      fd.append("entityType", "HrmsPayrollPayment");
      fd.append("entityId", payModal._id);
      fd.append("category", "PaymentScreenshot");
      const uploadRes = await hrmsApi.uploadPrivateFile(fd);
      const fileId = uploadRes.data?.id;
      if (!fileId) {
        setPayError("Failed to upload payment screenshot.");
        return;
      }

      await hrmsApi.payPayroll(payModal._id, {
        ...payForm,
        amountPaid: confirmedAmt,
        paymentScreenshotFileId: fileId,
      });
      setFeedback({ type: "success", text: "Payroll payment recorded with screenshot." });
      closePayModal();
      load();
    } catch (err) {
      setPayError(err.response?.data?.message || "Payment recording failed.");
    } finally {
      setPaySubmitting(false);
    }
  };

  const sumByStatus = (targetStatus) =>
    payrolls
      .filter((p) => p.status === targetStatus)
      .reduce((s, p) => s + Number(p.netPayable || 0), 0);

  const draftPendingCount = payrolls.filter((p) =>
    ["Draft", "Pending Approval"].includes(p.status)
  ).length;
  const approvedCount = payrolls.filter((p) => p.status === "Approved").length;
  const paidCount = payrolls.filter((p) => p.status === "Paid").length;

  const draftAmount = sumByStatus("Draft");
  const pendingApprovalAmount = sumByStatus("Pending Approval");
  const approvedAmount = sumByStatus("Approved");
  const paidAmount = sumByStatus("Paid");
  const rejectedAmount = sumByStatus("Rejected");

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

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard label="Total Payroll Records" value={payrolls.length} />
        <KpiCard label="Draft / Pending" value={draftPendingCount} />
        <KpiCard label="Approved (Ready to Pay)" value={approvedCount} />
        <KpiCard label="Paid" value={paidCount} />
        <KpiCard label="Approved Payable Amount" value={`₹${approvedAmount.toLocaleString("en-IN")}`} />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs shadow-2xs">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Status Amount Breakdown:</span>
        <span>Draft Amount: <strong className="font-mono text-slate-800">₹{draftAmount.toLocaleString("en-IN")}</strong></span>
        <span>Pending Approval Amount: <strong className="font-mono text-amber-700">₹{pendingApprovalAmount.toLocaleString("en-IN")}</strong></span>
        <span>Approved Amount: <strong className="font-mono text-emerald-700">₹{approvedAmount.toLocaleString("en-IN")}</strong></span>
        <span>Paid Amount: <strong className="font-mono text-sky-700">₹{paidAmount.toLocaleString("en-IN")}</strong></span>
        <span>Rejected Amount: <strong className="font-mono text-rose-700">₹{rejectedAmount.toLocaleString("en-IN")}</strong></span>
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
            <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d.name}>{d.name}</option>
              ))}
            </select>
            <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(canPay || canApprove) && (
              <button
                type="button"
                disabled={reconciling}
                onClick={handleReconcile}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={13} className={reconciling ? "animate-spin" : ""} />
                {reconciling ? "Reconciling..." : "Reconcile Payments"}
              </button>
            )}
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
            <table className="w-full min-w-[1850px] text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10.5px]">
                <tr>
                  <th className="py-2.5 px-3 whitespace-nowrap">Employee</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Dept / Desig</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Monthly Salary</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Cal. Days</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Present</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Absent</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Appr. Leave</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Half-Day</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">Holidays</th>
                  <th className="py-2.5 px-3 text-center whitespace-nowrap">OT Hrs</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">OT Amt</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Bonus</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Gross Earn.</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">LOP Ded.</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Half-Day Ded.</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Other Ded.</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Total Adv.</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Recovery Mode</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Prev. Recovery</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Curr. Adv Ded.</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Rem. Adv</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Net Payable</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrolls.map((p) => {
                  const att = p.attendanceSummary || {};
                  const earn = p.earnings || {};
                  const ded = p.deductionsBreakdown || {};
                  const adv = p.advanceSummary || {};
                  const halfDed = Number(ded.halfDayDeduction ?? 0);
                  const absentDed = Number(ded.absentLopDeduction ?? ded.lopDeduction ?? 0);
                  const otherDed = Number(ded.otherDeductions ?? ded.structureDeductions ?? 0);
                  const monthlySalary = Number(p.salarySnapshot?.grossSalary ?? 0);
                  const grossEarned = Number(earn.grossEarned ?? 0);
                  const bonusAmt = Number(earn.bonusAmount ?? 0);
                  const totalAdvAmt = Number(adv.totalAdvanceAmount ?? adv.previousAdvanceBalance ?? 0);
                  const prevRecoveredAmt = Number(adv.previousRecoveredAmount ?? 0);
                  const recModes = Array.isArray(adv.recoveryModes) && adv.recoveryModes.length > 0
                    ? adv.recoveryModes.join(", ")
                    : "—";
                  const prevAdv = Number(adv.previousAdvanceBalance ?? 0);
                  const currAdv = Number(adv.currentAdvanceDeduction ?? ded.advanceDeduction ?? 0);
                  const remAdv = Number(adv.remainingAdvanceBalance ?? Math.max(0, prevAdv - currAdv));
                  return (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      <div>{p.employeeSnapshot?.fullName}</div>
                      <div className="font-mono text-[10.5px] text-slate-500">{p.employeeSnapshot?.employeeCode}</div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{p.employeeSnapshot?.departmentName || "—"}</div>
                      <div className="text-[10.5px] text-slate-500">{p.employeeSnapshot?.designation || "—"}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">₹{monthlySalary.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">{att.totalPeriodDays ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-emerald-700 font-bold">{att.presentDays ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-rose-700">{att.absentDays ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-sky-700">{att.paidLeaveDays ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-amber-700">{att.halfDayCount ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">{att.holidayDays ?? 0}</td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">{att.approvedOvertimeHours ?? 0}h</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-700 whitespace-nowrap">₹{Number(earn.overtimeAmount || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">₹{bonusAmt.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums whitespace-nowrap">₹{grossEarned.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700 whitespace-nowrap">₹{absentDed.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">₹{halfDed.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">₹{otherDed.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">₹{totalAdvAmt.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-[11px] font-semibold text-slate-700">{recModes}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">₹{prevRecoveredAmt.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700 font-bold whitespace-nowrap">₹{currAdv.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">₹{remAdv.toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-700 tabular-nums whitespace-nowrap">₹{Number(p.netPayable || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap"><StatusBadge status={p.status} /></td>
                    <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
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
                        <button type="button" onClick={() => openPayModal(p)} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer">
                          <CreditCard size={12} /> Pay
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
              <div>
                <label className="text-[11px] font-bold text-slate-500">Standard Hours / Day</label>
                <input type="number" step="0.5" min="1" max="24" value={cfgForm.standardHoursPerDay} onChange={(e) => setCfgForm({ ...cfgForm, standardHoursPerDay: Number(e.target.value) })} className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-semibold" />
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
          <form onSubmit={handleRecordPayment} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">Record Salary Payment</h3>
              <button type="button" onClick={closePayModal} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <div>Employee: <strong>{payModal.employeeSnapshot?.fullName} ({payModal.employeeSnapshot?.employeeCode})</strong></div>
              <div>Payroll Month: <strong className="font-mono">{payModal.periodKey}</strong></div>
              <div>Net Payable: <strong className="font-mono text-emerald-700">₹{Number(payModal.netPayable || 0).toLocaleString("en-IN")}</strong></div>
            </div>

            {payError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                {payError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">Confirm Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={payForm.amountPaid}
                  onChange={(e) => setPayForm({ ...payForm, amountPaid: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Payment Date</label>
                <input type="date" required value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600">Payment Mode</label>
                <select value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold">
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="NEFT/RTGS">NEFT/RTGS</option>
                  <option value="IMPS">IMPS</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600">Transaction ID / Ref</label>
                <input required placeholder="UTR / Ref No." value={payForm.transactionRef} onChange={(e) => setPayForm({ ...payForm, transactionRef: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                <Upload size={12} /> Payment Screenshot (JPG, PNG, WEBP — max 5 MB)
              </label>
              <input
                type="file"
                required
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handlePayFileChange}
                className="w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 file:font-bold"
              />
              {payPreviewUrl && (
                <img
                  src={payPreviewUrl}
                  alt="Payment screenshot preview"
                  className="mt-2 max-h-36 rounded-xl border border-slate-200 object-contain"
                />
              )}
            </div>

            <input placeholder="Remarks (optional)" value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closePayModal} disabled={paySubmitting} className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={paySubmitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer disabled:opacity-50">
                {paySubmitting ? "Uploading & Saving..." : "Confirm Payment"}
              </button>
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
              <div>Gross Salary: <strong>₹{detailItem.salarySnapshot?.grossSalary ?? detailItem.earnings?.grossEarned ?? 0}</strong></div>
              <div>Basic Earned: <strong>₹{detailItem.earnings?.basicEarned ?? 0}</strong></div>
              <div>HRA Earned: <strong>₹{detailItem.earnings?.hraEarned ?? 0}</strong></div>
              <div>Allowances Earned: <strong>₹{detailItem.earnings?.allowancesEarned ?? 0}</strong></div>
              <div>Other Earnings: <strong>₹{detailItem.earnings?.otherEarningsEarned ?? 0}</strong></div>
              <div>Gross Earned: <strong>₹{detailItem.earnings?.grossEarned ?? 0}</strong></div>
              <div>OT ({detailItem.attendanceSummary?.approvedOvertimeHours || 0}h): <strong>₹{detailItem.earnings?.overtimeAmount || 0}</strong></div>
              <div>Bonus: <strong className="text-emerald-700">₹{detailItem.earnings?.bonusAmount ?? 0}</strong></div>
              <div>Half-Day Ded.: <strong className="text-amber-700">₹{detailItem.deductionsBreakdown?.halfDayDeduction ?? 0}</strong></div>
              <div>Absent / LOP Ded.: <strong className="text-rose-700">₹{detailItem.deductionsBreakdown?.absentLopDeduction ?? detailItem.deductionsBreakdown?.lopDeduction ?? 0}</strong></div>
              <div>Other Ded.: <strong>₹{detailItem.deductionsBreakdown?.otherDeductions ?? detailItem.deductionsBreakdown?.structureDeductions ?? 0}</strong></div>
              <div>Total Advance: <strong>₹{detailItem.advanceSummary?.totalAdvanceAmount ?? detailItem.advanceSummary?.previousAdvanceBalance ?? 0}</strong></div>
              <div>Recovery Mode: <strong>{(detailItem.advanceSummary?.recoveryModes || []).join(", ") || "—"}</strong></div>
              <div>Prev. Recovery: <strong>₹{detailItem.advanceSummary?.previousRecoveredAmount ?? 0}</strong></div>
              <div>Curr. Advance Ded.: <strong className="text-rose-700">₹{detailItem.advanceSummary?.currentAdvanceDeduction ?? detailItem.deductionsBreakdown?.advanceDeduction ?? 0}</strong></div>
              <div>Remaining Advance: <strong>₹{detailItem.advanceSummary?.remainingAdvanceBalance ?? 0}</strong></div>
              <div>Total Ded.: <strong className="text-rose-700">₹{detailItem.deductionsBreakdown?.totalDeductions ?? 0}</strong></div>
              <div>Net Payable: <strong className="text-emerald-700">₹{detailItem.netPayable}</strong></div>
              <div>Status: <strong>{detailItem.status}</strong></div>
            </div>
            {Array.isArray(detailItem.bonusBreakdown) && detailItem.bonusBreakdown.length > 0 && (
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                <div className="text-[10px] font-black uppercase text-emerald-800">Bonus Breakdown</div>
                {detailItem.bonusBreakdown.map((b, i) => (
                  <div key={i} className="flex justify-between text-[11px]">
                    <span>{b.bonusCode} — {b.reason} ({b.bonusType})</span>
                    <strong className="font-mono">₹{Number(b.amount || 0).toLocaleString("en-IN")}</strong>
                  </div>
                ))}
              </div>
            )}
            {detailItem.paymentId && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div>
                  Paid <strong>₹{Number(detailItem.paymentId.amountPaid || 0).toLocaleString("en-IN")}</strong> on <strong>{detailItem.paymentId.paymentDate}</strong> via <strong>{detailItem.paymentId.paymentMode}</strong> (Ref: <span className="font-mono">{detailItem.paymentId.transactionRef}</span>)
                </div>
                {detailItem.paymentId.remarks && (
                  <div className="text-slate-600">Remarks: {detailItem.paymentId.remarks}</div>
                )}
                {detailItem.paymentId.paymentScreenshotFileId ? (
                  <div className="space-y-1.5">
                    {detailProofUrl && (
                      <img src={detailProofUrl} alt="Payment proof" className="max-h-36 rounded-lg border border-emerald-200 object-contain bg-white" />
                    )}
                    <button
                      type="button"
                      onClick={() => hrmsApi.openPrivateFile(detailItem.paymentId.paymentScreenshotFileId, `payment-${detailItem.paymentId.transactionRef}`)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      View Screenshot
                    </button>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500">No screenshot attached (historical record).</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
