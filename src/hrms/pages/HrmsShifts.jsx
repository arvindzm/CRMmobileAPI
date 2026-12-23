import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Edit3, PowerOff, Loader2, X, CalendarClock } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";

const DAYS = [
  { v: 1, l: "Mon" },
  { v: 2, l: "Tue" },
  { v: 3, l: "Wed" },
  { v: 4, l: "Thu" },
  { v: 5, l: "Fri" },
  { v: 6, l: "Sat" },
  { v: 0, l: "Sun" },
];

const emptyShift = {
  code: "",
  name: "",
  startTime: "09:30",
  endTime: "18:30",
  graceMinutes: "15",
  halfDayMinutes: "240",
  workingDays: [1, 2, 3, 4, 5, 6],
  isActive: true,
};

export default function HrmsShifts() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_shift_create", "hrms_shift_manage");
  const canEdit = hasHrmsAction(me, "hrms_shift_edit", "hrms_shift_manage");
  const canDelete = hasHrmsAction(me, "hrms_shift_delete", "hrms_shift_manage");
  const [tab, setTab] = useState("shifts");
  const [shifts, setShifts] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [shiftModal, setShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftForm, setShiftForm] = useState(emptyShift);
  const [saving, setSaving] = useState(false);

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({
    employeeId: "",
    shiftId: "",
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: "",
    remarks: "",
  });

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [sRes, aRes, eRes] = await Promise.all([
        hrmsApi.listShifts(),
        hrmsApi.listShiftAssignments(),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
      ]);
      setShifts(sRes.data || []);
      setAssignments(aRes.data || []);
      setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load shifts." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleDay = (day) => {
    setShiftForm((prev) => {
      const exists = prev.workingDays.includes(day);
      return {
        ...prev,
        workingDays: exists
          ? prev.workingDays.filter((d) => d !== day)
          : [...prev.workingDays, day],
      };
    });
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...shiftForm,
        graceMinutes: Number(shiftForm.graceMinutes || 0),
        halfDayMinutes: Number(shiftForm.halfDayMinutes || 240),
      };
      if (editingShift) {
        await hrmsApi.updateShift(editingShift._id, payload);
        setFeedback({ type: "success", text: "Shift updated." });
      } else {
        await hrmsApi.createShift(payload);
        setFeedback({ type: "success", text: "Shift created." });
      }
      setShiftModal(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to save shift." });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateShift = async (s) => {
    if (!window.confirm(`Deactivate shift "${s.name}"?`)) return;
    try {
      await hrmsApi.deactivateShift(s._id);
      setFeedback({ type: "success", text: "Shift deactivated." });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to deactivate shift." });
    }
  };

  const handleAssignShift = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await hrmsApi.assignShift(assignForm);
      setFeedback({ type: "success", text: "Shift assigned to employee." });
      setAssignModal(false);
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Assignment failed." });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateAssignment = async (a) => {
    if (!window.confirm("Deactivate this shift assignment?")) return;
    try {
      await hrmsApi.deactivateShiftAssignment(a._id);
      setFeedback({ type: "success", text: "Assignment deactivated." });
      loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Action failed." });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("shifts")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "shifts" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}
          >
            Shifts ({shifts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("assignments")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${tab === "assignments" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}
          >
            Employee Assignments ({assignments.length})
          </button>
        </div>

        {tab === "shifts" ? (
          canCreate && (
            <button
              type="button"
              onClick={() => { setEditingShift(null); setShiftForm(emptyShift); setShiftModal(true); }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} /> Add Shift
            </button>
          )
        ) : (
          canCreate && (
            <button
              type="button"
              onClick={() => setAssignModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
            >
              <CalendarClock size={14} /> Assign Shift
            </button>
          )
        )}
      </div>

      {feedback && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${feedback.type === "success" ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-rose-50 text-rose-800 border border-rose-200"}`}>
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400"><Loader2 size={16} className="inline animate-spin mr-1" /> Loading...</div>
      ) : tab === "shifts" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Shift Name</th>
                <th className="py-2.5 px-3">Timing</th>
                <th className="py-2.5 px-3">Grace / Half-Day</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shifts.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-slate-400">No shifts configured yet.</td></tr>
              ) : shifts.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{s.code}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">{s.name}</td>
                  <td className="py-2.5 px-3 font-mono">{s.startTime} – {s.endTime}</td>
                  <td className="py-2.5 px-3">{s.graceMinutes}m grace / {s.halfDayMinutes}m half-day</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {s.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingShift(s);
                          setShiftForm({
                            code: s.code,
                            name: s.name,
                            startTime: s.startTime,
                            endTime: s.endTime,
                            graceMinutes: String(s.graceMinutes ?? 15),
                            halfDayMinutes: String(s.halfDayMinutes ?? 240),
                            workingDays: s.workingDays || [1, 2, 3, 4, 5, 6],
                            isActive: Boolean(s.isActive),
                          });
                          setShiftModal(true);
                        }}
                        className="p-1.5 rounded-lg bg-sky-50 text-sky-700 cursor-pointer"
                      ><Edit3 size={13} /></button>
                    )}
                    {s.isActive && canDelete && (
                      <button type="button" onClick={() => handleDeactivateShift(s)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Deactivate">
                        <PowerOff size={13} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Shift</th>
                <th className="py-2.5 px-3">Effective From</th>
                <th className="py-2.5 px-3">Effective To</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assignments.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-slate-400">No shift assignments yet.</td></tr>
              ) : assignments.map((a) => (
                <tr key={a._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold">{a.employeeId?.fullName || "—"} <span className="font-mono text-slate-500">({a.employeeId?.employeeCode})</span></td>
                  <td className="py-2.5 px-3">{a.shiftId?.name || "—"} ({a.shiftId?.startTime}–{a.shiftId?.endTime})</td>
                  <td className="py-2.5 px-3 font-mono">{a.effectiveFrom}</td>
                  <td className="py-2.5 px-3 font-mono">{a.effectiveTo || "Ongoing"}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${a.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {a.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {a.isActive && canDelete && (
                      <button type="button" onClick={() => handleDeactivateAssignment(a)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Deactivate">
                        <PowerOff size={13} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shiftModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveShift} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{editingShift ? "Edit Shift" : "New Shift"}</h3>
              <button type="button" onClick={() => setShiftModal(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Shift Code (e.g. GEN)" value={shiftForm.code} onChange={(e) => setShiftForm({ ...shiftForm, code: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input required placeholder="Shift Name" value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Start Time</label>
                <input type="time" required value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">End Time</label>
                <input type="time" required value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" max="180" placeholder="Grace (mins)" value={shiftForm.graceMinutes} onChange={(e) => setShiftForm({ ...shiftForm, graceMinutes: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" min="60" max="720" placeholder="Half-day min (mins)" value={shiftForm.halfDayMinutes} onChange={(e) => setShiftForm({ ...shiftForm, halfDayMinutes: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 mb-1">Working Days</p>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    onClick={() => toggleDay(d.v)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${shiftForm.workingDays.includes(d.v) ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-600"}`}
                  >{d.l}</button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShiftModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      {assignModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleAssignShift} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Assign Shift to Employee</h3>
              <button type="button" onClick={() => setAssignModal(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <select required value={assignForm.employeeId} onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Employee</option>
              {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <select required value={assignForm.shiftId} onChange={(e) => setAssignForm({ ...assignForm, shiftId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">Select Active Shift</option>
              {shifts.filter((s) => s.isActive).map((s) => <option key={s._id} value={s._id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Effective From</label>
                <input type="date" required value={assignForm.effectiveFrom} onChange={(e) => setAssignForm({ ...assignForm, effectiveFrom: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">Effective To (optional)</label>
                <input type="date" value={assignForm.effectiveTo} onChange={(e) => setAssignForm({ ...assignForm, effectiveTo: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
            </div>
            <input placeholder="Remarks (optional)" value={assignForm.remarks} onChange={(e) => setAssignForm({ ...assignForm, remarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAssignModal(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Assigning..." : "Assign"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
