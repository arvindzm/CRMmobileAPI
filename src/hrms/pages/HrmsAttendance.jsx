import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { LogIn, LogOut, Check, X as XIcon, Loader2, MapPin, FileEdit, CalendarDays, Eye, Camera } from "lucide-react";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import hrmsApi from "../services/hrmsApi";
import AttendanceCalendarGrid from "../components/AttendanceCalendarGrid";

export default function HrmsAttendance() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_attendance_create", "hrms_attendance_manage");
  const canEdit = hasHrmsAction(me, "hrms_attendance_edit", "hrms_attendance_manage");
  const canApprove = hasHrmsAction(me, "hrms_attendance_approve");
  const [tab, setTab] = useState("daily");
  const [records, setRecords] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [calendarData, setCalendarData] = useState({ employees: [], holidays: [] });
  const [detailRecord, setDetailRecord] = useState(null);
  const [detailPhotos, setDetailPhotos] = useState({ inUrl: "", outUrl: "" });
  const [employees, setEmployees] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [filters, setFilters] = useState({
    workDate: "",
    employeeId: "",
    siteId: "",
    status: "All",
    regularizationStatus: "All",
  });
  const [reviewModal, setReviewModal] = useState({
    open: false,
    record: null,
    remarks: "",
    submitting: false,
  });
  const [monthYear, setMonthYear] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  });

  const [punchModal, setPunchModal] = useState({ open: false, mode: "in" });
  const [punchForm, setPunchForm] = useState({
    employeeId: "",
    siteId: "",
    workDate: new Date().toISOString().slice(0, 10),
    latitude: "",
    longitude: "",
    remarks: "",
  });

  const [regModal, setRegModal] = useState(false);
  const [regForm, setRegForm] = useState({
    employeeId: "",
    workDate: new Date().toISOString().slice(0, 10),
    requestedStatus: "Present",
    reason: "",
  });

  const loadMeta = useCallback(async () => {
    try {
      const [eRes, sRes] = await Promise.all([
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
        hrmsApi.listSites({ activeOnly: "true" }),
      ]);
      setEmployees(eRes.data || []);
      setSites(sRes.data || []);
    } catch {
      // Handled per view
    }
  }, []);

  const loadDaily = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listAttendance(filters);
      setRecords(res.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load attendance." });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadMonthly = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.getMonthlyAttendance({
        month: monthYear.month,
        year: monthYear.year,
        employeeId: filters.employeeId || undefined,
        siteId: filters.siteId || undefined,
      });
      setMonthly(res.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load monthly summary." });
    } finally {
      setLoading(false);
    }
  }, [monthYear, filters.employeeId, filters.siteId]);

  const loadCalendar = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.getAttendanceCalendar({
        month: monthYear.month,
        year: monthYear.year,
        employeeId: filters.employeeId || undefined,
        siteId: filters.siteId || undefined,
      });
      setCalendarData(res.data || { employees: [], holidays: [] });
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load attendance calendar." });
    } finally {
      setLoading(false);
    }
  }, [monthYear, filters.employeeId, filters.siteId]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (tab === "daily") loadDaily();
    else if (tab === "calendar") loadCalendar();
    else loadMonthly();
  }, [tab, loadDaily, loadMonthly, loadCalendar]);

  useEffect(() => {
    let active = true;
    const urls = [];
    setDetailPhotos({ inUrl: "", outUrl: "" });
    if (!detailRecord) return undefined;
    (async () => {
      try {
        const [inUrl, outUrl] = await Promise.all([
          detailRecord.checkInPhotoFileId
            ? hrmsApi.fetchPhotoBlobUrl(detailRecord.checkInPhotoFileId, false)
            : "",
          detailRecord.checkOutPhotoFileId
            ? hrmsApi.fetchPhotoBlobUrl(detailRecord.checkOutPhotoFileId, false)
            : "",
        ]);
        if (inUrl) urls.push(inUrl);
        if (outUrl) urls.push(outUrl);
        if (active) setDetailPhotos({ inUrl, outUrl });
      } catch {
        // Ignore missing/unauthorized
      }
    })();
    return () => {
      active = false;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [detailRecord]);

  const captureBrowserGps = () => {
    if (!navigator.geolocation) {
      setFeedback({ type: "error", text: "Browser geolocation is unavailable." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPunchForm((p) => ({
          ...p,
          latitude: String(pos.coords.latitude.toFixed(6)),
          longitude: String(pos.coords.longitude.toFixed(6)),
        }));
      },
      (err) => {
        setFeedback({ type: "error", text: `GPS error: ${err.message}` });
      }
    );
  };

  const handlePunch = async (e) => {
    e.preventDefault();
    try {
      const fn = punchModal.mode === "in" ? hrmsApi.checkIn : hrmsApi.checkOut;
      const res = await fn(punchForm);
      setFeedback({ type: "success", text: res.message || "Attendance updated." });
      setPunchModal({ open: false, mode: "in" });
      loadDaily();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Punch failed." });
    }
  };

  const handleRequestReg = async (e) => {
    e.preventDefault();
    try {
      await hrmsApi.requestRegularization(regForm);
      setFeedback({ type: "success", text: "Regularization request submitted." });
      setRegModal(false);
      loadDaily();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Request failed." });
    }
  };

  const handleReviewReg = async (decision) => {
    if (!reviewModal.record || reviewModal.submitting) return;
    const trimmed = String(reviewModal.remarks || "").trim();
    if (!trimmed) {
      setFeedback({ type: "error", text: "HR review remarks are required before approving or rejecting." });
      return;
    }
    try {
      setReviewModal((prev) => ({ ...prev, submitting: true }));
      await hrmsApi.reviewRegularization(reviewModal.record._id, {
        decision,
        reviewRemarks: trimmed,
      });
      setFeedback({ type: "success", text: `Regularization ${decision.toLowerCase()}.` });
      setReviewModal({ open: false, record: null, remarks: "", submitting: false });
      loadDaily();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Review failed." });
      setReviewModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const selectedSite = sites.find((s) => s._id === punchForm.siteId);
  const siteMissingGeo =
    selectedSite &&
    (selectedSite.latitude === null ||
      selectedSite.latitude === undefined ||
      selectedSite.longitude === null ||
      selectedSite.longitude === undefined);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "daily" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}
          >
            Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setTab("monthly")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "monthly" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}
          >
            Monthly View
          </button>
          <button
            type="button"
            onClick={() => setTab("calendar")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "calendar" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}
          >
            <CalendarDays size={13} /> Monthly Calendar
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <>
              <button
                type="button"
                onClick={() => setPunchModal({ open: true, mode: "in" })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                <LogIn size={13} /> Check-In
              </button>
              <button
                type="button"
                onClick={() => setPunchModal({ open: true, mode: "out" })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                <LogOut size={13} /> Check-Out
              </button>
            </>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={() => setRegModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
            >
              <FileEdit size={13} /> Regularize
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {tab === "daily" ? (
          <input
            type="date"
            value={filters.workDate}
            onChange={(e) => setFilters({ ...filters, workDate: e.target.value })}
            className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
          />
        ) : (
          <>
            <select
              value={monthYear.month}
              onChange={(e) => setMonthYear({ ...monthYear, month: Number(e.target.value) })}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>Month {m}</option>
              ))}
            </select>
            <input
              type="number"
              value={monthYear.year}
              onChange={(e) => setMonthYear({ ...monthYear, year: Number(e.target.value) })}
              className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            />
          </>
        )}
        <select
          value={filters.employeeId}
          onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
        >
          <option value="">All Employees</option>
          {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
        </select>
        {tab === "daily" && (
          <>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="All">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Late">Late</option>
              <option value="Half-Day">Half-Day</option>
              <option value="Absent">Absent</option>
              <option value="On Leave">On Leave</option>
            </select>
            <select
              value={filters.regularizationStatus}
              onChange={(e) => setFilters({ ...filters, regularizationStatus: e.target.value })}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="All">All Regularizations</option>
              <option value="Pending">Reg: Pending</option>
              <option value="Approved">Reg: Approved</option>
              <option value="Rejected">Reg: Rejected</option>
            </select>
          </>
        )}
      </div>

      {feedback && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"}`}>
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400"><Loader2 size={16} className="inline animate-spin mr-1" /> Loading...</div>
      ) : tab === "daily" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Check-In / Check-Out</th>
                <th className="py-2.5 px-3">Captured Location</th>
                <th className="py-2.5 px-3">Hours / Late</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Regularization</th>
                <th className="py-2.5 px-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.length === 0 ? (
                <tr><td colSpan="8" className="py-8 text-center text-slate-400">No attendance records found.</td></tr>
              ) : records.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono">{r.workDate}</td>
                  <td className="py-2.5 px-3 font-bold">{r.employeeId?.fullName || "—"} <span className="font-mono text-slate-500">({r.employeeId?.employeeCode})</span></td>
                  <td className="py-2.5 px-3 font-mono text-[11px]">
                    <div>
                      <span className="text-emerald-700 font-bold">In:</span>{" "}
                      {r.checkInAt ? new Date(r.checkInAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                    </div>
                    <div>
                      <span className="text-amber-700 font-bold">Out:</span>{" "}
                      {r.checkOutAt ? new Date(r.checkOutAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—"}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] max-w-[210px]">
                    <div className="truncate text-slate-700" title={r.checkInLocation?.address || ""}>
                      <span className="font-bold text-emerald-700">In:</span>{" "}
                      {r.checkInLocation?.address ||
                        (r.checkInLocation?.latitude != null ? `${r.checkInLocation.latitude}, ${r.checkInLocation.longitude}` : "—")}
                    </div>
                    {r.checkOutAt && (
                      <div className="truncate text-slate-600" title={r.checkOutLocation?.address || ""}>
                        <span className="font-bold text-amber-700">Out:</span>{" "}
                        {r.checkOutLocation?.address ||
                          (r.checkOutLocation?.latitude != null ? `${r.checkOutLocation.latitude}, ${r.checkOutLocation.longitude}` : "—")}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3">{Math.round((r.workingMinutes || 0) / 6) / 10}h ({r.lateMinutes || 0}m late)</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800">{r.status}</span>
                  </td>
                  <td className="py-2.5 px-3">
                    {r.regularization?.status === "Pending" ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-amber-700">Pending</span>
                        {canApprove && (
                          <button
                            type="button"
                            onClick={() =>
                              setReviewModal({ open: true, record: r, remarks: "", submitting: false })
                            }
                            className="px-2 py-1 rounded-lg bg-[#5A0000] text-white text-[10px] font-bold cursor-pointer hover:bg-[#420000]"
                          >
                            Review
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-600">
                        <span className="font-semibold">{r.regularization?.status || "None"}</span>
                        {r.regularization?.reviewRemarks ? (
                          <div className="text-[10px] text-slate-400 truncate max-w-[140px]" title={r.regularization.reviewRemarks}>
                            {r.regularization.reviewRemarks}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDetailRecord(r)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      title="View Attendance Details"
                    >
                      <Eye size={12} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === "calendar" ? (
        <AttendanceCalendarGrid
          year={monthYear.year}
          month={monthYear.month}
          employees={calendarData.employees || []}
          holidays={calendarData.holidays || []}
          isSelf={false}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Present</th>
                <th className="py-2.5 px-3">Late</th>
                <th className="py-2.5 px-3">Half-Day</th>
                <th className="py-2.5 px-3">Absent</th>
                <th className="py-2.5 px-3">Total Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthly.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-slate-400">No monthly data found.</td></tr>
              ) : monthly.map((m) => (
                <tr key={m.employeeId} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold">{m.fullName} <span className="font-mono text-slate-500">({m.employeeCode})</span></td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">{m.counts?.Present || 0}</td>
                  <td className="py-2.5 px-3 font-bold text-amber-700">{m.counts?.Late || 0}</td>
                  <td className="py-2.5 px-3 font-bold text-sky-700">{m.counts?.["Half-Day"] || 0}</td>
                  <td className="py-2.5 px-3 font-bold text-rose-700">{m.counts?.Absent || 0}</td>
                  <td className="py-2.5 px-3 font-mono">{Math.round((m.totalWorkingMinutes || 0) / 6) / 10}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {punchModal.open && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handlePunch} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{punchModal.mode === "in" ? "Employee Check-In" : "Employee Check-Out"}</h3>
              <button type="button" onClick={() => setPunchModal({ open: false, mode: "in" })} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <select required value={punchForm.employeeId} onChange={(e) => setPunchForm({ ...punchForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            {punchModal.mode === "in" && (
              <select value={punchForm.siteId} onChange={(e) => setPunchForm({ ...punchForm, siteId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">Use Employee Assigned Site (or select)</option>
                {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            )}
            {siteMissingGeo && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                Geofence coordinates are not configured for {selectedSite.name}. Configure latitude/longitude in Site Master first.
              </div>
            )}
            <input type="date" required value={punchForm.workDate} onChange={(e) => setPunchForm({ ...punchForm, workDate: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" step="any" placeholder="Latitude" value={punchForm.latitude} onChange={(e) => setPunchForm({ ...punchForm, latitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input required type="number" step="any" placeholder="Longitude" value={punchForm.longitude} onChange={(e) => setPunchForm({ ...punchForm, longitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <button type="button" onClick={captureBrowserGps} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A0000] cursor-pointer">
              <MapPin size={13} /> Use Current Browser GPS
            </button>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPunchModal({ open: false, mode: "in" })} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Submit</button>
            </div>
          </form>
        </div>
      )}

      {regModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleRequestReg} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Request Attendance Regularization</h3>
              <button type="button" onClick={() => setRegModal(false)} className="text-slate-400 cursor-pointer"><XIcon size={16} /></button>
            </div>
            <select required value={regForm.employeeId} onChange={(e) => setRegForm({ ...regForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" required value={regForm.workDate} onChange={(e) => setRegForm({ ...regForm, workDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <select value={regForm.requestedStatus} onChange={(e) => setRegForm({ ...regForm, requestedStatus: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="Present">Present</option>
                <option value="Half-Day">Half-Day</option>
                <option value="Late">Late</option>
              </select>
            </div>
            <textarea required rows={2} placeholder="Reason for regularization..." value={regForm.reason} onChange={(e) => setRegForm({ ...regForm, reason: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRegModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">Submit Request</button>
            </div>
          </form>
        </div>
      )}

      {/* HR Regularization Review Modal */}
      {reviewModal.open && reviewModal.record && (() => {
        const rec = reviewModal.record;
        const reg = rec.regularization || {};
        const effIn = reg.requestedCheckInAt || rec.checkInAt;
        const effOut = reg.requestedCheckOutAt || rec.checkOutAt;
        const proposedMins =
          effIn && effOut && new Date(effOut) > new Date(effIn)
            ? Math.round((new Date(effOut) - new Date(effIn)) / 60000)
            : null;
        const proposedDuration =
          proposedMins !== null
            ? `${Math.floor(proposedMins / 60)}h ${proposedMins % 60}m`
            : "—";
        const fmtT = (iso) =>
          iso
            ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
            : "—";
        return (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3.5 shadow-xl text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-black text-slate-900">Review Regularization Request</h3>
                <button
                  type="button"
                  disabled={reviewModal.submitting}
                  onClick={() => setReviewModal({ open: false, record: null, remarks: "", submitting: false })}
                  className="text-slate-400 cursor-pointer"
                >
                  <XIcon size={16} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div>
                  <span className="text-slate-400">Employee:</span>{" "}
                  <strong className="text-slate-900">{rec.employeeId?.fullName || "—"}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Code:</span>{" "}
                  <strong className="font-mono text-slate-900">{rec.employeeId?.employeeCode || "—"}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Date:</span>{" "}
                  <strong className="font-mono">{rec.workDate}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Reg. Status:</span>{" "}
                  <strong className="text-amber-700">{reg.status}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Original Check-In:</span>{" "}
                  <strong className="font-mono">{fmtT(rec.checkInAt)}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Req. Check-Out:</span>{" "}
                  <strong className="font-mono text-[#5A0000]">{fmtT(reg.requestedCheckOutAt)}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400">Proposed Working Duration:</span>{" "}
                  <strong className="text-emerald-700">{proposedDuration}</strong>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Employee Reason</div>
                <div className="text-slate-700">{reg.reason || "—"}</div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  HR Review Remarks <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={reviewModal.remarks}
                  onChange={(e) => setReviewModal((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="Enter mandatory approval or rejection remarks..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={reviewModal.submitting}
                  onClick={() => setReviewModal({ open: false, record: null, remarks: "", submitting: false })}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={reviewModal.submitting || !reviewModal.remarks.trim()}
                  onClick={() => handleReviewReg("Rejected")}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {reviewModal.submitting ? "Processing..." : "Reject"}
                </button>
                <button
                  type="button"
                  disabled={reviewModal.submitting || !reviewModal.remarks.trim()}
                  onClick={() => handleReviewReg("Approved")}
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {reviewModal.submitting ? "Processing..." : "Approve"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Admin Attendance Details Modal */}
      {detailRecord && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-5 space-y-4 shadow-2xl border border-slate-200 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {detailRecord.employeeId?.fullName || "—"}{" "}
                  <span className="font-mono text-xs text-slate-500">({detailRecord.employeeId?.employeeCode || "—"})</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Date: <strong className="text-slate-700">{detailRecord.workDate}</strong> • Department:{" "}
                  <strong className="text-slate-700">{detailRecord.employeeId?.departmentId?.name || "—"}</strong> • Office/Site:{" "}
                  <strong className="text-slate-700">{detailRecord.siteId?.name || detailRecord.siteNameSnapshot || "Head Office"}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setDetailRecord(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <XIcon size={16} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] uppercase text-slate-500 font-bold">Status</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">{detailRecord.status}</div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] uppercase text-slate-500 font-bold">Working Hours</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {Math.round((detailRecord.workingMinutes || 0) / 6) / 10}h ({detailRecord.workingMinutes || 0} mins)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
                <div className="text-[10px] uppercase text-slate-500 font-bold">Late Minutes</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">{detailRecord.lateMinutes || 0} mins</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Check-In Details */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-800 text-xs">Check-In Details</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    {detailRecord.checkInLocation?.withinGeofence ? "Geofence Verified" : detailRecord.checkInAt ? "Recorded" : "Pending"}
                  </span>
                </div>
                {detailPhotos.inUrl ? (
                  <img src={detailPhotos.inUrl} alt="Check-in selfie" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                ) : (
                  <div className="w-full h-36 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400">
                    <Camera size={20} />
                  </div>
                )}
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between"><span className="text-slate-500">Time</span><strong>{detailRecord.checkInAt ? new Date(detailRecord.checkInAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}</strong></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500 shrink-0">Address</span><span className="text-right font-medium text-slate-800">{detailRecord.checkInLocation?.address || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Coordinates</span><span className="font-mono">{detailRecord.checkInLocation?.latitude != null ? `${detailRecord.checkInLocation.latitude}, ${detailRecord.checkInLocation.longitude}` : "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">GPS Accuracy</span><span>{detailRecord.checkInLocation?.accuracy != null ? `${detailRecord.checkInLocation.accuracy} m` : "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Site Distance</span><span>{detailRecord.checkInDistanceMeters != null ? `${detailRecord.checkInDistanceMeters} m` : "—"}</span></div>
                </div>
              </div>

              {/* Check-Out Details */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-amber-800 text-xs">Check-Out Details</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                    {detailRecord.checkOutLocation?.withinGeofence ? "Geofence Verified" : detailRecord.checkOutAt ? "Recorded" : "Pending"}
                  </span>
                </div>
                {detailPhotos.outUrl ? (
                  <img src={detailPhotos.outUrl} alt="Check-out selfie" className="w-full h-36 object-cover rounded-xl border border-slate-200" />
                ) : (
                  <div className="w-full h-36 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center text-slate-400">
                    <Camera size={20} />
                  </div>
                )}
                <div className="space-y-1 text-[11px]">
                  <div className="flex justify-between"><span className="text-slate-500">Time</span><strong>{detailRecord.checkOutAt ? new Date(detailRecord.checkOutAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"}</strong></div>
                  <div className="flex justify-between gap-2"><span className="text-slate-500 shrink-0">Address</span><span className="text-right font-medium text-slate-800">{detailRecord.checkOutLocation?.address || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Coordinates</span><span className="font-mono">{detailRecord.checkOutLocation?.latitude != null ? `${detailRecord.checkOutLocation.latitude}, ${detailRecord.checkOutLocation.longitude}` : "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">GPS Accuracy</span><span>{detailRecord.checkOutLocation?.accuracy != null ? `${detailRecord.checkOutLocation.accuracy} m` : "—"}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Site Distance</span><span>{detailRecord.checkOutDistanceMeters != null ? `${detailRecord.checkOutDistanceMeters} m` : "—"}</span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
