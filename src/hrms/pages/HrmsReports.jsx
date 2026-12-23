import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import { FileSpreadsheet, FileText, Download, BarChart3 } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  KpiCard,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const REPORT_CATALOG = [
  {
    category: "employees",
    label: "Employee Reports",
    reports: [
      { id: "master", title: "Employee Master Report", filters: ["departmentId", "siteId", "status", "search"] },
      { id: "department", title: "Department-wise Employee Report", filters: ["departmentId", "status"] },
      { id: "site", title: "Site-wise Employee Report", filters: ["siteId", "status"] },
      { id: "active", title: "Active Employees Report", filters: ["departmentId", "siteId", "search"] },
      { id: "inactive", title: "Inactive Employees Report", filters: ["departmentId", "siteId", "search"] },
    ],
  },
  {
    category: "attendance",
    label: "Attendance Reports",
    reports: [
      { id: "daily", title: "Daily Attendance Report", filters: ["workDate", "employeeId", "departmentId", "siteId", "status"] },
      { id: "monthly", title: "Monthly Attendance Summary", filters: ["month", "year", "employeeId", "departmentId", "siteId"] },
      { id: "employee", title: "Employee-wise Attendance Report", filters: ["employeeId", "fromDate", "toDate", "status"] },
      { id: "department", title: "Department-wise Attendance Report", filters: ["departmentId", "fromDate", "toDate"] },
      { id: "late", title: "Late Arrival Report", filters: ["fromDate", "toDate", "employeeId", "departmentId", "siteId"] },
      { id: "early-departure", title: "Early Departure Report", filters: ["fromDate", "toDate", "employeeId", "departmentId", "siteId"] },
      { id: "absent", title: "Absent Report", filters: ["fromDate", "toDate", "employeeId", "departmentId", "siteId"] },
      { id: "regularization", title: "Attendance Regularization Report", filters: ["fromDate", "toDate", "employeeId", "regularizationStatus"] },
    ],
  },
  {
    category: "shifts",
    label: "Shift Reports",
    reports: [
      { id: "assignments", title: "Shift Assignment Report", filters: ["employeeId", "shiftId", "activeOnly"] },
      { id: "employee", title: "Employee-wise Shift Report", filters: ["employeeId", "activeOnly"] },
      { id: "shift-wise", title: "Shift-wise Employee Report", filters: ["shiftId", "activeOnly"] },
    ],
  },
  {
    category: "leaves",
    label: "Leave Reports",
    reports: [
      { id: "applications", title: "Leave Applications Report", filters: ["employeeId", "departmentId", "status", "fromDate", "toDate"] },
      { id: "approved", title: "Approved Leave Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "rejected", title: "Rejected Leave Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "pending", title: "Pending Leave Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "employee", title: "Employee-wise Leave Report", filters: ["employeeId", "status", "fromDate", "toDate"] },
      { id: "department", title: "Department-wise Leave Report", filters: ["departmentId", "status", "fromDate", "toDate"] },
      { id: "balances", title: "Leave Balance Report", filters: ["year", "employeeId", "departmentId"] },
    ],
  },
  {
    category: "holidays",
    label: "Holiday Reports",
    reports: [
      { id: "calendar", title: "Holiday Calendar Report", filters: ["year", "siteId", "activeOnly"] },
      { id: "attendance-summary", title: "Holiday-wise Attendance Summary", filters: ["year", "siteId"] },
    ],
  },
  {
    category: "overtime",
    label: "Overtime Reports",
    reports: [
      { id: "requests", title: "Overtime Requests Report", filters: ["employeeId", "departmentId", "status", "fromDate", "toDate"] },
      { id: "approved", title: "Approved Overtime Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "rejected", title: "Rejected Overtime Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "pending", title: "Pending Overtime Report", filters: ["employeeId", "departmentId", "fromDate", "toDate"] },
      { id: "employee", title: "Employee-wise Overtime Report", filters: ["employeeId", "fromDate", "toDate"] },
      { id: "department", title: "Department-wise Overtime Report", filters: ["departmentId", "fromDate", "toDate"] },
    ],
  },
  {
    category: "payroll",
    label: "Payroll Reports",
    requiresPayrollPerm: true,
    reports: [
      { id: "monthly-summary", title: "Monthly Payroll Summary", filters: ["month", "year", "status"] },
      { id: "employee", title: "Employee-wise Payroll Report", filters: ["employeeId", "month", "year", "status"] },
      { id: "gross", title: "Gross Salary Report", filters: ["month", "year", "status"] },
      { id: "deduction", title: "Salary Deduction Report", filters: ["month", "year", "status"] },
      { id: "net", title: "Net Salary Report", filters: ["month", "year", "status"] },
      { id: "department", title: "Department-wise Payroll Report", filters: ["month", "year", "status"] },
      { id: "site", title: "Site-wise Payroll Report", filters: ["month", "year", "status"] },
      { id: "payment-history", title: "Payroll Payment History", filters: ["employeeId", "month", "year", "paymentMode", "fromDate", "toDate"] },
      { id: "reconciliation", endpoint: "payroll-reconciliation", title: "Payroll Reconciliation Report (Read-Only)", filters: ["month", "year", "status"] },
    ],
  },
];

const INITIAL_FILTERS = {
  search: "",
  employeeId: "",
  departmentId: "",
  siteId: "",
  shiftId: "",
  status: "All",
  regularizationStatus: "All",
  paymentMode: "All",
  activeOnly: "",
  workDate: "",
  fromDate: "",
  toDate: "",
  month: "all",
  year: String(new Date().getFullYear()),
};

export default function HrmsReports() {
  const { me } = useOutletContext() || {};
  const canPayroll =
    hasHrmsAction(me, "hrms_report_view") ||
    hasHrmsAction(me, "hrms_payroll_view") ||
    hasHrmsAction(me, "hrms_payroll_approve");

  const visibleCatalog = REPORT_CATALOG.filter(
    (c) => !c.requiresPayrollPerm || canPayroll
  );

  const [category, setCategory] = useState("employees");
  const [reportId, setReportId] = useState("master");
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [meta, setMeta] = useState({ employees: [], departments: [], sites: [], shifts: [] });

  useEffect(() => {
    Promise.all([
      hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      hrmsApi.listDepartments().catch(() => ({ data: [] })),
      hrmsApi.listSites().catch(() => ({ data: [] })),
      hrmsApi.listShifts().catch(() => ({ data: [] })),
    ])
      .then(([e, d, s, sh]) => {
        setMeta({
          employees: e.data || [],
          departments: d.data || [],
          sites: s.data || [],
          shifts: sh.data || [],
        });
      })
      .catch(() => {});
  }, []);

  const currentCat =
    visibleCatalog.find((c) => c.category === category) || visibleCatalog[0];
  const currentRep =
    currentCat?.reports.find((r) => r.id === reportId) || currentCat?.reports[0];

  const buildParams = useCallback(
    (extra = {}) => {
      const p = { reportType: currentRep?.id, page, limit: 25, ...extra };
      for (const key of currentRep?.filters || []) {
        const val = filters[key];
        if (val !== undefined && val !== "" && val !== "All") {
          p[key] = val;
        }
      }
      return p;
    },
    [currentRep, filters, page]
  );

  const loadReport = useCallback(async () => {
    if (!currentCat || !currentRep) return;
    try {
      setLoading(true);
      setFeedback(null);
      const endpoint = currentRep.endpoint || currentCat.category;
      const res = await hrmsApi.getReport(endpoint, buildParams());
      setRows(res.data || []);
      setSummary(res.summary || {});
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setRows([]);
      setSummary({});
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load report.",
      });
    } finally {
      setLoading(false);
    }
  }, [currentCat, currentRep, buildParams]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleCategoryChange = (catKey) => {
    const found = visibleCatalog.find((c) => c.category === catKey);
    setCategory(catKey);
    setReportId(found?.reports[0]?.id || "");
    setFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleExport = async (format) => {
    try {
      setExporting(true);
      const endpoint = currentRep.endpoint || currentCat.category;
      const res = await hrmsApi.getReport(
        endpoint,
        buildParams({ exportAll: "true", page: 1 })
      );
      const allRows = res.data || [];
      if (allRows.length === 0) {
        setFeedback({ type: "error", text: "No matching records to export." });
        return;
      }
      const cols = Object.keys(allRows[0]).filter((k) => k !== "id");
      const filename = `HRMS_${currentRep.title.replace(/[^a-z0-9]+/gi, "_")}_${new Date().toISOString().slice(0, 10)}`;

      if (format === "csv") {
        const csvLines = [
          cols.join(","),
          ...allRows.map((r) =>
            cols.map((c) => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(",")
          ),
        ];
        const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${filename}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else if (format === "xlsx") {
        const cleanRows = allRows.map((r) =>
          Object.fromEntries(cols.map((c) => [c, r[c] ?? ""]))
        );
        const ws = XLSX.utils.json_to_sheet(cleanRows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Report");
        XLSX.writeFile(wb, `${filename}.xlsx`);
      } else if (format === "pdf") {
        const doc = new jsPDF({ orientation: "landscape" });
        doc.setFontSize(14);
        doc.text(currentRep.title, 14, 15);
        doc.setFontSize(9);
        doc.text(
          `Generated: ${new Date().toLocaleString("en-IN")} | Records: ${allRows.length}`,
          14,
          22
        );
        let y = 30;
        doc.setFontSize(8);
        doc.text(cols.join(" | "), 14, y);
        y += 6;
        for (const r of allRows.slice(0, 200)) {
          if (y > 190) {
            doc.addPage();
            y = 16;
          }
          doc.text(
            cols.map((c) => String(r[c] ?? "")).join(" | ").slice(0, 155),
            14,
            y
          );
          y += 5;
        }
        doc.save(`${filename}.pdf`);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Export failed." });
    } finally {
      setExporting(false);
    }
  };

  const activeFilters = currentRep?.filters || [];
  const columns = rows.length > 0 ? Object.keys(rows[0]).filter((k) => k !== "id") : [];

  return (
    <div className="space-y-4">
      {/* Category Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap gap-2 shadow-2xs">
        {visibleCatalog.map((c) => (
          <button
            key={c.category}
            type="button"
            onClick={() => handleCategoryChange(c.category)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              category === c.category
                ? "bg-[#5A0000] text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      {Object.keys(summary).length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(summary).map(([k, v]) => (
            <KpiCard
              key={k}
              label={k.replace(/([A-Z])/g, " $1")}
              value={
                /gross|net|deduction|amount|paid/i.test(k)
                  ? `₹${Number(v || 0).toLocaleString("en-IN")}`
                  : String(v ?? 0)
              }
              icon={BarChart3}
              tone="bg-slate-100 text-slate-700"
            />
          ))}
        </div>
      )}

      {/* Main Report Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currentRep?.id || ""}
              onChange={(e) => { setReportId(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-black text-slate-900"
            >
              {(currentCat?.reports || []).map((r) => (
                <option key={r.id} value={r.id}>{r.title}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" disabled={exporting || rows.length === 0} onClick={() => handleExport("csv")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer disabled:opacity-40">
              <FileText size={13} /> CSV
            </button>
            <button type="button" disabled={exporting || rows.length === 0} onClick={() => handleExport("xlsx")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-emerald-700 cursor-pointer disabled:opacity-40">
              <FileSpreadsheet size={13} /> Excel
            </button>
            <button type="button" disabled={exporting || rows.length === 0} onClick={() => handleExport("pdf")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5A0000] text-white text-xs font-bold cursor-pointer disabled:opacity-40">
              <Download size={13} /> PDF
            </button>
          </div>
        </div>

        {/* Dynamic Relevant Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {activeFilters.includes("search") && (
            <input type="text" placeholder="Search..." value={filters.search} onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
          {activeFilters.includes("employeeId") && (
            <select value={filters.employeeId} onChange={(e) => { setFilters({ ...filters, employeeId: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Employees</option>
              {meta.employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
          )}
          {activeFilters.includes("departmentId") && (
            <select value={filters.departmentId} onChange={(e) => { setFilters({ ...filters, departmentId: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Departments</option>
              {meta.departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          )}
          {activeFilters.includes("siteId") && (
            <select value={filters.siteId} onChange={(e) => { setFilters({ ...filters, siteId: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Sites</option>
              {meta.sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          )}
          {activeFilters.includes("shiftId") && (
            <select value={filters.shiftId} onChange={(e) => { setFilters({ ...filters, shiftId: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Shifts</option>
              {meta.shifts.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          )}
          {activeFilters.includes("workDate") && (
            <input type="date" value={filters.workDate} onChange={(e) => { setFilters({ ...filters, workDate: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
          {activeFilters.includes("fromDate") && (
            <input type="date" value={filters.fromDate} onChange={(e) => { setFilters({ ...filters, fromDate: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
          {activeFilters.includes("toDate") && (
            <input type="date" value={filters.toDate} onChange={(e) => { setFilters({ ...filters, toDate: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
          {activeFilters.includes("month") && (
            <select value={filters.month} onChange={(e) => { setFilters({ ...filters, month: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="all">All Months</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Month {m}</option>)}
            </select>
          )}
          {activeFilters.includes("year") && (
            <input type="number" value={filters.year} onChange={(e) => { setFilters({ ...filters, year: e.target.value }); setPage(1); }} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          )}
          {activeFilters.includes("status") && (
            <select value={filters.status} onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Absent">Absent</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Paid">Paid</option>
              <option value="Draft">Draft</option>
            </select>
          )}
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Generating report from MongoDB..." />
        ) : rows.length === 0 ? (
          <EmptyState text="No matching records found for the selected filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="py-2.5 px-3 whitespace-nowrap">
                      {c.replace(/([A-Z])/g, " $1")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={r.id || i} className="hover:bg-slate-50/70">
                    {columns.map((c) => {
                      const val = r[c];
                      if (c === "status" || c === "payrollStatus") {
                        return <td key={c} className="py-2.5 px-3"><StatusBadge status={val} /></td>;
                      }
                      if (/amount|salary|gross|deduction|netPayable|overtimeAmount|amountPaid/i.test(c) && typeof val === "number") {
                        return <td key={c} className="py-2.5 px-3 font-mono font-bold">₹{val.toLocaleString("en-IN")}</td>;
                      }
                      return <td key={c} className="py-2.5 px-3 whitespace-nowrap">{val ?? "—"}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-xs pt-2">
            <span className="text-slate-500">Total: {pagination.total} records</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Prev</button>
              <span className="font-bold">Page {page} / {pagination.totalPages}</span>
              <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
