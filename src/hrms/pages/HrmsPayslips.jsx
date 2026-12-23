import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { jsPDF } from "jspdf";
import { Download, Printer, Eye, X, FileText } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const formatPeriodLabel = (periodKey, month, year) => {
  if (typeof periodKey === "string" && /^\d{4}-\d{1,2}$/.test(periodKey.trim())) {
    const [yStr, mStr] = periodKey.trim().split("-");
    const mIdx = parseInt(mStr, 10) - 1;
    if (mIdx >= 0 && mIdx < 12) return `${MONTH_NAMES[mIdx]} ${yStr}`;
  }
  const mNum = Number(month);
  if (mNum >= 1 && mNum <= 12 && year) {
    return `${MONTH_NAMES[mNum - 1]} ${year}`;
  }
  return periodKey || "—";
};

const formatINR = (v) => `₹${Number(v || 0).toLocaleString("en-IN")}`;
const formatPdfRs = (v) => `Rs. ${Number(v || 0).toLocaleString("en-IN")}`;

const getPayslipDeductions = (slip) => {
  const ded = slip?.deductionsBreakdown || {};
  const adv = slip?.advanceSummary || {};
  const structureDeductions = Number(ded.structureDeductions ?? 0);
  const halfDayDeduction = Number(ded.halfDayDeduction ?? 0);
  const absentLopDeduction = Number(ded.absentLopDeduction ?? ded.lopDeduction ?? 0);
  const otherDeductions = Number(ded.otherDeductions ?? structureDeductions);
  const advanceDeduction = Number(
    ded.advanceDeduction ?? adv.currentAdvanceDeduction ?? 0
  );
  const totalDeductions = Number(
    ded.totalDeductions ??
      Math.round(
        (structureDeductions + Number(ded.lopDeduction ?? 0) + advanceDeduction) * 100
      ) / 100
  );
  return {
    structureDeductions,
    halfDayDeduction,
    absentLopDeduction,
    otherDeductions,
    advanceDeduction,
    totalDeductions,
  };
};

export default function HrmsPayslips({ selfService = false }) {
  const { me } = useOutletContext() || {};
  const canViewAll = !selfService && hasHrmsAction(me, "hrms_payslip_admin_view");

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
        canViewAll ? hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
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
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const emp = slip.employeeSnapshot || {};
    const att = slip.attendanceSummary || {};
    const earn = slip.earnings || {};
    const sal = slip.salarySnapshot || {};
    const adv = slip.advanceSummary || {};
    const bonuses = Array.isArray(slip.bonusBreakdown) ? slip.bonusBreakdown : [];
    const ded = getPayslipDeductions(slip);
    const periodLabel = formatPeriodLabel(slip.periodKey, slip.month, slip.year);
    const payrollRef = String(slip._id || "").slice(-8).toUpperCase() || "—";
    const payDate = slip.paymentId?.paymentDate || (slip.status === "Paid" ? "Recorded" : "Pending");
    const payMethod = slip.paymentId?.paymentMode || "—";

    const pageW = 210;
    const margin = 14;
    const contentW = pageW - margin * 2; // 182mm
    const blueDark = [59, 118, 168];
    const blueBar = [91, 146, 196];
    const grayHead = [122, 122, 122];
    const grayAccent = [154, 154, 154];
    const grayLight = [232, 236, 240];
    const graySummary = [217, 217, 217];

    // Header: Company Name + PAYSLIP
    let y = 18;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(...blueDark);
    doc.text("Adi Shakti", margin, y);
    doc.text("PAYSLIP", pageW - margin, y, { align: "right" });

    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text("HR Management & Payroll System", margin, y);
    y += 4;
    doc.text(`Period: ${periodLabel} (${slip.periodKey || "—"})`, margin, y);

    // Upper Two-Column Info Block
    y += 7;
    const leftW = 76;
    const rightX = margin + leftW + 10;
    const rightW = contentW - leftW - 10; // 96mm
    const colW = rightW / 3;

    // Left: EMPLOYEE INFORMATION bar
    doc.setFillColor(...blueBar);
    doc.rect(margin, y, leftW, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("EMPLOYEE INFORMATION", margin + 2.5, y + 4.5);

    // Right: 2x3 Grid Row 1 Headers
    const r1Headers = ["PAY DATE", "PAY TYPE", "PERIOD"];
    const r1Values = [payDate, "Monthly", periodLabel];
    r1Headers.forEach((h, i) => {
      const cx = rightX + i * colW;
      doc.setFillColor(...blueBar);
      doc.rect(cx, y, colW - 0.6, 6.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(h, cx + colW / 2, y + 4.5, { align: "center" });

      doc.setFillColor(...grayLight);
      doc.rect(cx, y + 6.5, colW - 0.6, 6.5, "F");
      doc.setTextColor(20, 20, 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(String(r1Values[i]).slice(0, 18), cx + colW / 2, y + 11, { align: "center" });
    });

    // Right: 2x3 Grid Row 2 Headers
    const r2Y = y + 14;
    const r2Headers = ["PAYROLL #", "PAID / LOP", "STATUS"];
    const r2Values = [payrollRef, `${att.paidDays ?? 0} / ${att.lopDays ?? 0}`, slip.status || "—"];
    r2Headers.forEach((h, i) => {
      const cx = rightX + i * colW;
      doc.setFillColor(...blueBar);
      doc.rect(cx, r2Y, colW - 0.6, 6.5, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(h, cx + colW / 2, r2Y + 4.5, { align: "center" });

      doc.setFillColor(...grayLight);
      doc.rect(cx, r2Y + 6.5, colW - 0.6, 6.5, "F");
      doc.setTextColor(20, 20, 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(String(r2Values[i]).slice(0, 18), cx + colW / 2, r2Y + 11, { align: "center" });
    });

    // Left: Employee details
    let empY = y + 11.5;
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    const nameLines = doc.splitTextToSize(emp.fullName || "Employee", leftW - 2);
    doc.text(nameLines, margin, empY);
    empY += nameLines.length * 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Employee ID: ${emp.employeeCode || "—"}`, margin, empY); empY += 4.5;
    doc.text(`Department: ${emp.departmentName || "—"}`, margin, empY); empY += 4.5;
    doc.text(`Designation: ${emp.designation || "Staff"}`, margin, empY); empY += 4.5;
    if (emp.siteName) {
      doc.text(`Site: ${emp.siteName}`, margin, empY);
      empY += 4.5;
    }

    // Payment method under grid
    const pmY = r2Y + 17;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Payment Method:", rightX, pmY);
    doc.setFont("helvetica", "normal");
    doc.text(payMethod, rightX + 28, pmY);

    y = Math.max(empY, pmY) + 5;

    // Attendance Summary Strip
    doc.setFillColor(...grayLight);
    doc.rect(margin, y, contentW, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `Attendance: Total ${att.payableDays ?? 0}d  |  Present ${att.presentDays ?? 0}  |  Absent ${att.absentDays ?? 0}  |  Paid Leave ${att.paidLeaveDays ?? 0}  |  Half-Day ${att.halfDayCount ?? 0}  |  Holidays ${att.holidayDays ?? 0}  |  OT ${att.approvedOvertimeHours ?? 0}h`,
      margin + 2.5,
      y + 4.7
    );
    y += 11;

    // Helper to draw table header & rows
    const drawTable = (title, cols, rows, totalLabel, totalVal) => {
      if (y > 245) {
        doc.addPage();
        y = 18;
      }
      const amtColW = 36;
      const midColW = 36;
      const labelColW = contentW - amtColW - midColW;

      // Header
      doc.setFillColor(...grayHead);
      doc.rect(margin, y, labelColW + midColW, 7, "F");
      doc.setFillColor(...grayAccent);
      doc.rect(margin + labelColW + midColW, y, amtColW, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(255, 255, 255);
      doc.text(title, margin + 2.5, y + 4.8);
      doc.text(cols[1], margin + labelColW + midColW - 2.5, y + 4.8, { align: "right" });
      doc.text(cols[2], pageW - margin - 2.5, y + 4.8, { align: "right" });
      y += 7;

      // Rows
      doc.setDrawColor(210, 214, 220);
      for (const row of rows) {
        if (y > 270) {
          doc.addPage();
          y = 18;
        }
        const wrapped = doc.splitTextToSize(row[0], labelColW - 5);
        const rowH = Math.max(6.2, wrapped.length * 4 + 2.2);
        doc.setFont("helvetica", row[3] ? "italic" : "normal");
        doc.setFontSize(row[3] ? 7.8 : 8.5);
        doc.setTextColor(row[3] ? 71 : 15, row[3] ? 85 : 23, row[3] ? 105 : 42);
        doc.text(wrapped, margin + (row[3] ? 5 : 2.5), y + 4.3);
        doc.setFont("helvetica", "normal");
        doc.text(String(row[1] ?? ""), margin + labelColW + midColW - 2.5, y + 4.3, { align: "right" });
        doc.text(String(row[2] ?? "-"), pageW - margin - 2.5, y + 4.3, { align: "right" });
        doc.line(margin, y + rowH, pageW - margin, y + rowH);
        y += rowH;
      }

      // Summary Row
      doc.setFillColor(...graySummary);
      doc.rect(margin, y, labelColW + midColW, 7.2, "F");
      doc.setFillColor(...grayAccent);
      doc.rect(margin + labelColW + midColW, y, amtColW, 7.2, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(totalLabel, margin + labelColW + midColW - 3, y + 5, { align: "right" });
      doc.setTextColor(255, 255, 255);
      doc.text(totalVal, pageW - margin - 2.5, y + 5, { align: "right" });
      y += 12;
    };

    const earningRows = [
      ["Basic Earned", `${att.paidDays ?? 0} / ${att.payableDays ?? 0} days`, formatPdfRs(earn.basicEarned)],
      ["HRA Earned", sal.hra ? `Base ${formatPdfRs(sal.hra)}` : "—", formatPdfRs(earn.hraEarned)],
      ["Allowances Earned", "—", formatPdfRs(earn.allowancesEarned)],
      ["Other Earnings", "—", formatPdfRs(earn.otherEarningsEarned)],
      ["Overtime Pay", `${att.approvedOvertimeHours ?? 0} hrs`, formatPdfRs(earn.overtimeAmount)],
      ["Bonus", bonuses.length ? `${bonuses.length} item(s)` : "—", formatPdfRs(earn.bonusAmount)],
      ...bonuses.map((b) => [`${b.bonusCode || "BONUS"}: ${b.reason || "—"}`, b.bonusType || "One-Time", formatPdfRs(b.amount), true]),
    ];
    drawTable("EARNINGS", ["EARNINGS", "UNITS / BASE", "CURRENT"], earningRows, "GROSS PAY", formatPdfRs(earn.grossEarned));

    const deductionRows = [
      ["Structure Deductions", "Fixed", formatPdfRs(ded.structureDeductions)],
      ["Half-Day Deduction", `${att.halfDayCount ?? 0} day(s)`, formatPdfRs(ded.halfDayDeduction)],
      ["Absent / LOP Deduction", `${att.lopDays ?? 0} LOP day(s)`, formatPdfRs(ded.absentLopDeduction)],
      ["Other Deductions", "—", formatPdfRs(ded.otherDeductions)],
      [
        "Advance Recovery",
        `Prev: ${formatPdfRs(adv.previousAdvanceBalance)} | Rem: ${formatPdfRs(adv.remainingAdvanceBalance)}`,
        formatPdfRs(ded.advanceDeduction),
      ],
    ];
    drawTable("DEDUCTIONS", ["DEDUCTIONS", "DETAILS", "CURRENT"], deductionRows, "TOTAL DEDUCTIONS", formatPdfRs(ded.totalDeductions));

    // NET PAY Bar
    if (y > 260) {
      doc.addPage();
      y = 18;
    }
    const netBarW = 86;
    const netValW = 36;
    const netX = pageW - margin - netBarW;
    doc.setFillColor(...graySummary);
    doc.rect(netX, y, netBarW - netValW, 8, "F");
    doc.setFillColor(...grayAccent);
    doc.rect(pageW - margin - netValW, y, netValW, 8, "F");
    doc.setDrawColor(100, 116, 139);
    doc.line(netX, y, pageW - margin, y);
    doc.line(netX, y + 8, pageW - margin, y + 8);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("NET PAY", pageW - margin - netValW - 3, y + 5.5, { align: "right" });
    doc.setTextColor(255, 255, 255);
    doc.text(formatPdfRs(slip.netPayable), pageW - margin - 2.5, y + 5.5, { align: "right" });
    y += 13;

    if (slip.status === "Paid" && slip.paymentId) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(21, 128, 61);
      doc.text(
        `Payment Recorded: ${formatPdfRs(slip.paymentId.amountPaid ?? slip.netPayable)} on ${slip.paymentId.paymentDate || "—"} via ${slip.paymentId.paymentMode || "—"} (Ref: ${slip.paymentId.transactionRef || "—"})`,
        margin,
        y
      );
      y += 7;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("If you have any questions about this payslip, please contact HR / Accounts.", pageW / 2, Math.max(y + 4, 278), { align: "center" });

    doc.save(`Payslip_${emp.employeeCode || "EMP"}_${slip.periodKey || "period"}.pdf`);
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
            {MONTH_NAMES.map((name, idx) => <option key={idx + 1} value={idx + 1}>{name}</option>)}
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
                  <td className="py-2.5 px-3 font-bold text-[#5A0000] whitespace-nowrap">{formatPeriodLabel(s.periodKey, s.month, s.year)}</td>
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

      {activeSlip && (() => {
        const emp = activeSlip.employeeSnapshot || {};
        const att = activeSlip.attendanceSummary || {};
        const earn = activeSlip.earnings || {};
        const sal = activeSlip.salarySnapshot || {};
        const adv = activeSlip.advanceSummary || {};
        const bonuses = Array.isArray(activeSlip.bonusBreakdown) ? activeSlip.bonusBreakdown : [];
        const ded = getPayslipDeductions(activeSlip);
        const periodLabel = formatPeriodLabel(activeSlip.periodKey, activeSlip.month, activeSlip.year);
        const payrollRef = String(activeSlip._id || "").slice(-8).toUpperCase() || "—";
        const payDate = activeSlip.paymentId?.paymentDate || (activeSlip.status === "Paid" ? "Recorded" : "Pending");
        const payMethod = activeSlip.paymentId?.paymentMode || "—";

        return (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-5 print:static print:bg-white print:p-0">
          <div className="bg-white rounded-xl w-full max-w-3xl p-5 sm:p-8 space-y-5 shadow-2xl text-xs max-h-[94vh] overflow-y-auto border border-slate-200 print:shadow-none print:border-0 print:max-h-none print:overflow-visible print:p-0">
            {/* Close bar (hidden on print) */}
            <div className="print:hidden flex items-center justify-end gap-2">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"><Printer size={13} /> Print</button>
              <button type="button" onClick={() => downloadPdf(activeSlip)} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#3B76A8] hover:bg-[#2f618c] text-white font-bold cursor-pointer"><Download size={13} /> Download PDF</button>
              <button type="button" onClick={() => setActiveSlip(null)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"><X size={18} /></button>
            </div>

            {/* Reference Header: Company Name + PAYSLIP */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-2xl font-black tracking-tight text-[#3B76A8]">Adi Shakti</h3>
                <p className="text-[11px] text-[#3B76A8]">HR Management &amp; Payroll System</p>
                <p className="text-[11px] text-[#3B76A8]">Period: {periodLabel} ({activeSlip.periodKey})</p>
              </div>
              <div className="text-2xl font-black tracking-wide text-[#3B76A8]">PAYSLIP</div>
            </div>

            {/* Upper Two-Column Info Block */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left: Employee Information */}
              <div className="md:col-span-5 space-y-1.5">
                <div className="bg-[#5B92C4] text-white font-bold uppercase tracking-wider px-2.5 py-1.5 text-[11px]">
                  EMPLOYEE INFORMATION
                </div>
                <div className="pt-1 space-y-1">
                  <div className="text-sm font-black text-slate-900 break-words">{emp.fullName || "Employee"}</div>
                  <div className="text-slate-700">Employee ID: <span className="font-mono font-semibold">{emp.employeeCode || "—"}</span></div>
                  <div className="text-slate-700">Department: <span className="font-semibold">{emp.departmentName || "—"}</span></div>
                  <div className="text-slate-700">Designation: <span className="font-semibold">{emp.designation || "Staff"}</span></div>
                  {emp.siteName && <div className="text-slate-700">Site: <span className="font-semibold">{emp.siteName}</span></div>}
                </div>
              </div>

              {/* Right: 2x3 Metadata Grid */}
              <div className="md:col-span-7 space-y-2.5">
                <div className="grid grid-cols-3 gap-1 text-center">
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">PAY DATE</div>
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">PAY TYPE</div>
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">PERIOD</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px] font-mono">{payDate}</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px]">Monthly</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px]">{periodLabel}</div>
                </div>

                <div className="grid grid-cols-3 gap-1 text-center">
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">PAYROLL #</div>
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">PAID / LOP</div>
                  <div className="bg-[#5B92C4] text-white font-bold py-1 px-2 text-[10.5px] uppercase">STATUS</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px] font-mono">{payrollRef}</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px] font-mono">{att.paidDays ?? 0} / {att.lopDays ?? 0}</div>
                  <div className="bg-[#E8ECF0] text-slate-900 font-bold py-1.5 px-2 text-[11px]">{activeSlip.status}</div>
                </div>

                <div className="flex items-center gap-4 pt-1 text-[11.5px]">
                  <span className="font-bold text-slate-900">Payment Method:</span>
                  <span className="font-semibold text-slate-700">{payMethod}</span>
                </div>
              </div>
            </div>

            {/* Compact Attendance Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 bg-[#E8ECF0] px-3 py-2 text-[11px] text-slate-800">
              <div>Payable: <strong>{att.payableDays ?? 0}d</strong></div>
              <div>Present: <strong className="text-emerald-700">{att.presentDays ?? 0}</strong></div>
              <div>Absent: <strong className="text-rose-700">{att.absentDays ?? 0}</strong></div>
              <div>Paid Leave: <strong className="text-sky-700">{att.paidLeaveDays ?? 0}</strong></div>
              <div>Half-Day: <strong>{att.halfDayCount ?? 0}</strong></div>
              <div>Holidays: <strong>{att.holidayDays ?? 0}</strong></div>
              <div>OT Hours: <strong>{att.approvedOvertimeHours ?? 0}h</strong></div>
            </div>

            {/* EARNINGS Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-white text-[11px] font-bold uppercase">
                    <th className="bg-[#7A7A7A] py-1.5 px-3">EARNINGS</th>
                    <th className="bg-[#7A7A7A] py-1.5 px-3 text-right">UNITS / BASE</th>
                    <th className="bg-[#9A9A9A] py-1.5 px-3 text-right w-32">CURRENT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 border-b border-slate-300">
                  <tr>
                    <td className="py-1.5 px-3">Basic Earned</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">{att.paidDays ?? 0} / {att.payableDays ?? 0} days</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(earn.basicEarned)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">HRA Earned</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">{sal.hra ? `Base ${formatINR(sal.hra)}` : "—"}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(earn.hraEarned)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Allowances Earned</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-400">—</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(earn.allowancesEarned)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Other Earnings</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-400">—</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(earn.otherEarningsEarned)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Overtime Pay</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">{att.approvedOvertimeHours ?? 0} hrs</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(earn.overtimeAmount)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 font-semibold text-emerald-800">Bonus</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">{bonuses.length ? `${bonuses.length} item(s)` : "—"}</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-800">{formatINR(earn.bonusAmount)}</td>
                  </tr>
                  {bonuses.map((b, i) => (
                    <tr key={i} className="bg-emerald-50/40 text-[11px] text-slate-600">
                      <td className="py-1 pl-6 pr-3 italic">{b.bonusCode || "BONUS"} — {b.reason || "—"}</td>
                      <td className="py-1 px-3 text-right">{b.bonusType || "One-Time"}</td>
                      <td className="py-1 px-3 text-right font-mono tabular-nums">{formatINR(b.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-black">
                    <td className="bg-[#D9D9D9] py-2 px-3"></td>
                    <td className="bg-[#D9D9D9] py-2 px-3 text-right uppercase tracking-wide text-slate-900">GROSS PAY</td>
                    <td className="bg-[#9A9A9A] py-2 px-3 text-right font-mono tabular-nums text-white">{formatINR(earn.grossEarned)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* DEDUCTIONS Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-white text-[11px] font-bold uppercase">
                    <th className="bg-[#7A7A7A] py-1.5 px-3">DEDUCTIONS</th>
                    <th className="bg-[#7A7A7A] py-1.5 px-3 text-right">DETAILS</th>
                    <th className="bg-[#9A9A9A] py-1.5 px-3 text-right w-32">CURRENT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 border-b border-slate-300">
                  <tr>
                    <td className="py-1.5 px-3">Structure Deductions</td>
                    <td className="py-1.5 px-3 text-right text-slate-500">Fixed</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(ded.structureDeductions)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Half-Day Deduction</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-500">{att.halfDayCount ?? 0} day(s)</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(ded.halfDayDeduction)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Absent / LOP Deduction</td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-500">{att.lopDays ?? 0} LOP day(s)</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(ded.absentLopDeduction)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3">Other Deductions</td>
                    <td className="py-1.5 px-3 text-right text-slate-400">—</td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums">{formatINR(ded.otherDeductions)}</td>
                  </tr>
                  <tr>
                    <td className="py-1.5 px-3 font-semibold text-rose-800">Advance Recovery</td>
                    <td className="py-1.5 px-3 text-right font-mono text-[11px] text-slate-600">
                      Prev: {formatINR(adv.previousAdvanceBalance)} | Rem: {formatINR(adv.remainingAdvanceBalance)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-rose-800">{formatINR(ded.advanceDeduction)}</td>
                  </tr>
                  <tr className="font-black">
                    <td className="bg-[#D9D9D9] py-2 px-3"></td>
                    <td className="bg-[#D9D9D9] py-2 px-3 text-right uppercase tracking-wide text-slate-900">TOTAL DEDUCTIONS</td>
                    <td className="bg-[#9A9A9A] py-2 px-3 text-right font-mono tabular-nums text-white">{formatINR(ded.totalDeductions)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* NET PAY Bar */}
            <div className="flex justify-end">
              <div className="w-full sm:w-80 grid grid-cols-2 border-y border-slate-500 font-black text-sm">
                <div className="bg-[#D9D9D9] py-2 px-3 text-right uppercase text-slate-900">NET PAY</div>
                <div className="bg-[#9A9A9A] py-2 px-3 text-right font-mono tabular-nums text-white">{formatINR(activeSlip.netPayable)}</div>
              </div>
            </div>

            {/* Advance & Payment Proof Summary */}
            {(Number(adv.previousAdvanceBalance || 0) > 0 || Number(ded.advanceDeduction || 0) > 0) && (
              <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 px-3 py-2 text-[11px]">
                <div>Previous Advance: <strong className="font-mono">{formatINR(adv.previousAdvanceBalance)}</strong></div>
                <div>Current Recovery: <strong className="font-mono text-rose-700">{formatINR(adv.currentAdvanceDeduction ?? ded.advanceDeduction)}</strong></div>
                <div>Remaining Balance: <strong className="font-mono">{formatINR(adv.remainingAdvanceBalance)}</strong></div>
              </div>
            )}

            {activeSlip.status === "Paid" && activeSlip.paymentId && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div>Amount Paid: <strong className="font-mono">{formatINR(activeSlip.paymentId.amountPaid ?? activeSlip.netPayable)}</strong></div>
                <div>Date: <strong className="font-mono">{activeSlip.paymentId.paymentDate || "—"}</strong></div>
                <div>Mode: <strong>{activeSlip.paymentId.paymentMode || "—"}</strong></div>
                <div>Ref: <strong className="font-mono">{activeSlip.paymentId.transactionRef || "—"}</strong></div>
              </div>
            )}

            <div className="text-center pt-2 text-[11px] font-bold text-slate-700">
              If you have any questions about this payslip, please contact HR / Accounts.
            </div>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
