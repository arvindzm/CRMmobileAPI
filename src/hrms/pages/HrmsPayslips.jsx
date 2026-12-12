import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { jsPDF } from "jspdf";
import { Download, Printer, Eye, X, FileText } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const getPayslipDeductions = (slip) => {
  const ded = slip?.deductionsBreakdown || {};
  const structureDeductions = Number(ded.structureDeductions ?? 0);
  const halfDayDeduction = Number(ded.halfDayDeduction ?? 0);
  const absentLopDeduction = Number(ded.absentLopDeduction ?? ded.lopDeduction ?? 0);
  const otherDeductions = Number(ded.otherDeductions ?? structureDeductions);
  const totalDeductions = Number(
    ded.totalDeductions ?? Math.round((structureDeductions + Number(ded.lopDeduction ?? 0)) * 100) / 100
  );
  return {
    structureDeductions,
    halfDayDeduction,
    absentLopDeduction,
    otherDeductions,
    totalDeductions,
  };
};

export default function HrmsPayslips({ selfService = false }) {
  const { me } = useOutletContext() || {};
  const perms = me?.permissions || [];
  const canViewAll =
    !selfService &&
    (me?.hrmsRole === "hr_super_admin" ||
      perms.includes("hrms_payroll_view") ||
      perms.includes("hrms_payroll_approve"));

  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [month, setMonth] = useState("all");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [activeSlip, setActiveSlip] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [pRes, eRes] = await Promise.all([
        hrmsApi.listPayslips({
          month,
          year,
          ...(canViewAll && employeeFilter ? { employeeId: employeeFilter } : {}),
        }),
        canViewAll ? hrmsApi.listEmployees({ limit: 100 }) : Promise.resolve({ data: [] }),
      ]);
      setItems(pRes.data || []);
      if (canViewAll) setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load payslips." });
    } finally {
      setLoading(false);
    }
  }, [month, year, canViewAll, employeeFilter]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const openSlip = async (id) => {
    try {
      const res = await hrmsApi.getPayslip(id);
      setActiveSlip(res.data);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Unable to open payslip." });
    }
  };

  const downloadPdf = (slip) => {
    const doc = new jsPDF();
    const emp = slip.employeeSnapshot || {};
    const att = slip.attendanceSummary || {};
    const earn = slip.earnings || {};
    const ded = getPayslipDeductions(slip);

    doc.setFontSize(16);
    doc.text("PAYSLIP", 14, 18);
    doc.setFontSize(10);
    doc.text(`Period: ${slip.periodKey}   |   Status: ${slip.status}`, 14, 26);
    doc.text(`Employee: ${emp.fullName} (${emp.employeeCode})`, 14, 34);
    doc.text(`Department: ${emp.departmentName || "-"}   |   Designation: ${emp.designation || "-"}`, 14, 40);
    doc.text(`Payable Days: ${att.payableDays}   |   Paid Days: ${att.paidDays}   |   LOP Days: ${att.lopDays}`, 14, 48);

    doc.text("Earnings", 14, 60);
    doc.text(`Basic Earned: Rs. ${earn.basicEarned ?? 0}`, 14, 67);
    doc.text(`HRA Earned: Rs. ${earn.hraEarned ?? 0}`, 14, 73);
    doc.text(`Allowances Earned: Rs. ${earn.allowancesEarned ?? 0}`, 14, 79);
    doc.text(`Other Earnings: Rs. ${earn.otherEarningsEarned ?? 0}`, 14, 85);
    doc.text(`Overtime (${att.approvedOvertimeHours ?? 0}h): Rs. ${earn.overtimeAmount ?? 0}`, 14, 91);
    doc.text(`Gross Earned: Rs. ${earn.grossEarned ?? 0}`, 14, 98);

    doc.text("Deductions", 14, 110);
    doc.text(`Structure Deductions: Rs. ${ded.structureDeductions}`, 14, 117);
    doc.text(`Half-Day Deduction: Rs. ${ded.halfDayDeduction}`, 14, 123);
    doc.text(`Absent / LOP Deduction: Rs. ${ded.absentLopDeduction}`, 14, 129);
    doc.text(`Other Deductions: Rs. ${ded.otherDeductions}`, 14, 135);
    doc.text(`Total Deductions: Rs. ${ded.totalDeductions}`, 14, 141);

    doc.setFontSize(12);
    doc.text(`Net Payable Salary: Rs. ${slip.netPayable ?? 0}`, 14, 154);

    if (slip.status === "Paid" && slip.paymentId) {
      doc.setFontSize(10);
      doc.text(
        `Paid: Rs. ${slip.paymentId.amountPaid ?? slip.netPayable ?? 0} on ${slip.paymentId.paymentDate || "-"} | Mode: ${slip.paymentId.paymentMode || "-"} | Ref: ${slip.paymentId.transactionRef || "-"}`,
        14,
        164
      );
    }

    doc.save(`Payslip_${emp.employeeCode || "EMP"}_${slip.periodKey}.pdf`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <FileText size={16} className="text-[#5A0000]" /> Employee Payslips
          </h2>
          <p className="text-[11px] text-slate-500">
            Generated strictly from finalized (Approved / Paid) payroll snapshots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canViewAll && (
            <select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Employees</option>
              {employees.map((e) => (
                <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>
              ))}
            </select>
          )}
          <select value={month} onChange={(e) => setMonth(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
            <option value="all">All Months</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Month {m}</option>)}
          </select>
          <input type="number" value={year} onChange={(e) => setYear(e.target.value)} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading payslips..." />
      ) : items.length === 0 ? (
        <EmptyState text="No finalized payslips available." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Period</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Paid / LOP</th>
                <th className="py-2.5 px-3">Net Salary</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Payslip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{s.periodKey}</td>
                  <td className="py-2.5 px-3 font-bold">{s.employeeSnapshot?.fullName} <span className="font-mono text-slate-500">({s.employeeSnapshot?.employeeCode})</span></td>
                  <td className="py-2.5 px-3">{s.employeeSnapshot?.departmentName || "—"}</td>
                  <td className="py-2.5 px-3 font-mono">{s.attendanceSummary?.paidDays} / {s.attendanceSummary?.lopDays}</td>
                  <td className="py-2.5 px-3 font-mono font-black text-emerald-700">₹{Number(s.netPayable).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={s.status} /></td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button type="button" onClick={() => openSlip(s._id)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="View Payslip"><Eye size={13} /></button>
                    <button type="button" onClick={() => downloadPdf(s)} className="p-1.5 rounded-lg bg-[#5A0000] text-white cursor-pointer" title="Download PDF"><Download size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeSlip && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl p-6 space-y-4 shadow-xl text-xs">
            <div className="flex items-start justify-between border-b pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">Payslip — {activeSlip.periodKey}</h3>
                <p className="text-slate-500">{activeSlip.employeeSnapshot?.fullName} ({activeSlip.employeeSnapshot?.employeeCode}) • {activeSlip.employeeSnapshot?.designation || "Staff"}</p>
              </div>
              <button type="button" onClick={() => setActiveSlip(null)} className="print:hidden text-slate-400 cursor-pointer"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>Department: <strong>{activeSlip.employeeSnapshot?.departmentName || "—"}</strong></div>
              <div>Paid Days: <strong>{activeSlip.attendanceSummary?.paidDays}</strong></div>
              <div>LOP Days: <strong>{activeSlip.attendanceSummary?.lopDays}</strong></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                <h4 className="font-black text-slate-800">Earnings</h4>
                <div className="flex justify-between"><span>Basic Earned</span><strong>₹{activeSlip.earnings?.basicEarned}</strong></div>
                <div className="flex justify-between"><span>HRA Earned</span><strong>₹{activeSlip.earnings?.hraEarned}</strong></div>
                <div className="flex justify-between"><span>Allowances</span><strong>₹{activeSlip.earnings?.allowancesEarned}</strong></div>
                <div className="flex justify-between"><span>Other Earnings</span><strong>₹{activeSlip.earnings?.otherEarningsEarned}</strong></div>
                <div className="flex justify-between"><span>Overtime ({activeSlip.attendanceSummary?.approvedOvertimeHours}h)</span><strong>₹{activeSlip.earnings?.overtimeAmount}</strong></div>
                <div className="flex justify-between border-t pt-1 font-black"><span>Gross Earned</span><span>₹{activeSlip.earnings?.grossEarned}</span></div>
              </div>
              <div className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                <h4 className="font-black text-slate-800">Deductions &amp; Net</h4>
                {(() => {
                  const ded = getPayslipDeductions(activeSlip);
                  return (
                    <>
                      <div className="flex justify-between"><span>Structure Deductions</span><strong>₹{ded.structureDeductions}</strong></div>
                      <div className="flex justify-between"><span>Half-Day Deduction</span><strong className="text-amber-700">₹{ded.halfDayDeduction}</strong></div>
                      <div className="flex justify-between"><span>Absent / LOP Deduction</span><strong className="text-rose-700">₹{ded.absentLopDeduction}</strong></div>
                      <div className="flex justify-between"><span>Other Deductions</span><strong>₹{ded.otherDeductions}</strong></div>
                      <div className="flex justify-between border-t pt-1 font-bold text-rose-700"><span>Total Deductions</span><span>₹{ded.totalDeductions}</span></div>
                      <div className="flex justify-between border-t pt-1 font-black text-emerald-700 text-sm"><span>Net Payable</span><span>₹{activeSlip.netPayable}</span></div>
                    </>
                  );
                })()}
              </div>
            </div>

            {activeSlip.status === "Paid" && activeSlip.paymentId && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>Amount Paid: <strong className="font-mono">₹{Number(activeSlip.paymentId.amountPaid ?? activeSlip.netPayable ?? 0).toLocaleString("en-IN")}</strong></div>
                <div>Date: <strong className="font-mono">{activeSlip.paymentId.paymentDate || "—"}</strong></div>
                <div>Mode: <strong>{activeSlip.paymentId.paymentMode || "—"}</strong></div>
                <div>Ref: <strong className="font-mono">{activeSlip.paymentId.transactionRef || "—"}</strong></div>
              </div>
            )}

            <div className="print:hidden flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-bold cursor-pointer"><Printer size={13} /> Print</button>
              <button type="button" onClick={() => downloadPdf(activeSlip)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A0000] text-white font-bold cursor-pointer"><Download size={13} /> Download PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
