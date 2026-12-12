import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, MapPin, X, Camera, Clock, LogIn, LogOut, ArrowRight } from "lucide-react";
import hrmsApi from "../services/hrmsApi";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const FULL_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const CODE_MAP = {
  Present: {
    code: "P",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-300",
    cardCls: "border-emerald-300 bg-emerald-50/75 hover:border-emerald-500",
  },
  Late: {
    code: "L",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-300",
    cardCls: "border-emerald-300 bg-emerald-50/75 hover:border-emerald-500",
  },
  "Half-Day": {
    code: "H",
    cls: "bg-amber-100 text-amber-800 border-amber-300",
    cardCls: "border-amber-300 bg-amber-50/60 hover:border-amber-500",
  },
  Absent: {
    code: "A",
    cls: "bg-rose-100 text-rose-800 border-rose-300",
    cardCls: "border-rose-300 bg-rose-50/75 hover:border-rose-500",
  },
  "On Leave": {
    code: "LEAVE",
    cls: "bg-red-600 text-white border-red-700",
    cardCls: "border-red-700 bg-red-600 text-white hover:border-red-800",
  },
};

const formatTime = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const formatPrettyDate = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const formatHoursMins = (mins) => {
  const m = Number(mins || 0);
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${hh}h ${mm}m`;
};

const formatLocationLabel = (loc) => {
  if (!loc) return "—";
  if (loc.address) return loc.address;
  if (loc.latitude != null && loc.longitude != null) {
    return `${loc.latitude}°, ${loc.longitude}°`;
  }
  return "—";
};

const findApprovedLeaveForDate = (emp, dateStr) =>
  (emp?.leaves || []).find(
    (lv) => lv.status === "Approved" && lv.fromDate <= dateStr && dateStr <= lv.toDate
  ) || null;

export default function AttendanceCalendarGrid({
  year,
  month,
  employees = [],
  holidays = [],
  isSelf = false,
}) {
  const daysInMonth = new Date(year, month, 0).getDate();
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const holidayMap = new Map((holidays || []).map((h) => [h.date, h.name || "Holiday"]));

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;

  const [selected, setSelected] = useState(null);
  const [hovered, setHovered] = useState(null); // { emp, dateStr, record, top, left }
  const hoverTimerRef = useRef(null);

  const activePreview = selected || hovered;
  const [photos, setPhotos] = useState({ inUrl: "", outUrl: "" });

  const openHoverCard = (e, emp, dateStr, rec) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const cardW = 300;
    const cardH = 340;
    const left = Math.min(
      Math.max(12, rect.left + rect.width / 2 - cardW / 2),
      window.innerWidth - cardW - 12
    );
    const showAbove = rect.bottom + cardH + 12 > window.innerHeight && rect.top > cardH + 12;
    const top = showAbove ? rect.top - cardH - 8 : rect.bottom + 8;
    setHovered({ emp, dateStr, record: rec, top, left });
  };

  const scheduleCloseHover = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => setHovered(null), 150);
  };

  const cancelCloseHover = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
  };

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const createdUrls = [];
    setPhotos({ inUrl: "", outUrl: "" });

    if (!activePreview?.record) return undefined;
    const { checkInPhotoFileId, checkOutPhotoFileId } = activePreview.record;

    (async () => {
      try {
        const [inUrl, outUrl] = await Promise.all([
          checkInPhotoFileId
            ? hrmsApi.fetchPhotoBlobUrl(checkInPhotoFileId, isSelf)
            : "",
          checkOutPhotoFileId
            ? hrmsApi.fetchPhotoBlobUrl(checkOutPhotoFileId, isSelf)
            : "",
        ]);
        if (inUrl) createdUrls.push(inUrl);
        if (outUrl) createdUrls.push(outUrl);
        if (active) setPhotos({ inUrl, outUrl });
      } catch {
        // Ignore unauthorized or missing blob
      }
    })();

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [activePreview?.record?._id, activePreview?.record?.checkInPhotoFileId, activePreview?.record?.checkOutPhotoFileId, isSelf]);

  const dayColumns = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dateStr = `${ym}-${String(day).padStart(2, "0")}`;
    const dow = new Date(year, month - 1, day).getDay();
    return {
      day,
      dateStr,
      dow,
      wk: WEEKDAYS[dow],
      isSunday: dow === 0,
      isWeekend: dow === 6,
    };
  });

  const firstDayDow = new Date(year, month - 1, 1).getDay();
  const selfEmp = employees?.[0];

  const isPastUnmarkedAbsent = (emp, dateStr, isWeekend, holidayName) => {
    if (isWeekend || holidayName) return false;
    if (dateStr >= todayStr) return false;
    if (emp?.dateOfJoining && dateStr < emp.dateOfJoining) return false;
    return true;
  };

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600">
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">P / L</span> Checked-In (Green)</span>
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">H</span> Half-Day</span>
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300">A</span> Not Marked</span>
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-red-600 text-white border border-red-700">LEAVE</span> Approved Leave</span>
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">WO</span> Week Off</span>
        <span className="inline-flex items-center gap-1"><span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">HL</span> Holiday</span>
      </div>

      {/* Employee Self View: Full 7-Column Visual Monthly Calendar */}
      {isSelf ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-2xs">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {FULL_WEEKDAYS.map((wd, idx) => (
              <div
                key={wd}
                className={`py-1.5 text-center text-[11px] font-bold uppercase tracking-wide rounded-lg ${
                  idx === 0 || idx === 6 ? "bg-rose-50/70 text-rose-600" : "bg-slate-50 text-slate-600"
                }`}
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {Array.from({ length: firstDayDow }, (_, idx) => (
              <div key={`empty-${idx}`} className="hidden md:block min-h-[104px] rounded-xl bg-slate-50/50 border border-dashed border-slate-100" />
            ))}

            {dayColumns.map((col) => {
              const rec = selfEmp?.days?.[col.dateStr];
              const holidayName = holidayMap.get(col.dateStr) || (col.isSunday ? "Holiday" : null);
              const leaveApp = !rec && !holidayName ? findApprovedLeaveForDate(selfEmp, col.dateStr) : null;
              const isAbsentUnmarked = !rec && !leaveApp && isPastUnmarkedAbsent(selfEmp, col.dateStr, col.isWeekend, holidayName);
              const meta = rec ? CODE_MAP[rec.status] || { code: "?", cls: "bg-slate-100 text-slate-700", cardCls: "border-slate-200 bg-white" } : null;
              const isToday = col.dateStr === todayStr;

              if (rec) {
                return (
                  <button
                    key={col.dateStr}
                    type="button"
                    onMouseEnter={(e) => openHoverCard(e, selfEmp, col.dateStr, rec)}
                    onMouseLeave={scheduleCloseHover}
                    onClick={() => {
                      setHovered(null);
                      setSelected({ emp: selfEmp, dateStr: col.dateStr, record: rec });
                    }}
                    className={`min-h-[104px] rounded-xl border p-2.5 text-left transition flex flex-col justify-between cursor-pointer shadow-2xs ${meta.cardCls} ${
                      isToday ? "ring-2 ring-[#8b1a2b]/60" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`text-xs font-black ${isToday ? "text-[#8b1a2b]" : "text-slate-800"}`}>
                        {col.day} <span className="text-[10px] font-semibold text-slate-400 md:hidden">{col.wk}</span>
                      </span>
                      <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${meta.cls}`}>
                        {rec.status}
                      </span>
                    </div>

                    <div className="space-y-1 mt-1.5 text-[10px]">
                      <div className="flex items-center justify-between text-slate-700">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <LogIn size={10} /> In
                        </span>
                        <span className="font-mono font-bold">{formatTime(rec.checkInAt)}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-700">
                        <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                          <LogOut size={10} /> Out
                        </span>
                        <span className="font-mono font-bold">{formatTime(rec.checkOutAt)}</span>
                      </div>
                    </div>

                    <div className="mt-1.5 pt-1 border-t border-slate-200/70 flex items-center justify-between text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Clock size={10} /> {formatHoursMins(rec.workingMinutes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {(rec.checkInLocation?.latitude != null || rec.geofenceVerified) && (
                          <MapPin size={10} className="text-emerald-600" />
                        )}
                        {(rec.checkInPhotoFileId || rec.checkOutPhotoFileId) && (
                          <Camera size={10} className="text-slate-600" />
                        )}
                      </span>
                    </div>
                  </button>
                );
              }

              if (leaveApp) {
                return (
                  <div
                    key={col.dateStr}
                    className={`min-h-[104px] rounded-xl border border-red-700 bg-red-600 text-white p-2.5 flex flex-col justify-between ${
                      isToday ? "ring-2 ring-[#8b1a2b]/60" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">{col.day}</span>
                      <span className="px-1.5 py-0.5 rounded bg-red-700 border border-red-500 text-white text-[10px] font-bold">
                        LEAVE
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-white/95 text-center">
                      Approved Leave
                    </div>
                  </div>
                );
              }

              if (isAbsentUnmarked) {
                return (
                  <div
                    key={col.dateStr}
                    className="min-h-[104px] rounded-xl border border-rose-300 bg-rose-50/75 p-2.5 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-rose-900">{col.day}</span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[10px] font-bold">
                        A
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-rose-700">Absent / Not Marked</div>
                  </div>
                );
              }

              if (holidayName) {
                return (
                  <div
                    key={col.dateStr}
                    className={`min-h-[104px] rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 flex flex-col justify-between ${
                      isToday ? "ring-2 ring-[#8b1a2b]/60" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-slate-800">{col.day}</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">HL</span>
                    </div>
                    <div className="text-[10px] font-semibold text-amber-900 line-clamp-2">{holidayName}</div>
                  </div>
                );
              }

              if (col.isWeekend) {
                return (
                  <div
                    key={col.dateStr}
                    className={`min-h-[104px] rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 flex flex-col justify-between ${
                      isToday ? "ring-2 ring-[#8b1a2b]/60" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-500">{col.day}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-500 text-[10px] font-bold">WO</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium">Week Off</div>
                  </div>
                );
              }

              return (
                <div
                  key={col.dateStr}
                  className={`min-h-[104px] rounded-xl border border-slate-200/70 bg-white p-2.5 flex flex-col justify-between ${
                    isToday ? "ring-2 ring-[#8b1a2b]/60 border-[#8b1a2b]/40" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold ${isToday ? "text-[#8b1a2b]" : "text-slate-700"}`}>
                      {col.day}
                    </span>
                    {isToday && (
                      <span className="px-1.5 py-0.5 rounded bg-[#8b1a2b]/10 text-[#8b1a2b] text-[9px] font-bold">Today</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-300">{isToday ? "Not checked in yet" : "Upcoming"}</div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Admin Multi-Employee 31-Day Matrix */
        <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
          <table className="w-full border-collapse text-[11px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="py-2 px-2.5 text-left font-bold text-slate-600 sticky left-0 bg-slate-50 z-10 border-r border-slate-200">#</th>
                <th className="py-2 px-2.5 text-left font-bold text-slate-700 sticky left-7 bg-slate-50 z-10 border-r border-slate-200 min-w-[140px]">Employee (Code)</th>
                <th className="py-2 px-2.5 text-left font-bold text-slate-600 border-r border-slate-200 min-w-[90px]">Department</th>
                {dayColumns.map((col) => (
                  <th
                    key={col.dateStr}
                    className={`py-1.5 px-1 text-center font-bold min-w-[28px] ${
                      col.isSunday || col.isWeekend ? "text-rose-600" : "text-slate-600"
                    }`}
                  >
                    <div>{col.day}</div>
                    <div className="text-[9px] font-semibold">{col.wk}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={3 + dayColumns.length} className="py-8 text-center text-slate-400">
                    No active employees found.
                  </td>
                </tr>
              ) : employees.map((emp, idx) => (
                <tr key={emp.employeeId} className="hover:bg-slate-50/60">
                  <td className="py-2 px-2.5 text-slate-500 font-semibold sticky left-0 bg-white z-10 border-r border-slate-200">{idx + 1}</td>
                  <td className="py-2 px-2.5 sticky left-7 bg-white z-10 border-r border-slate-200">
                    <div className="font-bold text-slate-900 leading-tight">{emp.fullName}</div>
                    <div className="text-[10px] font-mono text-slate-500">({emp.employeeCode})</div>
                  </td>
                  <td className="py-2 px-2.5 text-slate-600 border-r border-slate-200">{emp.departmentName || "—"}</td>
                  {dayColumns.map((col) => {
                    const rec = emp.days?.[col.dateStr];
                    const holidayName = holidayMap.get(col.dateStr) || (col.isSunday ? "Holiday" : null);
                    const leaveApp = !rec && !holidayName ? findApprovedLeaveForDate(emp, col.dateStr) : null;
                    const isAbsentUnmarked = !rec && !leaveApp && isPastUnmarkedAbsent(emp, col.dateStr, col.isWeekend, holidayName);
                    const isHoveredCell =
                      hovered?.emp?.employeeId === emp.employeeId && hovered?.dateStr === col.dateStr;

                    if (rec) {
                      const meta = CODE_MAP[rec.status] || { code: "?", cls: "bg-slate-100 text-slate-700" };
                      const isLeaveRec = rec.status === "On Leave";
                      return (
                        <td key={col.dateStr} className="p-0.5 text-center">
                          <button
                            type="button"
                            onMouseEnter={(e) => openHoverCard(e, emp, col.dateStr, rec)}
                            onMouseLeave={scheduleCloseHover}
                            onClick={() => {
                              setHovered(null);
                              setSelected({ emp, dateStr: col.dateStr, record: rec });
                            }}
                            className={`${isLeaveRec ? "min-w-[2.4rem] px-1 text-[9px] tracking-tight" : "w-6 text-[10px]"} h-6 rounded-md font-black border cursor-pointer transition inline-flex items-center justify-center ${meta.cls} ${
                              isHoveredCell ? "ring-2 ring-emerald-600 scale-105" : "hover:ring-2 hover:ring-[#5A0000]/30"
                            }`}
                          >
                            {meta.code}
                          </button>
                        </td>
                      );
                    }
                    if (leaveApp) {
                      return (
                        <td key={col.dateStr} className="p-0.5 text-center">
                          <span
                            title={`${col.dateStr}: Approved Leave`}
                            className="inline-flex items-center justify-center min-w-[2.4rem] px-1 h-6 rounded-md bg-red-600 border border-red-700 text-white text-[9px] font-black tracking-tight"
                          >
                            LEAVE
                          </span>
                        </td>
                      );
                    }
                    if (isAbsentUnmarked) {
                      return (
                        <td key={col.dateStr} className="p-0.5 text-center">
                          <span
                            title={`${col.dateStr}: Absent / Not Marked`}
                            className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-rose-100 border border-rose-300 text-rose-800 text-[9px] font-black"
                          >
                            A
                          </span>
                        </td>
                      );
                    }
                    if (holidayName) {
                      return (
                        <td key={col.dateStr} className="p-0.5 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-amber-100 text-amber-800 text-[9px] font-bold">HL</span>
                        </td>
                      );
                    }
                    if (col.isWeekend) {
                      return (
                        <td key={col.dateStr} className="p-0.5 text-center">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-100 text-slate-400 text-[9px] font-semibold">WO</span>
                        </td>
                      );
                    }
                    return (
                      <td key={col.dateStr} className="p-0.5 text-center text-slate-300">·</td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Floating Hover Detail Popover (Matches Admin Screenshot) */}
      {hovered && !selected && (
        <div
          onMouseEnter={cancelCloseHover}
          onMouseLeave={scheduleCloseHover}
          style={{ top: hovered.top, left: hovered.left, width: 300 }}
          className="fixed z-50 bg-white rounded-2xl p-4 space-y-3 shadow-2xl border border-slate-200 text-xs"
        >
          <div>
            <h4 className="text-sm font-black text-slate-900 leading-tight">{hovered.emp.fullName}</h4>
            <p className="text-[11px] text-slate-500">{formatPrettyDate(hovered.dateStr)}</p>
          </div>

          <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
            <CheckCircle2 size={14} />
            <span>
              {hovered.record.status}
              {hovered.record.geofenceVerified
                ? " • Geo verified"
                : hovered.record.checkInLocation?.latitude != null
                ? " • GPS saved"
                : ""}
            </span>
          </div>

          <div className="space-y-1 border-t border-slate-100 pt-2">
            <div className="flex justify-between"><span className="text-slate-500">Punch-in</span><strong className="text-slate-900">{formatTime(hovered.record.checkInAt)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Punch-out</span><strong className="text-slate-900">{formatTime(hovered.record.checkOutAt)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Working hours</span><strong className="text-slate-900">{formatHoursMins(hovered.record.workingMinutes)}</strong></div>
          </div>

          <div className="flex items-start gap-1.5 text-[11px] text-slate-600 font-medium">
            <MapPin size={13} className="text-emerald-600 shrink-0 mt-0.5" />
            <span className="line-clamp-2">
              {hovered.record.geofenceVerified
                ? "Within allowed office radius"
                : formatLocationLabel(hovered.record.checkInLocation) !== "—"
                ? formatLocationLabel(hovered.record.checkInLocation)
                : "Office attendance"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="text-center space-y-1">
              {photos.inUrl ? (
                <img src={photos.inUrl} alt="Check-in selfie" className="w-full h-20 object-cover rounded-xl border border-slate-200" />
              ) : (
                <div className="w-full h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                  <Camera size={16} />
                </div>
              )}
              <div className="text-[10px] font-bold text-slate-700">Check-in selfie</div>
              <div className="text-[10px] text-slate-500">{formatTime(hovered.record.checkInAt)}</div>
            </div>
            <div className="text-center space-y-1">
              {photos.outUrl ? (
                <img src={photos.outUrl} alt="Check-out selfie" className="w-full h-20 object-cover rounded-xl border border-slate-200" />
              ) : (
                <div className="w-full h-20 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                  <Camera size={16} />
                </div>
              )}
              <div className="text-[10px] font-bold text-slate-700">Check-out selfie</div>
              <div className="text-[10px] text-slate-500">{formatTime(hovered.record.checkOutAt)}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const target = hovered;
              setHovered(null);
              setSelected({ emp: target.emp, dateStr: target.dateStr, record: target.record });
            }}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8b1a2b] hover:underline cursor-pointer pt-1"
          >
            View full detail <ArrowRight size={12} />
          </button>
        </div>
      )}

      {/* Pinned Full Detail Modal (On Click) */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3.5 shadow-2xl border border-slate-200 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-sm font-black text-slate-900">{selected.emp.fullName}</h4>
                <p className="text-[11px] text-slate-500">
                  {formatPrettyDate(selected.dateStr)} • <span className="font-mono">{selected.emp.employeeCode}</span>
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
              <CheckCircle2 size={14} />
              <span>
                {selected.record.status}
                {selected.record.geofenceVerified ? " • Geo verified" : ""}
              </span>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
              <div className="flex justify-between"><span className="text-slate-500">Punch-in</span><strong>{formatTime(selected.record.checkInAt)}</strong></div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">In Location</span>
                <span className="text-right font-medium text-slate-700">{formatLocationLabel(selected.record.checkInLocation)}</span>
              </div>
              <div className="border-t border-slate-200/70 pt-1.5 flex justify-between"><span className="text-slate-500">Punch-out</span><strong>{formatTime(selected.record.checkOutAt)}</strong></div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500 shrink-0">Out Location</span>
                <span className="text-right font-medium text-slate-700">{formatLocationLabel(selected.record.checkOutLocation)}</span>
              </div>
              <div className="border-t border-slate-200/70 pt-1.5 flex justify-between"><span className="text-slate-500">Working hours</span><strong>{formatHoursMins(selected.record.workingMinutes)}</strong></div>
            </div>

            {selected.record.geofenceVerified && (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-semibold">
                <MapPin size={13} className="text-emerald-600 shrink-0" />
                <span>
                  Within allowed office radius
                  {selected.record.checkInDistanceMeters !== null && selected.record.checkInDistanceMeters !== undefined
                    ? ` (${selected.record.checkInDistanceMeters}m)`
                    : ""}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="text-center space-y-1">
                {photos.inUrl ? (
                  <img src={photos.inUrl} alt="Check-in selfie" className="w-full h-24 object-cover rounded-xl border border-slate-200" />
                ) : (
                  <div className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                    <Camera size={18} />
                  </div>
                )}
                <div className="font-bold text-slate-700">Check-in selfie</div>
                <div className="text-[10px] text-slate-500">{formatTime(selected.record.checkInAt)}</div>
              </div>
              <div className="text-center space-y-1">
                {photos.outUrl ? (
                  <img src={photos.outUrl} alt="Check-out selfie" className="w-full h-24 object-cover rounded-xl border border-slate-200" />
                ) : (
                  <div className="w-full h-24 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                    <Camera size={18} />
                  </div>
                )}
                <div className="font-bold text-slate-700">Check-out selfie</div>
                <div className="text-[10px] text-slate-500">{formatTime(selected.record.checkOutAt)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
