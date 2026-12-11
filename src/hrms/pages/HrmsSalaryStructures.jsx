import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Trash2, X, IndianRupee } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const emptyForm = {
  employeeId: "",
  effectiveFrom: new Date().toISOString().slice(0, 10),
  basicSalary: "",
  hra: "0",
  allowances: [{ name: "Conveyance Allowance", amount: "0" }],
  otherEarnings: [],
  deductions: [{ name: "PF / Professional Tax", amount: "0" }],
  remarks: "",
};

export default function HrmsSalaryStructures() {
  const { me } = useOutletContext() || {};
  const perms = me?.permissions || [];
  const canManage =
    perms.includes("hrms_salary_manage") || me?.hrmsRole === "hr_super_admin";

  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [empFilter, setEmpFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [sRes, eRes] = await Promise.all([
        hrmsApi.listSalaryStructures({ employeeId: empFilter || undefined }),
        hrmsApi.listEmployees({ limit: 100 }),
      ]);
      setItems(sRes.data || []);
      setEmployees(eRes.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load salary structures." });
    } finally {
      setLoading(false);
    }
  }, [empFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const addLine = (key) =>
    setForm((p) => ({ ...p, [key]: [...p[key], { name: "", amount: "0" }] }));

  const updateLine = (key, idx, field, val) =>
    setForm((p) => ({
      ...p,
      [key]: p[key].map((row, i) => (i === idx ? { ...row, [field]: val } : row)),
    }));

  const removeLine = (key, idx) =>
    setForm((p) => ({ ...p, [key]: p[key].filter((_, i) => i !== idx) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await hrmsApi.createSalaryStructure({
        ...form,
        basicSalary: Number(form.basicSalary || 0),
        hra: Number(form.hra || 0),
        allowances: form.allowances.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), amount: Number(x.amount || 0) })),
        otherEarnings: form.otherEarnings.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), amount: Number(x.amount || 0) })),
        deductions: form.deductions.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), amount: Number(x.amount || 0) })),
      });
      setFeedback({ type: "success", text: "Salary structure revision saved." });
      setModalOpen(false);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <IndianRupee size={16} className="text-[#5A0000]" /> Salary Structures &amp; Revisions
          </h2>
          <p className="text-[11px] text-slate-500">
            Historical revisions are preserved; new revisions apply from their effective date.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
            <option value="">All Employees</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
          </select>
          {canManage && (
            <button type="button" onClick={() => { setForm(emptyForm); setModalOpen(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
              <Plus size={14} /> New Salary Revision
            </button>
          )}
        </div>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading salary structures..." />
      ) : items.length === 0 ? (
        <EmptyState text="No salary structures configured yet." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Rev #</th>
                <th className="py-2.5 px-3">Effective From</th>
                <th className="py-2.5 px-3">Basic + HRA</th>
                <th className="py-2.5 px-3">Gross</th>
                <th className="py-2.5 px-3">Deductions</th>
                <th className="py-2.5 px-3">Net Salary</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold">{s.employeeId?.fullName || "—"} <span className="font-mono text-slate-500">({s.employeeId?.employeeCode})</span></td>
                  <td className="py-2.5 px-3 font-mono font-bold">#{s.revisionNumber}</td>
                  <td className="py-2.5 px-3 font-mono">{s.effectiveFrom}</td>
                  <td className="py-2.5 px-3 font-mono">₹{Number(s.basicSalary).toLocaleString("en-IN")} + ₹{Number(s.hra).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 font-mono font-bold">₹{Number(s.grossSalary).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 font-mono text-rose-700">₹{Number(s.totalDeductions).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 font-mono font-black text-emerald-700">₹{Number(s.netSalary).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={s.isActive ? "Active" : "Inactive"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-xl p-5 space-y-3 shadow-xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Create Salary Structure Revision</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">Select Employee</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
              </select>
              <input type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-500">Basic Salary (₹)</label>
                <input type="number" min="0" step="0.01" required value={form.basicSalary} onChange={(e) => setForm({ ...form, basicSalary: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500">HRA (₹)</label>
                <input type="number" min="0" step="0.01" value={form.hra} onChange={(e) => setForm({ ...form, hra: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              </div>
            </div>

            {["allowances", "otherEarnings", "deductions"].map((key) => (
              <div key={key} className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-slate-600">{key}</span>
                  <button type="button" onClick={() => addLine(key)} className="text-[11px] font-bold text-[#5A0000] cursor-pointer">+ Add</button>
                </div>
                {form[key].map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input placeholder="Component Name" value={row.name} onChange={(e) => updateLine(key, idx, "name", e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
                    <input type="number" min="0" step="0.01" placeholder="Amount" value={row.amount} onChange={(e) => updateLine(key, idx, "amount", e.target.value)} className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
                    <button type="button" onClick={() => removeLine(key, idx)} className="text-rose-600 cursor-pointer"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            ))}

            <input placeholder="Revision remarks (optional)" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Saving..." : "Save Revision"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
