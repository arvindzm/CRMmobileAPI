import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Edit3, PowerOff, X, CalendarDays, List } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  ConfirmDialog,
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const emptyForm = { name: "", date: "", siteId: "", description: "", isActive: true };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function HrmsHolidays() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_holiday_create", "hrms_holiday_manage");
  const canEdit = hasHrmsAction(me, "hrms_holiday_edit", "hrms_holiday_manage");
  const canDelete = hasHrmsAction(me, "hrms_holiday_delete", "hrms_holiday_manage");

  const [view, setView] = useState("list");
  const [items, setItems] = useState([]);
  const [sites, setSites] = useState([]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [siteFilter, setSiteFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [confirmDeactivate, setConfirmDeactivate] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [hRes, sRes] = await Promise.all([
        hrmsApi.listHolidays({ year, siteId: siteFilter || undefined }),
        hrmsApi.listSites({ activeOnly: "true" }),
      ]);
      setItems(hRes.data || []);
      setSites(sRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load holidays." });
    } finally {
      setLoading(false);
    }
  }, [year, siteFilter]);

  useEffect(() => {
    let cancelled = false;

    Promise.resolve().then(() => {
      if (!cancelled) void load();
    });

    return () => {
      cancelled = true;
    };
  }, [load]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = { ...form, siteId: form.siteId || null };
      if (editing) {
        await hrmsApi.updateHoliday(editing._id, payload);
        setFeedback({ type: "success", text: "Holiday updated." });
      } else {
        await hrmsApi.createHoliday(payload);
        setFeedback({ type: "success", text: "Holiday created." });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const executeDeactivate = async () => {
    if (!confirmDeactivate) return;
    try {
      await hrmsApi.deactivateHoliday(confirmDeactivate._id);
      setFeedback({ type: "success", text: "Holiday deactivated." });
      setConfirmDeactivate(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Action failed." });
      setConfirmDeactivate(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setView("list")} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${view === "list" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
            <List size={13} /> Holiday List
          </button>
          <button type="button" onClick={() => setView("calendar")} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${view === "calendar" ? "bg-[#5A0000] text-white" : "bg-slate-100 text-slate-700"}`}>
            <CalendarDays size={13} /> Calendar View
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input type="number" value={year} onChange={(e) => setYear(e.target.value)} className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold" />
          <select value={siteFilter} onChange={(e) => setSiteFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
            <option value="">All Sites + Common</option>
            <option value="common">Common Only</option>
            {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          {canCreate && (
            <button type="button" onClick={() => { setEditing(null); setForm(emptyForm); setModalOpen(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
              <Plus size={14} /> Add Holiday
            </button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading holidays..." />
      ) : items.length === 0 ? (
        <EmptyState text="No holidays configured for this filter." />
      ) : view === "calendar" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MONTHS.map((mName, idx) => {
            const prefix = `${year}-${String(idx + 1).padStart(2, "0")}`;
            const mHolidays = items.filter((h) => h.date.startsWith(prefix));
            return (
              <div key={mName} className="border border-slate-200 rounded-xl p-3 space-y-2">
                <h3 className="text-xs font-black text-slate-800 uppercase">{mName} {year}</h3>
                {mHolidays.length === 0 ? (
                  <p className="text-[11px] text-slate-400">No holidays</p>
                ) : (
                  <div className="space-y-1">
                    {mHolidays.map((h) => (
                      <div key={h._id} className="flex items-center justify-between text-[11px] p-1.5 rounded-lg bg-amber-50 border border-amber-200/70">
                        <span className="font-bold text-amber-950">{h.name}</span>
                        <span className="font-mono text-amber-800">{h.date.slice(8)} {mName}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Holiday Name</th>
                <th className="py-2.5 px-3">Applicable Site</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Status</th>
                {(canEdit || canDelete) && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((h) => (
                <tr key={h._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{h.date}</td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">{h.name}</td>
                  <td className="py-2.5 px-3">{h.siteId?.name || "All Sites (Common)"}</td>
                  <td className="py-2.5 px-3 text-slate-600">{h.description || "—"}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={h.isActive ? "Active" : "Inactive"} /></td>
                  {(canEdit || canDelete) && (
                    <td className="py-2.5 px-3 text-right space-x-1">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(h);
                            setForm({ name: h.name, date: h.date, siteId: h.siteId?._id || "", description: h.description || "", isActive: Boolean(h.isActive) });
                            setModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-sky-50 text-sky-700 cursor-pointer"
                        ><Edit3 size={13} /></button>
                      )}
                      {h.isActive && canDelete && (
                        <button type="button" onClick={() => setConfirmDeactivate(h)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Deactivate">
                          <PowerOff size={13} />
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{editing ? "Edit Holiday" : "New Holiday"}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <input required placeholder="Holiday Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <select value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
              <option value="">All Sites (Common Holiday)</option>
              {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDeactivate)}
        title="Deactivate Holiday?"
        message={`Deactivate holiday "${confirmDeactivate?.name}" (${confirmDeactivate?.date})?`}
        confirmLabel="Deactivate"
        danger
        onCancel={() => setConfirmDeactivate(null)}
        onConfirm={executeDeactivate}
      />
    </div>
  );
}
