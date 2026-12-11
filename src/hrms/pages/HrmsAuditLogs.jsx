import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Eye, X, Search } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { EmptyState, LoadingState } from "../components/HrmsUi";

export default function HrmsAuditLogs() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState("All");
  const [actionFilter, setActionFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [detailLog, setDetailLog] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listAuditLogs({
        entityType,
        action: actionFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        limit: 25,
      });
      setItems(res.data || []);
      setTotalPages(res.pagination?.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [entityType, actionFilter, fromDate, toDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (l.actorLoginId || "").toLowerCase().includes(q) ||
      (l.requestId || "").toLowerCase().includes(q) ||
      (l.action || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black text-slate-900">HRMS Audit Logs</h2>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold cursor-pointer">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Actor or Request ID..."
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
          />
        </div>
        <select value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="All">All Entities</option>
          <option value="User">User / Auth</option>
          <option value="HrmsEmployee">Employee</option>
          <option value="HrmsDepartment">Department</option>
          <option value="HrmsSite">Site</option>
          <option value="HrmsShift">Shift</option>
          <option value="HrmsAttendance">Attendance</option>
          <option value="HrmsLeaveApplication">Leave</option>
          <option value="HrmsHoliday">Holiday</option>
          <option value="HrmsOvertimeRequest">Overtime</option>
          <option value="HrmsPrivateFile">Private File</option>
        </select>
        <select value={actionFilter} onChange={(e) => { setActionFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="All">All Actions</option>
          <option value="HRMS_LOGIN">HRMS_LOGIN</option>
          <option value="CREATE_EMPLOYEE">CREATE_EMPLOYEE</option>
          <option value="UPDATE_EMPLOYEE">UPDATE_EMPLOYEE</option>
          <option value="ATTENDANCE_CHECK_IN">ATTENDANCE_CHECK_IN</option>
          <option value="ATTENDANCE_CHECK_OUT">ATTENDANCE_CHECK_OUT</option>
          <option value="APPLY_LEAVE">APPLY_LEAVE</option>
          <option value="APPROVE_LEAVE">APPROVE_LEAVE</option>
          <option value="CREATE_OVERTIME_REQUEST">CREATE_OVERTIME_REQUEST</option>
          <option value="APPROVE_OVERTIME">APPROVE_OVERTIME</option>
          <option value="UPLOAD_PRIVATE_FILE">UPLOAD_PRIVATE_FILE</option>
          <option value="VIEW_PRIVATE_FILE">VIEW_PRIVATE_FILE</option>
        </select>
        <input type="date" value={fromDate} onChange={(e) => { setFromDate(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
        <input type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); setPage(1); }} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
      </div>

      {loading ? (
        <LoadingState text="Loading audit logs..." />
      ) : filtered.length === 0 ? (
        <EmptyState text="No audit logs found." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Entity</th>
                <th className="py-2.5 px-3">Request ID</th>
                <th className="py-2.5 px-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600">{new Date(log.createdAt).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 font-semibold">{log.actorLoginId || "—"} <span className="text-[11px] text-slate-400">({log.actorRole || "—"})</span></td>
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{log.action}</td>
                  <td className="py-2.5 px-3">{log.entityType}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">{log.requestId || "—"}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button type="button" onClick={() => setDetailLog(log)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="View Details"><Eye size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Prev</button>
          <span className="font-bold">Page {page} / {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Next</button>
        </div>
      )}

      {detailLog && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black font-mono text-[#5A0000]">{detailLog.action}</h3>
              <button type="button" onClick={() => setDetailLog(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <p><span className="text-slate-500">Request ID:</span> <strong className="font-mono">{detailLog.requestId || "—"}</strong></p>
            <p><span className="text-slate-500">Actor:</span> <strong>{detailLog.actorLoginId} ({detailLog.actorRole})</strong></p>
            <p><span className="text-slate-500">Entity:</span> <strong>{detailLog.entityType} ({detailLog.entityId || "—"})</strong></p>
            <p><span className="text-slate-500">IP Address:</span> <strong className="font-mono">{detailLog.ipAddress || "—"}</strong></p>
            <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 overflow-x-auto text-[11px]">
              {JSON.stringify(detailLog.details || {}, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
