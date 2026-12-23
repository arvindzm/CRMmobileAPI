import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import {
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Calendar,
  ArrowRight,
  ExternalLink,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  Briefcase,
  PlaneTakeoff,
  FileText,
  IndianRupee,
  Loader2,
  AlertCircle,
  CalendarDays,
  Lock,
} from "lucide-react";
import { OFFICE_MODULE_DEFINITIONS } from "../../components/office/OfficeSidebar";
import hrmsApi from "../../../hrms/services/hrmsApi";
import { API_ORIGIN } from "../../../services/api";

const resolvePhotoUrl = (path) => {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
};

const formatTime = (iso) => {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
};

const formatHours = (mins) => {
  const m = Number(mins || 0);
  return `${Math.round((m / 60) * 10) / 10}h`;
};

export default function OfficeDashboard() {
  const { syncPermissions, currentUser: contextUser } = useOutletContext() || {};

  let currentUser = contextUser;
  if (!currentUser || !currentUser.loginId) {
    try {
      currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      currentUser = {};
    }
  }
  const userPermissions = Array.isArray(currentUser?.permissions)
    ? currentUser.permissions
    : [];

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [attData, setAttData] = useState(null);
  const [leaveData, setLeaveData] = useState(null);
  const [latestPayslip, setLatestPayslip] = useState(null);
  const [payslipRestricted, setPayslipRestricted] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    setPayslipRestricted(false);

    const currentYear = new Date().getFullYear();
    const [attRes, leaveRes, slipRes] = await Promise.allSettled([
      hrmsApi.getMyAttendance(),
      hrmsApi.getMyLeaves(),
      hrmsApi.listPayslips({ year: currentYear }),
    ]);

    let fatalErrors = 0;

    if (attRes.status === "fulfilled") {
      setAttData(attRes.value?.data || null);
    } else {
      setAttData(null);
      const status = attRes.reason?.response?.status;
      if (status !== 404) fatalErrors += 1;
    }

    if (leaveRes.status === "fulfilled") {
      setLeaveData(leaveRes.value?.data || null);
    } else {
      setLeaveData(null);
      const status = leaveRes.reason?.response?.status;
      if (status !== 404) fatalErrors += 1;
    }

    if (slipRes.status === "fulfilled") {
      const list = slipRes.value?.data || [];
      setLatestPayslip(list[0] || null);
    } else {
      setLatestPayslip(null);
      const status = slipRes.reason?.response?.status;
      if (status === 403) {
        setPayslipRestricted(true);
      } else if (status !== 404) {
        fatalErrors += 1;
      }
    }

    if (fatalErrors >= 2) {
      setErrorMsg("Unable to load live HRMS summary. Please retry.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void loadDashboard();
    });
    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  // Filter authorized submodules
  const authorizedModules = OFFICE_MODULE_DEFINITIONS.filter((m) => !m.isSingle)
    .map((mod) => {
      const allowed = (mod.submodules || []).filter(
        (sub) =>
          userPermissions.includes(sub.permissionKey) ||
          (sub.altPermissionKey && userPermissions.includes(sub.altPermissionKey))
      );
      return { ...mod, submodules: allowed };
    })
    .filter((mod) => mod.submodules.length > 0);

  const hasAnyPermissions = authorizedModules.length > 0;

  const emp = attData?.employee || null;
  const todayRecord = attData?.todayRecord || null;
  const activeShift = attData?.activeShift || null;
  const counts = attData?.monthlySummary?.counts || {};
  const totalWorkingMinutes = attData?.monthlySummary?.totalWorkingMinutes || 0;
  const todayYmd = attData?.today || "";

  const upcomingHolidays = (attData?.holidays || []).filter(
    (h) => !todayYmd || h.date >= todayYmd
  );

  const balances = leaveData?.balances || [];
  const findLeaveBalance = (code) =>
    balances.find((b) => String(b.leaveTypeId?.code || "").toUpperCase() === code) || null;
  const plBal = findLeaveBalance("PL");
  const ulBal = findLeaveBalance("UL");

  const displayName = emp?.fullName || currentUser.name || "Employee";
  const displayCode = emp?.employeeCode || currentUser.employeeCode || currentUser.loginId || "—";
  const displayDept = emp?.departmentId?.name || currentUser.userType || "Office Staff";
  const displayDesig = emp?.designation || currentUser.userType || "Staff";
  const displayJoining = emp?.joiningDate || currentUser.joiningDate || "—";
  const displaySite = emp?.siteId?.name || "Not Assigned";
  const photoUrl = resolvePhotoUrl(currentUser.identity?.photo);

  const todayStatusLabel = todayRecord?.checkOutAt
    ? "Checked Out"
    : todayRecord?.checkInAt
    ? "Checked In"
    : "Not Checked In";

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans antialiased text-slate-800">
      {/* Premium Welcome & Profile Banner */}
      <div className="bg-gradient-to-r from-[#5A0000] via-[#6B0F12] to-[#7B1113] rounded-2xl p-5 sm:p-7 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={displayName}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white/30 shadow-sm shrink-0 bg-white/10"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/25 text-white font-black text-xl flex items-center justify-center shrink-0">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-white/15 tracking-wide uppercase">
                  Employee Portal
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-black/20 font-mono">
                  {displayCode}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white truncate">
                Welcome back, {displayName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/85">
                <span className="inline-flex items-center gap-1">
                  <Briefcase size={12} className="text-white/70" />
                  {displayDept} • {displayDesig}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar size={12} className="text-white/70" />
                  Joined: {displayJoining}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={12} className="text-white/70" />
                  Site: {displaySite}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {syncPermissions && (
              <button
                type="button"
                onClick={syncPermissions}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all cursor-pointer border border-white/20"
                title="Refresh permission assignments from server"
              >
                <RotateCcw size={13} />
                <span>Sync Access</span>
              </button>
            )}
            <Link
              to="/office/attendance"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#5A0000] text-xs font-bold shadow-xs hover:bg-slate-100"
            >
              My Attendance <ArrowRight size={13} />
            </Link>
            <Link
              to="/office/leaves"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-bold hover:bg-white/25"
            >
              My Leaves <ArrowRight size={13} />
            </Link>
            <Link
              to="/office/payslips"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 text-white border border-white/25 text-xs font-bold hover:bg-white/25"
            >
              My Payslips <ArrowRight size={13} />
            </Link>
          </div>
        </div>
        <div className="absolute right-0 bottom-0 translate-x-10 translate-y-10 w-64 h-64 rounded-full bg-white/5 pointer-events-none" />
      </div>

      {/* Loading / Error State */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 flex items-center justify-center gap-2.5 text-xs font-semibold text-slate-500 shadow-2xs">
          <Loader2 size={16} className="animate-spin text-[#5A0000]" />
          <span>Loading your attendance, leave &amp; payslip summary...</span>
        </div>
      ) : errorMsg ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800 font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="px-3.5 py-1.5 rounded-xl bg-rose-700 text-white font-bold cursor-pointer hover:bg-rose-800"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* Today's Attendance & Latest Payslip */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Clock size={16} className="text-[#5A0000]" />
                    Today&apos;s Attendance {todayYmd ? `(${todayYmd})` : ""}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Shift:{" "}
                    <strong>
                      {activeShift
                        ? `${activeShift.name} (${activeShift.startTime} – ${activeShift.endTime})`
                        : "Default Shift"}
                    </strong>{" "}
                    • Site: <strong>{displaySite}</strong>
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                    todayRecord?.checkOutAt
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : todayRecord?.checkInAt
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  {todayStatusLabel}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                    <LogIn size={11} className="text-emerald-600" /> Check-In
                  </div>
                  <div className="text-sm font-mono font-black text-slate-900 mt-1">
                    {formatTime(todayRecord?.checkInAt)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                    <LogOut size={11} className="text-amber-600" /> Check-Out
                  </div>
                  <div className="text-sm font-mono font-black text-slate-900 mt-1">
                    {formatTime(todayRecord?.checkOutAt)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Worked Today
                  </div>
                  <div className="text-sm font-mono font-black text-[#5A0000] mt-1">
                    {formatHours(todayRecord?.workingMinutes)}
                  </div>
                </div>
              </div>
            </div>

            {/* Latest Payslip Card (Permission-Aware) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <IndianRupee size={16} className="text-[#5A0000]" />
                  Latest Payslip
                </h2>
                {latestPayslip && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {latestPayslip.status}
                  </span>
                )}
              </div>

              {payslipRestricted ? (
                <div className="py-4 text-xs text-slate-500 flex items-center gap-2">
                  <Lock size={14} className="text-slate-400 shrink-0" />
                  <span>Payslip view permission is not enabled for your role.</span>
                </div>
              ) : !latestPayslip ? (
                <div className="py-4 text-xs text-slate-400 font-semibold">
                  No finalized payslips available for this year yet.
                </div>
              ) : (
                <div className="space-y-1.5 text-xs">
                  <div className="text-[11px] font-mono text-slate-500">
                    Period: <strong className="text-slate-800">{latestPayslip.periodKey}</strong>
                  </div>
                  <div className="text-2xl font-mono font-black text-emerald-700">
                    ₹{Number(latestPayslip.netPayable || 0).toLocaleString("en-IN")}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Paid Days: <strong>{latestPayslip.attendanceSummary?.paidDays ?? 0}</strong> • LOP:{" "}
                    <strong>{latestPayslip.attendanceSummary?.lopDays ?? 0}</strong>
                  </div>
                </div>
              )}

              <Link
                to="/office/payslips"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
              >
                <FileText size={13} /> Open My Payslips
              </Link>
            </div>
          </div>

          {/* Monthly Attendance KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Present</div>
              <div className="text-xl font-black text-emerald-700 mt-1">{counts.Present ?? 0}</div>
              <div className="text-[11px] text-slate-500">This month</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Late</div>
              <div className="text-xl font-black text-amber-700 mt-1">{counts.Late ?? 0}</div>
              <div className="text-[11px] text-slate-500">This month</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Half-Day</div>
              <div className="text-xl font-black text-sky-700 mt-1">{counts["Half-Day"] ?? 0}</div>
              <div className="text-[11px] text-slate-500">This month</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Absent</div>
              <div className="text-xl font-black text-rose-700 mt-1">{counts.Absent ?? 0}</div>
              <div className="text-[11px] text-slate-500">This month</div>
            </div>
            <div className="bg-white rounded-xl p-4 border border-slate-200/80 shadow-2xs col-span-2 sm:col-span-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Working Hours</div>
              <div className="text-xl font-black text-[#5A0000] mt-1">{formatHours(totalWorkingMinutes)}</div>
              <div className="text-[11px] text-slate-500">Logged this month</div>
            </div>
          </div>

          {/* Leave Balance (PL / UL) & Upcoming Holidays */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <PlaneTakeoff size={16} className="text-[#5A0000]" />
                  Leave Balance {leaveData?.fyLabel ? `(${leaveData.fyLabel})` : ""}
                </h2>
                <Link to="/office/leaves" className="text-xs font-bold text-[#5A0000] hover:underline">
                  Apply Leave →
                </Link>
              </div>

              {balances.length === 0 ? (
                <div className="py-4 text-xs text-slate-400 font-semibold">
                  No leave balances initialized yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { code: "PL", label: "Paid Leave (PL)", item: plBal, tone: "border-emerald-200 bg-emerald-50/60 text-emerald-800" },
                    { code: "UL", label: "Unpaid Leave (UL)", item: ulBal, tone: "border-slate-200 bg-slate-50 text-slate-800" },
                  ].map(({ code, label, item, tone }) => {
                    const avail = item
                      ? item.available ?? Math.max(0, Number(item.allocated || 0) - Number(item.used || 0))
                      : 0;
                    return (
                      <div key={code} className={`rounded-xl border p-3.5 ${tone}`}>
                        <div className="text-[11px] font-bold uppercase">{label}</div>
                        <div className="text-2xl font-mono font-black mt-1">{avail}</div>
                        <div className="text-[11px] opacity-80 mt-0.5">
                          Allocated: {item?.allocated ?? 0} • Used: {item?.used ?? 0}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <CalendarDays size={16} className="text-[#5A0000]" />
                  Upcoming Holidays
                </h2>
                <span className="text-[11px] font-semibold text-slate-500">
                  {upcomingHolidays.length} upcoming
                </span>
              </div>

              {upcomingHolidays.length === 0 ? (
                <div className="py-4 text-xs text-slate-400 font-semibold">
                  No upcoming holidays this month (Sundays are weekly holidays).
                </div>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {upcomingHolidays.map((h) => (
                    <div
                      key={h._id || h.date}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs"
                    >
                      <span className="font-bold text-amber-950 truncate">{h.name}</span>
                      <span className="font-mono font-bold text-amber-800 shrink-0 ml-2">{h.date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Main Workspace Section: Authorized Modules or Empty State */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck size={20} className="text-[#5A0000]" />
            <span>Authorized Work Modules</span>
          </h2>
          <span className="text-xs text-slate-500 font-medium">
            {authorizedModules.length} Active Module(s)
          </span>
        </div>

        {!hasAnyPermissions ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center shadow-2xs space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
              <ShieldAlert size={28} />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-black text-slate-900">
                No modules have been assigned. Please contact Admin.
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Your employee account is active, and you can use Attendance, Leaves, and Payslips above. Additional work modules appear here once assigned by the Administrator.
              </p>
            </div>
            {syncPermissions && (
              <button
                type="button"
                onClick={syncPermissions}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                <RotateCcw size={14} />
                <span>Check For New Permissions</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {authorizedModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.moduleKey}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center font-bold">
                        <Icon size={20} />
                      </div>
                      <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        {mod.submodules.length} Authorized
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{mod.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Authorized tools and submodules for {mod.title}.
                      </p>
                    </div>

                    <div className="pt-1 space-y-1.5 border-t border-slate-100">
                      {mod.submodules.map((sub) => {
                        const SubIcon = sub.icon || FileText;
                        return (
                          <Link
                            key={sub.path}
                            to={sub.path}
                            className="flex items-center justify-between p-2 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#5A0000] transition-colors group cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <SubIcon size={14} className="text-slate-400 group-hover:text-[#5A0000]" />
                              <span>{sub.title}</span>
                            </div>
                            <ArrowRight
                              size={12}
                              className="text-slate-300 group-hover:text-[#5A0000] group-hover:translate-x-0.5 transition-transform"
                            />
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <Link
                      to={mod.submodules[0]?.path || "#"}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
                    >
                      <span>Open {mod.title}</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
