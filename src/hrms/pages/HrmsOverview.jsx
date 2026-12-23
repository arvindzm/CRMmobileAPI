import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Users,
  UserCheck,
  Building2,
  MapPin,
  Clock,
  PlaneTakeoff,
  TimerReset,
  CalendarClock,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { KpiCard, LoadingState, StatusBadge } from "../components/HrmsUi";
import AttendanceCalendarGrid from "../components/AttendanceCalendarGrid";

export default function HrmsOverview() {
  const location = useLocation();
  const basePath = location.pathname.startsWith("/office/hrms") ? "/office/hrms" : "/admin/hrms";
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [calMonthYear, setCalMonthYear] = useState(() => ({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  }));
  const [calData, setCalData] = useState({ employees: [], holidays: [] });
  const [calLoading, setCalLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setCalLoading(true);
    hrmsApi
      .getAttendanceCalendar({ month: calMonthYear.month, year: calMonthYear.year })
      .then((res) => {
        if (active) setCalData(res.data || { employees: [], holidays: [] });
      })
      .catch(() => {
        if (active) setCalData({ employees: [], holidays: [] });
      })
      .finally(() => {
        if (active) setCalLoading(false);
      });
    return () => {
      active = false;
    };
  }, [calMonthYear.month, calMonthYear.year]);

  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    const year = new Date().getFullYear();

    Promise.all([
      hrmsApi.getOverview(),
      hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      hrmsApi.listDepartments({ activeOnly: "true" }).catch(() => ({ data: [] })),
      hrmsApi.listSites({ activeOnly: "true" }).catch(() => ({ data: [] })),
      hrmsApi.listAttendance({ workDate: today, limit: 100 }).catch(() => ({ data: [] })),
      hrmsApi.listLeaves({ status: "Pending", limit: 10 }).catch(() => ({ data: [] })),
      hrmsApi.listOvertime({ status: "Pending", limit: 10 }).catch(() => ({ data: [] })),
      hrmsApi.listShifts({ activeOnly: "true" }).catch(() => ({ data: [] })),
      hrmsApi.listHolidays({ year, activeOnly: "true" }).catch(() => ({ data: [] })),
      hrmsApi.listAuditLogs({ limit: 8 }).catch(() => ({ data: [] })),
    ])
      .then(
        ([
          ov,
          emps,
          depts,
          sites,
          att,
          leaves,
          ot,
          shifts,
          holidays,
          audits,
        ]) => {
          if (!active) return;
          const empList = emps.data || [];
          const attList = att.data || [];

          const deptCounts = (depts.data || []).map((d) => ({
            id: d._id,
            name: d.name,
            code: d.code,
            count: empList.filter(
              (e) => (e.departmentId?._id || e.departmentId) === d._id
            ).length,
          }));

          const siteCounts = (sites.data || []).map((s) => ({
            id: s._id,
            name: s.name,
            code: s.code,
            count: empList.filter((e) => (e.siteId?._id || e.siteId) === s._id)
              .length,
          }));

          const attStats = {
            present: attList.filter((a) => a.status === "Present").length,
            late: attList.filter((a) => a.status === "Late").length,
            halfDay: attList.filter((a) => a.status === "Half-Day").length,
            onLeave: attList.filter((a) => a.status === "On Leave").length,
            absent: Math.max(
              0,
              (ov.data?.activeEmployees || 0) - attList.length
            ),
          };

          const upcomingHolidays = (holidays.data || []).filter(
            (h) => h.date >= today
          );

          setData({
            overview: ov.data || {},
            deptCounts,
            siteCounts,
            attStats,
            pendingLeaves: leaves.data || [],
            pendingLeavesTotal: leaves.pagination?.total ?? (leaves.data || []).length,
            pendingOvertime: ot.data || [],
            pendingOtTotal: ot.pagination?.total ?? (ot.data || []).length,
            shifts: shifts.data || [],
            upcomingHolidays,
            recentAudits: audits.data || [],
            today,
          });
        }
      )
      .catch((err) => {
        if (active) {
          setError(
            err.response?.data?.message || "Failed to load HRMS dashboard."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200">
        <LoadingState text="Loading HRMS dashboard metrics..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs font-semibold text-rose-800">
        {error}
      </div>
    );
  }

  const {
    overview,
    deptCounts,
    siteCounts,
    attStats,
    pendingLeaves,
    pendingLeavesTotal,
    pendingOvertime,
    pendingOtTotal,
    shifts,
    upcomingHolidays,
    recentAudits,
    today,
  } = data;

  return (
    <div className="space-y-5">
      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <KpiCard
          label="Total Employees"
          value={overview.totalEmployees ?? 0}
          subtext={`${overview.activeEmployees ?? 0} Active`}
          icon={Users}
          tone="bg-blue-50 text-blue-700"
        />
        <KpiCard
          label="Today's Attendance"
          value={attStats.present + attStats.late + attStats.halfDay}
          subtext={`${attStats.late} Late • ${attStats.onLeave} On Leave • ${attStats.absent} Unmarked`}
          icon={Clock}
          tone="bg-emerald-50 text-emerald-700"
        />
        <KpiCard
          label="Pending Approvals"
          value={pendingLeavesTotal + pendingOtTotal}
          subtext={`${pendingLeavesTotal} Leave • ${pendingOtTotal} Overtime`}
          icon={PlaneTakeoff}
          tone="bg-amber-50 text-amber-700"
        />
        <KpiCard
          label="Org Structure"
          value={`${overview.totalDepartments ?? 0} / ${overview.totalSites ?? 0}`}
          subtext={`${shifts.length} Active Shifts`}
          icon={Building2}
          tone="bg-purple-50 text-purple-700"
        />
      </div>

      {/* Today's Attendance Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-black text-slate-900">
            Today&apos;s Attendance Snapshot ({today})
          </h2>
          <Link
            to={`${basePath}/attendance`}
            className="text-xs font-bold text-[#5A0000] hover:underline"
          >
            Open Attendance →
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/70">
            <p className="text-[11px] font-bold text-emerald-700">Present</p>
            <p className="text-xl font-black text-emerald-900">{attStats.present}</p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/70">
            <p className="text-[11px] font-bold text-amber-700">Late</p>
            <p className="text-xl font-black text-amber-900">{attStats.late}</p>
          </div>
          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/70">
            <p className="text-[11px] font-bold text-sky-700">Half-Day</p>
            <p className="text-xl font-black text-sky-900">{attStats.halfDay}</p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200/70">
            <p className="text-[11px] font-bold text-indigo-700">On Leave</p>
            <p className="text-xl font-black text-indigo-900">{attStats.onLeave}</p>
          </div>
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200/70">
            <p className="text-[11px] font-bold text-rose-700">Absent / Unmarked</p>
            <p className="text-xl font-black text-rose-900">{attStats.absent}</p>
          </div>
        </div>
      </div>

      {/* All-Employees Monthly Attendance Calendar (Matches Admin Screenshot) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <CalendarDays size={15} className="text-[#5A0000]" /> Monthly Attendance Calendar (All Employees)
            </h2>
            <p className="text-xs text-slate-500">
              Click any employee&apos;s day badge to view punch-in/out times, location, and selfies.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={calMonthYear.month}
              onChange={(e) => setCalMonthYear((p) => ({ ...p, month: Number(e.target.value) }))}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {new Date(2026, idx, 1).toLocaleString("en", { month: "long" })}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={calMonthYear.year}
              onChange={(e) => setCalMonthYear((p) => ({ ...p, year: Number(e.target.value) }))}
              className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            />
            <Link to={`${basePath}/attendance`} className="text-xs font-bold text-[#5A0000] hover:underline ml-1">
              Full Attendance →
            </Link>
          </div>
        </div>
        {calLoading ? (
          <LoadingState text="Loading monthly attendance calendar..." />
        ) : (
          <AttendanceCalendarGrid
            year={calMonthYear.year}
            month={calMonthYear.month}
            employees={calData.employees || []}
            holidays={calData.holidays || []}
            isSelf={false}
          />
        )}
      </div>

      {/* Department & Site Summaries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Building2 size={15} className="text-[#5A0000]" /> Department Summary
            </h2>
            <Link to={`${basePath}/departments`} className="text-xs font-bold text-[#5A0000] hover:underline">
              Manage
            </Link>
          </div>
          {deptCounts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No active departments.</p>
          ) : (
            <div className="space-y-2">
              {deptCounts.slice(0, 6).map((d) => (
                <div key={d.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-bold text-slate-800">{d.name} <span className="font-mono text-slate-400">({d.code})</span></span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">{d.count} staff</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <MapPin size={15} className="text-[#5A0000]" /> Site-Wise Employee Summary
            </h2>
          </div>
          {siteCounts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No active sites.</p>
          ) : (
            <div className="space-y-2">
              {siteCounts.slice(0, 6).map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-bold text-slate-800">{s.name} <span className="font-mono text-slate-400">({s.code})</span></span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-bold text-slate-700">{s.count} staff</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pending Leaves & Overtime */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <PlaneTakeoff size={15} className="text-[#5A0000]" /> Pending Leave Approvals
            </h2>
            <Link to={`${basePath}/leaves`} className="text-xs font-bold text-[#5A0000] hover:underline">
              Review All
            </Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No pending leave applications.</p>
          ) : (
            <div className="space-y-2">
              {pendingLeaves.slice(0, 5).map((l) => (
                <div key={l._id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <div>
                    <p className="font-bold text-slate-900">{l.employeeId?.fullName || "—"}</p>
                    <p className="text-[11px] text-slate-500">{l.leaveTypeId?.name} • {l.fromDate} → {l.toDate} ({l.totalDays}d)</p>
                  </div>
                  <StatusBadge status={l.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <TimerReset size={15} className="text-[#5A0000]" /> Pending Overtime Approvals
            </h2>
            <Link to={`${basePath}/overtime`} className="text-xs font-bold text-[#5A0000] hover:underline">
              Review All
            </Link>
          </div>
          {pendingOvertime.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No pending overtime requests.</p>
          ) : (
            <div className="space-y-2">
              {pendingOvertime.slice(0, 5).map((o) => (
                <div key={o._id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <div>
                    <p className="font-bold text-slate-900">{o.employeeId?.fullName || "—"}</p>
                    <p className="text-[11px] text-slate-500">{o.workDate} • {o.requestedHours}h requested</p>
                  </div>
                  <StatusBadge status={o.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Shifts, Holidays & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <CalendarClock size={15} className="text-[#5A0000]" /> Active Shifts
            </h2>
          </div>
          {shifts.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No active shifts.</p>
          ) : (
            <div className="space-y-2">
              {shifts.slice(0, 5).map((s) => (
                <div key={s._id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-bold text-slate-800">{s.name}</span>
                  <span className="font-mono text-slate-600">{s.startTime}–{s.endTime}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <CalendarDays size={15} className="text-[#5A0000]" /> Upcoming Holidays
            </h2>
            <Link to={`${basePath}/holidays`} className="text-xs font-bold text-[#5A0000] hover:underline">Calendar</Link>
          </div>
          {upcomingHolidays.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No upcoming holidays.</p>
          ) : (
            <div className="space-y-2">
              {upcomingHolidays.slice(0, 5).map((h) => (
                <div key={h._id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-bold text-slate-800">{h.name}</span>
                  <span className="font-mono text-[#5A0000]">{h.date}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck size={15} className="text-[#5A0000]" /> Recent Activities
            </h2>
            <Link to={`${basePath}/audit-logs`} className="text-xs font-bold text-[#5A0000] hover:underline">Logs</Link>
          </div>
          {recentAudits.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No recent activities.</p>
          ) : (
            <div className="space-y-2">
              {recentAudits.slice(0, 5).map((a) => (
                <div key={a._id} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-mono font-bold text-slate-800 truncate pr-2">{a.action}</span>
                  <span className="text-[11px] text-slate-500 shrink-0">{a.actorLoginId || "—"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
