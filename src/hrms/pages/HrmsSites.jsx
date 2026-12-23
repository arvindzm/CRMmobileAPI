import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Edit3, Trash2, Search, Eye, X } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  ConfirmDialog,
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const emptyForm = {
  name: "",
  code: "",
  address: "",
  city: "",
  state: "",
  latitude: "",
  longitude: "",
  geofenceRadiusMeters: "100",
  isActive: true,
};

export default function HrmsSites() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_site_create", "hrms_site_manage");
  const canEdit = hasHrmsAction(me, "hrms_site_edit", "hrms_site_manage");
  const canDelete = hasHrmsAction(me, "hrms_site_delete", "hrms_site_manage");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [detailSite, setDetailSite] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listSites({ search });
      setItems(res.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load sites." });
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name || "",
      code: item.code || "",
      address: item.address || "",
      city: item.city || "",
      state: item.state || "",
      latitude: item.latitude ?? "",
      longitude: item.longitude ?? "",
      geofenceRadiusMeters: String(item.geofenceRadiusMeters ?? 100),
      isActive: Boolean(item.isActive),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        geofenceRadiusMeters: Number(form.geofenceRadiusMeters || 100),
      };
      if (editing) {
        await hrmsApi.updateSite(editing._id, payload);
        setFeedback({ type: "success", text: "Site updated." });
      } else {
        await hrmsApi.createSite(payload);
        setFeedback({ type: "success", text: "Site created." });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      await hrmsApi.deleteSite(confirmDelete._id);
      setFeedback({ type: "success", text: "Site deleted." });
      setConfirmDelete(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Delete failed." });
      setConfirmDelete(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black text-slate-900">Site Master</h2>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search site, code, city..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            />
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
            >
              <Plus size={14} /> Add Site
            </button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading sites..." />
      ) : items.length === 0 ? (
        <EmptyState text="No sites found." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Site Name</th>
                <th className="py-2.5 px-3">City / State</th>
                <th className="py-2.5 px-3">Geofence</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const hasGeo = item.latitude !== null && item.latitude !== undefined && item.longitude !== null && item.longitude !== undefined;
                return (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{item.code}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{item.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{[item.city, item.state].filter(Boolean).join(", ") || "—"}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {hasGeo ? `${item.geofenceRadiusMeters}m (${item.latitude}, ${item.longitude})` : <span className="text-amber-700 font-semibold">Not Configured</span>}
                    </td>
                    <td className="py-2.5 px-3"><StatusBadge status={item.isActive ? "Active" : "Inactive"} /></td>
                    <td className="py-2.5 px-3 text-right space-x-1">
                      <button type="button" onClick={() => setDetailSite(item)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="Details"><Eye size={13} /></button>
                      {canEdit && (
                        <button type="button" onClick={() => openEdit(item)} className="p-1.5 rounded-lg bg-sky-50 text-sky-700 cursor-pointer"><Edit3 size={13} /></button>
                      )}
                      {canDelete && (
                        <button type="button" onClick={() => setConfirmDelete(item)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer"><Trash2 size={13} /></button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{editing ? "Edit Site" : "New Site"}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Site Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input required placeholder="Site Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="any" placeholder="Latitude" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" step="any" placeholder="Longitude" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input type="number" min="10" max="10000" placeholder="Radius (m)" value={form.geofenceRadiusMeters} onChange={(e) => setForm({ ...form, geofenceRadiusMeters: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      {detailSite && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-xl text-xs">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-black">{detailSite.name} ({detailSite.code})</h3>
              <button type="button" onClick={() => setDetailSite(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <p><span className="text-slate-500">Address:</span> <strong>{detailSite.address || "—"}</strong></p>
            <p><span className="text-slate-500">City / State:</span> <strong>{[detailSite.city, detailSite.state].filter(Boolean).join(", ") || "—"}</strong></p>
            <p><span className="text-slate-500">Coordinates:</span> <strong className="font-mono">{detailSite.latitude ?? "—"}, {detailSite.longitude ?? "—"}</strong></p>
            <p><span className="text-slate-500">Geofence Radius:</span> <strong>{detailSite.geofenceRadiusMeters} meters</strong></p>
            <p><span className="text-slate-500">Status:</span> <StatusBadge status={detailSite.isActive ? "Active" : "Inactive"} /></p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Site?"
        message={`Delete site "${confirmDelete?.name}"?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
}
