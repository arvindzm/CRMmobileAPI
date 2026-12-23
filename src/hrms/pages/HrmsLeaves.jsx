import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Check, X as XIcon, Ban, Upload, FileText, PlaneTakeoff, CheckCircle2, Clock, Bell, AlertTriangle } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  ConfirmDialog,
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

export default function HrmsLeaves() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_leave_create", "hrms_leave_manage");
  const canEdit = hasHrmsAction(me, "hrms_leave_edit", "hrms_leave_manage");
  const canApprove = hasHrmsAction(me, "hrms_leave_approve");
  const canCancel = hasHrmsAction(me, "hrms_leave_approve", "hrms_leave_manage");

  const [tab, setTab] = useState("applications");
  const [applications, setApplications] = useState([]);
  const [balances, setBalances] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState({ employeeId: "", leaveTypeId: "", status: "All", fromDate: "", toDate: "" });
  const currentFyStart = (() => {
    const d = new Date();
    return d.getMonth() + 1 >= 4 ? d.getFullYear() : d.getFullYear() - 1;
  })();
  const [balYear, setBalYear] = useState(currentFyStart);
  const [accruing, setAccruing] = useState(false);
  const [hrPendingCount, setHrPendingCount] = useState(null);
  const [hrNotifications, setHrNotifications] = useState([]);
  const [reviewModal, setReviewModal] = useState({
    open: false,
    app: null,
    decision: "Approved",
    remarks: "",
    payrollWarning: "",
    submitting: false,
  });

  const [applyModal, setApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({
    employeeId: "",
    leaveTypeId: "",
    fromDate: "",
    toDate: "",
    isHalfDay: false,
    reason: "",
    documentFileId: "",
  });

  const [typeModal, setTypeModal] = useState(false);
  const [typeForm, setTypeForm] = useState({ code: "", name: "", monthlyCredit: "1", defaultAnnualQuota: "12", isPaid: true });

  const [balModal, setBalModal] = useState(false);
  const [balForm, setBalForm] = useState({ employeeId: "", leaveTypeId: "", year: currentFyStart, openingBalance: "0", credited: "1" });
  const [confirmCancel, setConfirmCancel] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [appRes, balRes, ltRes, empRes, holRes] = await Promise.all([
        hrmsApi.listLeaves({
          employeeId: filters.employeeId || undefined,
          status: filters.status,
          fromDate: filters.fromDate || undefined,
          toDate: filters.toDate || undefined,
        }),
        hrmsApi.listLeaveBalances({ year: balYear, employeeId: filters.employeeId || undefined }),
        hrmsApi.listLeaveTypes(),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
        hrmsApi.listHolidays({ year: balYear, activeOnly: "true" }),
      ]);
      setApplications(appRes.data || []);
      setHrPendingCount(appRes.pendingCount ?? null);
      setHrNotifications(appRes.hrNotifications || []);
      setBalances(balRes.data || []);
      setLeaveTypes(ltRes.data || []);
      setEmployees(empRes.data || []);
      setHolidays(holRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load leave data." });
    } finally {
      setLoading(false);
    }
  }, [filters, balYear]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUploadDoc = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("entityType", "HrmsLeaveApplication");
    fd.append("category", "LeaveDocument");
    try {
      const res = await hrmsApi.uploadPrivateFile(fd);
      setApplyForm((p) => ({ ...p, documentFileId: res.data?.id || "" }));
      setFeedback({ type: "success", text: "Supporting document uploaded." });
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Upload failed." });
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.applyLeave(applyForm);
      setFeedback({ type: "success", text: "Leave application submitted." });
      setApplyModal(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Leave application failed." });
    }
  };

  const openReviewModal = (app, decision) => {
    setReviewModal({
      open: true,
      app,
      decision,
      remarks: "",
      payrollWarning: "",
      submitting: false,
    });
  };

  const submitReview = async (confirmWithFinalizedPayroll = false) => {
    if (!reviewModal.app || reviewModal.submitting) return;
    if (reviewModal.decision === "Rejected" && !reviewModal.remarks.trim()) {
      setFeedback({ type: "error", text: "Rejection remarks are required." });
      return;
    }
    try {
      setReviewModal((p) => ({ ...p, submitting: true }));
      const res = await hrmsApi.reviewLeave(reviewModal.app._id, {
        decision: reviewModal.decision,
        reviewRemarks: reviewModal.remarks.trim(),
        ...(confirmWithFinalizedPayroll ? { confirmWithFinalizedPayroll: true } : {}),
      });
      setReviewModal({ open: false, app: null, decision: "Approved", remarks: "", payrollWarning: "", submitting: false });
      setFeedback({
        type: "success",
        text: res.finalizedPayrollWarning
          ? `Leave approved (Note: finalized payroll for that period was not modified).`
          : `Leave ${reviewModal.decision.toLowerCase()}.`,
      });
      loadAll();
    } catch (err) {
      if (err?.response?.status === 409 && err?.response?.data?.finalizedPayrollWarning) {
        setReviewModal((p) => ({
          ...p,
          submitting: false,
          payrollWarning: err.response.data.message || "Payroll is already finalized for this period.",
        }));
        return;
      }
      setReviewModal((p) => ({ ...p, submitting: false }));
      setFeedback({ type: "error", text: err.response?.data?.message || "Review failed." });
    }
  };

  const executeCancel = async () => {
    if (!confirmCancel) return;
    try {
      await hrmsApi.cancelLeave(confirmCancel._id);
      setFeedback({ type: "success", text: "Leave cancelled." });
      setConfirmCancel(null);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Cancel failed." });
      setConfirmCancel(null);
    }
  };

  const handleRequestCancel = async (id) => {
    try {
      await hrmsApi.requestLeaveCancel(id, { reason: "Requested by employee/HR" });
      setFeedback({ type: "success", text: "Cancellation requested." });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Request failed." });
    }
  };

  const handleSaveType = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.createLeaveType({
        ...typeForm,
        monthlyCredit: Number(typeForm.monthlyCredit || 0),
        defaultAnnualQuota: Number(typeForm.defaultAnnualQuota || 0),
      });
      setFeedback({ type: "success", text: "Leave type created." });
      setTypeModal(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to save leave type." });
    }
  };

  const handleRunAccrual = async () => {
    try {
      setAccruing(true);
      const res = await hrmsApi.triggerLeaveAccrual();
      setFeedback({ type: "success", text: res.message || "Monthly accrual completed." });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to run monthly accrual." });
    } finally {
      setAccruing(false);
    }
  };

  const handleSaveBalance = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.upsertLeaveBalance({
        ...balForm,
        openingBalance: Number(balForm.openingBalance || 0),
        credited: Number(balForm.credited || 0),
      });
      setFeedback({ type: "success", text: "Leave balance updated." });
      setBalModal(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to update balance." });
    }
  };

  const displayedApplications = filters.leaveTypeId
    ? applications.filter((a) => String(a.leaveTypeId?._id || a.leaveTypeId) === String(filters.leaveTypeId))
    : applications;
  const pendingCount = hrPendingCount ?? applications.filter((a) => a.status === "Pending").length;
  const approvedCount = applications.filter((a) => a.status === "Approved").length;

  return (
    <div className="space-y-4">
      {hrNotifications.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-black text-amber-900">
            <Bell size={14} className="text-amber-600" />
            New Leave Request Notifications ({hrNotifications.length})
          </div>
          <div className="space-y-1">
            {hrNotifications.slice(0, 4).map((n) => (
              <div key={n._id} className="text-[11px] text-amber-900 font-medium">
                • <strong>{n.title}:</strong> {n.message}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <KpiCard label="Pending Applications" value={pendingCount} icon={Clock} tone="bg-amber-50 text-amber-700" />
        <KpiCard label="Approved Leaves" value={approvedCount} icon={CheckCircle2} tone="bg-emerald-50 text-emerald-700" />
        <KpiCard label="Leave Types" value={leaveTypes.length} icon={PlaneTakeoff} tone="bg-blue-50 text-blue-700" />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setTab("applications")} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "applications" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
              Applications ({applications.length})
            </button>
            <button type="button" onClick={() => setTab("balances")} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "balances" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
              Balances ({balances.length})
            </button>
            <button type="button" onClick={() => setTab("types")} className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "types" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
              Leave Types ({leaveTypes.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {tab === "applications" && canCreate && (
              <button type="button" onClick={() => setApplyModal(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
                <Plus size={14} /> Apply Leave
              </button>
            )}
            {tab === "balances" && canEdit && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={accruing}
                  onClick={handleRunAccrual}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#5A0000]/30 text-[#5A0000] bg-white hover:bg-[#5A0000]/5 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {accruing ? "Syncing..." : "Run Monthly Accrual"}
                </button>
                <button type="button" onClick={() => setBalModal(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
                  <Plus size={14} /> Set Balance
                </button>
              </div>
            )}
            {tab === "types" && canCreate && (
              <button type="button" onClick={() => setTypeModal(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
                <Plus size={14} /> Add Leave Type
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select value={filters.employeeId} onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
            <option value="">All Employees</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
          </select>
          {tab === "applications" && (
            <>
              <select value={filters.leaveTypeId} onChange={(e) => setFilters({ ...filters, leaveTypeId: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">All Leave Types</option>
                {leaveTypes.map((lt) => <option key={lt._id} value={lt._id}>{lt.name}</option>)}
              </select>
              <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <input type="date" value={filters.fromDate} onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="date" value={filters.toDate} onChange={(e) => setFilters({ ...filters, toDate: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
            </>
          )}
          {tab === "balances" && (
            <input type="number" value={balYear} onChange={(e) => setBalYear(Number(e.target.value))} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
        </div>

        {holidays.length > 0 && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-900">
            Configured Holidays ({balYear}): {holidays.slice(0, 6).map((h) => `${h.date} (${h.name})`).join(" • ")}
          </div>
        )}

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading leave records..." />
        ) : tab === "applications" ? (
          displayedApplications.length === 0 ? <EmptyState text="No leave applications found." /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Employee &amp; Dept</th>
                    <th className="py-2.5 px-3">Type / Balance</th>
                    <th className="py-2.5 px-3">Dates</th>
                    <th className="py-2.5 px-3">Days</th>
                    <th className="py-2.5 px-3">Reason &amp; Remarks</th>
                    <th className="py-2.5 px-3">Applied / Reviewed</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedApplications.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{a.employeeId?.fullName || "—"} <span className="font-mono text-slate-500">({a.employeeId?.employeeCode})</span></div>
                        <div className="text-[11px] text-slate-500">{a.departmentUserType || "—"}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">{a.leaveTypeId?.name || "—"}</div>
                        <div className="text-[11px] text-slate-500">Bal: {a.availableBalance ?? "—"}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">{a.fromDate} → {a.toDate}</td>
                      <td className="py-2.5 px-3 font-bold">{a.totalDays}</td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[210px]">
                        <div>{a.reason}</div>
                        {a.reviewRemarks && (
                          <div className="mt-1 text-[11px] font-semibold text-slate-700">
                            HR: {a.reviewRemarks}
                          </div>
                        )}
                        {a.documentFileId && (
                          <button type="button" onClick={() => hrmsApi.openPrivateFile(a.documentFileId, "leave-doc")} className="ml-2 inline-flex items-center gap-0.5 text-[11px] text-[#5A0000] underline cursor-pointer">
                            <FileText size={11} /> Doc
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-500">
                        <div>{a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-GB") : "—"}</div>
                        {a.reviewedAt && (
                          <div>
                            {a.reviewedBy?.name || "HR"} • {new Date(a.reviewedAt).toLocaleDateString("en-GB")}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge status={a.status} />
                        {a.cancellationRequested && a.status === "Approved" && (
                          <span className="ml-1 text-[10px] font-bold text-amber-700">(Cancel Req)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1">
                        {a.status === "Pending" && canApprove && (
                          <>
                            <button type="button" onClick={() => openReviewModal(a, "Approved")} className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 cursor-pointer" title="Approve"><Check size={13} /></button>
                            <button type="button" onClick={() => openReviewModal(a, "Rejected")} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Reject"><XIcon size={13} /></button>
                          </>
                        )}
                        {a.status === "Approved" && !a.cancellationRequested && canEdit && (
                          <button type="button" onClick={() => handleRequestCancel(a._id)} className="px-2 py-1 rounded bg-amber-50 text-amber-800 text-[10px] font-bold cursor-pointer">Req Cancel</button>
                        )}
                        {["Pending", "Approved"].includes(a.status) && canCancel && (
                          <button type="button" onClick={() => setConfirmCancel(a)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="Cancel Leave"><Ban size={13} /></button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === "balances" ? (
          balances.length === 0 ? <EmptyState text={`No leave balances configured for FY ${balYear}-${String((balYear + 1) % 100).padStart(2, "0")}.`} /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Leave Type</th>
                    <th className="py-2.5 px-3">FY</th>
                    <th className="py-2.5 px-3">Monthly</th>
                    <th className="py-2.5 px-3">Months</th>
                    <th className="py-2.5 px-3">Opening</th>
                    <th className="py-2.5 px-3">Credited</th>
                    <th className="py-2.5 px-3">Used</th>
                    <th className="py-2.5 px-3">Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {balances.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold">{b.employeeId?.fullName || "—"} ({b.employeeId?.employeeCode})</td>
                      <td className="py-2.5 px-3">{b.leaveTypeId?.name || "—"}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-600">FY {b.fyLabel || `${b.year}-${String((b.year + 1) % 100).padStart(2, "0")}`}</td>
                      <td className="py-2.5 px-3">{b.leaveTypeId?.monthlyCredit ?? (b.leaveTypeId?.isPaid === false ? 2 : 1)}/mo</td>
                      <td className="py-2.5 px-3">{Array.isArray(b.creditedMonths) ? b.creditedMonths.length : 0}/12</td>
                      <td className="py-2.5 px-3">{b.openingBalance}</td>
                      <td className="py-2.5 px-3">{b.credited}</td>
                      <td className="py-2.5 px-3 text-rose-700 font-bold">{b.used}</td>
                      <td className="py-2.5 px-3 text-emerald-700 font-black">{b.remaining}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : leaveTypes.length === 0 ? <EmptyState text="No leave types configured." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Name</th>
                  <th className="py-2.5 px-3">Monthly Credit</th>
                  <th className="py-2.5 px-3">Max Annual (FY)</th>
                  <th className="py-2.5 px-3">Paid</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaveTypes.map((t) => (
                  <tr key={t._id}>
                    <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{t.code}</td>
                    <td className="py-2.5 px-3 font-bold">{t.name}</td>
                    <td className="py-2.5 px-3">{t.monthlyCredit ?? (t.isPaid === false ? 2 : 1)} / mo</td>
                    <td className="py-2.5 px-3">{t.defaultAnnualQuota} / FY</td>
                    <td className="py-2.5 px-3">{t.isPaid ? "Paid" : "Unpaid"}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={t.isActive ? "Active" : "Inactive"} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {applyModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleApplyLeave} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Apply Leave</h3>
              <button type="button" onClick={() => setApplyModal(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <select required value={applyForm.employeeId} onChange={(e) => setApplyForm({ ...applyForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <select required value={applyForm.leaveTypeId} onChange={(e) => setApplyForm({ ...applyForm, leaveTypeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Leave Type</option>
              {leaveTypes.filter((t) => t.isActive).map((t) => <option key={t._id} value={t._id}>{t.name} ({t.code})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={applyForm.fromDate} onChange={(e) => setApplyForm({ ...applyForm, fromDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="date" required value={applyForm.toDate} onChange={(e) => setApplyForm({ ...applyForm, toDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={applyForm.isHalfDay} onChange={(e) => setApplyForm({ ...applyForm, isHalfDay: e.target.checked })} /> Half-Day Leave
            </label>
            <textarea required rows={2} placeholder="Reason..." value={applyForm.reason} onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A0000] cursor-pointer">
              <Upload size={13} /> {applyForm.documentFileId ? "Document Attached" : "Attach Supporting Document (Optional)"}
              <input type="file" className="hidden" onChange={(e) => handleUploadDoc(e.target.files?.[0])} />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApplyModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Submit</button>
            </div>
          </form>
        </div>
      )}

      {typeModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSaveType} className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">New Leave Type</h3>
              <button type="button" onClick={() => setTypeModal(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <input required placeholder="Code (e.g. CL)" value={typeForm.code} onChange={(e) => setTypeForm({ ...typeForm, code: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <input required placeholder="Name (e.g. Casual Leave)" value={typeForm.name} onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" step="0.5" placeholder="Monthly Credit" value={typeForm.monthlyCredit} onChange={(e) => setTypeForm({ ...typeForm, monthlyCredit: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" min="0" placeholder="Max Annual (FY)" value={typeForm.defaultAnnualQuota} onChange={(e) => setTypeForm({ ...typeForm, defaultAnnualQuota: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={typeForm.isPaid}
                onChange={(e) =>
                  setTypeForm({
                    ...typeForm,
                    isPaid: e.target.checked,
                    monthlyCredit: e.target.checked ? "1" : "2",
                    defaultAnnualQuota: e.target.checked ? "12" : "24",
                  })
                }
              />
              Paid Leave (1/mo, 12/FY) — uncheck for Unpaid (2/mo, 24/FY)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setTypeModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}

      {balModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSaveBalance} className="bg-white rounded-2xl w-full max-w-sm p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Set Employee Leave Balance</h3>
              <button type="button" onClick={() => setBalModal(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <select required value={balForm.employeeId} onChange={(e) => setBalForm({ ...balForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <select required value={balForm.leaveTypeId} onChange={(e) => setBalForm({ ...balForm, leaveTypeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Leave Type</option>
              {leaveTypes.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" required placeholder="Year" value={balForm.year} onChange={(e) => setBalForm({ ...balForm, year: Number(e.target.value) })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" min="0" step="0.5" placeholder="Opening" value={balForm.openingBalance} onChange={(e) => setBalForm({ ...balForm, openingBalance: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" min="0" step="0.5" placeholder="Credited" value={balForm.credited} onChange={(e) => setBalForm({ ...balForm, credited: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBalModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Save Balance</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        title="Cancel Leave Application?"
        message={`Cancel leave for ${confirmCancel?.employeeId?.fullName} (${confirmCancel?.fromDate} to ${confirmCancel?.toDate})?`}
        confirmLabel="Cancel Leave"
        danger
        onCancel={() => setConfirmCancel(null)}
        onConfirm={executeCancel}
      />

      {/* HR Review / Finalized Payroll Confirmation Modal */}
      {reviewModal.open && reviewModal.app && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3.5 shadow-xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                {reviewModal.decision === "Approved" ? "Approve Leave Request" : "Reject Leave Request"}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal((p) => ({ ...p, open: false }))}
                className="text-slate-400 cursor-pointer"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
              <div className="font-bold text-slate-900">
                {reviewModal.app.employeeId?.fullName} ({reviewModal.app.employeeId?.employeeCode})
              </div>
              <div className="text-slate-500">
                {reviewModal.app.departmentUserType || "—"} • {reviewModal.app.leaveTypeId?.name}
              </div>
              <div className="font-mono text-slate-700">
                {reviewModal.app.fromDate} → {reviewModal.app.toDate} ({reviewModal.app.totalDays} day(s))
              </div>
              <div className="text-slate-600">Available Balance: <strong>{reviewModal.app.availableBalance ?? "—"}</strong></div>
              <div className="text-slate-600">Reason: {reviewModal.app.reason}</div>
            </div>

            {reviewModal.payrollWarning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 flex items-start gap-2">
                <AlertTriangle size={15} className="shrink-0 text-amber-600 mt-0.5" />
                <div className="font-semibold">{reviewModal.payrollWarning}</div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                HR Remarks {reviewModal.decision === "Rejected" ? "(Required)" : "(Optional)"}
              </label>
              <textarea
                rows={2}
                required={reviewModal.decision === "Rejected"}
                value={reviewModal.remarks}
                onChange={(e) => setReviewModal((p) => ({ ...p, remarks: e.target.value }))}
                placeholder={
                  reviewModal.decision === "Rejected"
                    ? "Enter rejection reason..."
                    : "Optional approval remarks..."
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={reviewModal.submitting}
                onClick={() => setReviewModal((p) => ({ ...p, open: false }))}
                className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              {reviewModal.payrollWarning ? (
                <button
                  type="button"
                  disabled={reviewModal.submitting}
                  onClick={() => submitReview(true)}
                  className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {reviewModal.submitting ? "Approving..." : "Confirm & Approve Anyway"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={reviewModal.submitting}
                  onClick={() => submitReview(false)}
                  className={`px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-50 ${
                    reviewModal.decision === "Approved" ? "bg-emerald-600" : "bg-rose-600"
                  }`}
                >
                  {reviewModal.submitting
                    ? "Processing..."
                    : reviewModal.decision === "Approved"
                    ? "Confirm Approve"
                    : "Confirm Reject"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
