import React, { useCallback, useEffect, useState } from "react";
import { Eye, X, History } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

export default function HrmsPayrollHistory() {
  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [sites, setSites] = useState([]);
  const [filters, setFilters] = useState({
    employeeId: "",
    departmentName: "",
    siteName: "",
    month: "all",
    year: String(new Date().getFullYear()),
    status: "All",
  });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [detail, setDetail] = useState(null);

  const loadMeta = useCallback(async () => {
    try {
      const [e, d, s] = await Promise.all([
        hrmsApi.listEmployees({ limit: 100 }),
        hrmsApi.listDepartments(),
        hrmsApi.listSites(),
      ]);
      setEmployees(e.data || []);
      setDepartments(d.data || []);
      setSites(s.data || []);
    } catch {
      // Handled per view
    }
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listPayrolls({
        ...filters,
        employeeId: filters.employeeId || undefined,
        departmentName: filters.departmentName || undefined,
        siteName: filters.siteName || undefined,
      });
      setItems(res.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load payroll history." });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
          <History size={16} className="text-[#5A0000]" /> Payroll History
        </h2>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={filters.employeeId} onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="">All Employees</option>
          {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
        </select>
        <select value={filters.departmentName} onChange={(e) => setFilters({ ...filters, departmentName: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d._id} value={d.name}>{d.name}</option>)}
        </select>
        <select value={filters.siteName} onChange={(e) => setFilters({ ...filters, siteName: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="">All Sites</option>
          {sites.map((s) => <option key={s._id} value={s.name}>{s.name}</option>)}
        </select>
        <select value={filters.month} onChange={(e) => setFilters({ ...filters, month: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="all">All Months</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Month {m}</option>)}
        </select>
        <input type="number" value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="All">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Pending Approval">Pending Approval</option>
          <option value="Approved">Approved</option>
          <option value="Paid">Paid</option>
          <option value="Rejected">Rejected</option>
        </select>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading payroll history..." />
      ) : items.length === 0 ? (
        <EmptyState text="No historical payroll records found." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Period</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Dept / Site</th>
                <th className="py-2.5 px-3">Gross</th>
                <th className="py-2.5 px-3">Net Payable</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{p.periodKey}</td>
                  <td className="py-2.5 px-3 font-bold">{p.employeeSnapshot?.fullName} <span className="font-mono text-slate-500">({p.employeeSnapshot?.employeeCode})</span></td>
                  <td className="py-2.5 px-3 text-slate-600">{p.employeeSnapshot?.departmentName || "—"} / {p.employeeSnapshot?.siteName || "—"}</td>
                  <td className="py-2.5 px-3 font-mono">₹{Number(p.earnings?.grossEarned || 0).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 font-mono font-black text-emerald-700">₹{Number(p.netPayable || 0).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={p.status} /></td>
                  <td className="py-2.5 px-3 text-right">
                    <button type="button" onClick={() => setDetail(p)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><Eye size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">{detail.employeeSnapshot?.fullName} — {detail.periodKey}</h3>
              <button type="button" onClick={() => setDetail(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <p>Status: <StatusBadge status={detail.status} /></p>
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <div>Basic Earned: <strong>₹{detail.earnings?.basicEarned}</strong> | HRA Earned: <strong>₹{detail.earnings?.hraEarned}</strong></div>
              <div>Overtime ({detail.attendanceSummary?.approvedOvertimeHours}h): <strong>₹{detail.earnings?.overtimeAmount}</strong></div>
              <div>Deductions: <strong>₹{detail.deductionsBreakdown?.totalDeductions}</strong> | Net Payable: <strong className="text-emerald-700">₹{detail.netPayable}</strong></div>
            </div>
            {detail.paymentId && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                Payment: <strong>{detail.paymentId.paymentDate}</strong> • {detail.paymentId.paymentMode} • Ref: <span className="font-mono">{detail.paymentId.transactionRef}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
