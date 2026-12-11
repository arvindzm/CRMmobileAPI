import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Search,
  ChevronDown,
  ChevronRight,
  Users,
  Building2,
  UserCheck,
  CalendarOff,
  UserX,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { EmptyState, FeedbackBanner, LoadingState } from "../components/HrmsUi";

export default function HrmsDepartments() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [expandedIds, setExpandedIds] = useState({});

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listDepartments({ search, includeEmployees: "true" });
      setDepartments(res.data || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load departments.",
      });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    return departments.reduce(
      (acc, d) => {
        acc.departments += 1;
        acc.totalEmployees += d.totalEmployees || 0;
        acc.activeCount += d.activeCount || 0;
        acc.onLeaveCount += d.onLeaveCount || 0;
        acc.inactiveCount += d.inactiveCount || 0;
        return acc;
      },
      { departments: 0, totalEmployees: 0, activeCount: 0, onLeaveCount: 0, inactiveCount: 0 }
    );
  }, [departments]);

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Departments</span>
            <Building2 size={14} className="text-[#5A0000]" />
          </div>
          <div className="mt-1 text-xl font-black text-slate-900">{totals.departments}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Total Staff</span>
            <Users size={14} className="text-slate-600" />
          </div>
          <div className="mt-1 text-xl font-black text-slate-900">{totals.totalEmployees}</div>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700 uppercase">
            <span>Active</span>
            <UserCheck size={14} className="text-emerald-600" />
          </div>
          <div className="mt-1 text-xl font-black text-emerald-700">{totals.activeCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-700 uppercase">
            <span>On Leave</span>
            <CalendarOff size={14} className="text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-black text-amber-700">{totals.onLeaveCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>Inactive</span>
            <UserX size={14} className="text-rose-500" />
          </div>
          <div className="mt-1 text-xl font-black text-slate-700">{totals.inactiveCount}</div>
        </div>
      </div>

      {/* Departments Container */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900">Departments (User Type)</h2>
            <p className="text-xs text-slate-500">
              Automatically grouped by existing User Type. Click any department to view its employees and live status.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search department or employee..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
              />
            </div>
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>

        <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

        {loading ? (
          <LoadingState text="Loading departments and employees..." />
        ) : departments.length === 0 ? (
          <EmptyState text="No departments or linked employees found." />
        ) : (
          <div className="space-y-3">
            {departments.map((dept) => {
              const isExpanded = Boolean(expandedIds[dept._id]);
              const deptEmps = dept.employees || [];
              return (
                <div
                  key={dept._id}
                  className={`rounded-2xl border overflow-hidden transition ${
                    dept.isUnassigned ? "border-amber-300 bg-amber-50/20" : "border-slate-200 bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(dept._id)}
                    className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-50/80 transition cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-slate-400 shrink-0">
                        {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </span>
                      <div className="w-8 h-8 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center shrink-0">
                        {dept.isUnassigned ? <AlertTriangle size={15} className="text-amber-600" /> : <Building2 size={15} />}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 truncate">{dept.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {dept.isUnassigned
                            ? "Employees missing User link or User Type"
                            : "Click to expand employee list"}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
                        <Users size={11} /> Total: {dept.totalEmployees}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Active: {dept.activeCount}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        On Leave: {dept.onLeaveCount}
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                        Inactive: {dept.inactiveCount}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-slate-200 bg-slate-50/50 p-3 sm:p-4">
                      {deptEmps.length === 0 ? (
                        <p className="text-xs text-slate-400 py-2">No employees in this department.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                              <tr>
                                <th className="py-2.5 px-3">Employee Name</th>
                                <th className="py-2.5 px-3">Employee Code</th>
                                <th className="py-2.5 px-3">Designation</th>
                                <th className="py-2.5 px-3">User Type / Department</th>
                                <th className="py-2.5 px-3">Current Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {deptEmps.map((emp) => {
                                const st = emp.liveStatus || emp.status || "Active";
                                const badgeCls =
                                  st === "Active"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : st === "On Leave"
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-rose-50 text-rose-700 border-rose-200";
                                return (
                                  <tr key={emp._id} className="hover:bg-slate-50/70">
                                    <td className="py-2.5 px-3 font-bold text-slate-900">
                                      {emp.fullName}
                                      {!emp.isUserLinked && (
                                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                                          Unlinked User
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{emp.employeeCode}</td>
                                    <td className="py-2.5 px-3 text-slate-600">{emp.designation || "—"}</td>
                                    <td className="py-2.5 px-3 text-slate-700 font-semibold">{emp.userType}</td>
                                    <td className="py-2.5 px-3">
                                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                                        {st}
                                      </span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
