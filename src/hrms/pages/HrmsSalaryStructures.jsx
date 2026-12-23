import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Trash2, X, IndianRupee, TrendingUp } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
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
  allowances: [],
  otherEarnings: [],
  deductions: [],
  advanceRecoveryEnabled: true,
  maxAdvanceRecoveryPerMonth: "0",
  remarks: "",
};

const mapLineItemsForForm = (arr) =>
  (Array.isArray(arr) ? arr : []).map((row) => ({
    name: String(row?.name || ""),
    amount: String(row?.amount ?? 0),
  }));

export default function HrmsSalaryStructures() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_salary_create", "hrms_salary_manage");

  const [items, setItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [empFilter, setEmpFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loadingStructure, setLoadingStructure] = useState(false);
  const [structureNotice, setStructureNotice] = useState(null);
  const structureReqRef = useRef(0);

  const [incTarget, setIncTarget] = useState(null);
  const [incForm, setIncForm] = useState({ amount: "", percent: "", reason: "" });
  const [incSaving, setIncSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [sRes, eRes] = await Promise.all([
        hrmsApi.listSalaryStructures({ employeeId: empFilter || undefined }),
        hrmsApi.listEmployeeLookup().catch(() => ({ data: [] })),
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
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) void load();
    });
    return () => {
      cancelled = true;
    };
  }, [load]);

  const latestRevisionByEmp = useMemo(() => {
    const map = new Map();
    for (const s of items) {
      const eid = String(s.employeeId?._id || s.employeeId || "");
      if (!eid) continue;
      const cur = map.get(eid);
      if (!cur || Number(s.revisionNumber || 0) > Number(cur.revisionNumber || 0)) {
        map.set(eid, s);
      }
    }
    return map;
  }, [items]);

  const incrementHistory = useMemo(
    () => items.filter((s) => s.isIncrement || Number(s.incrementAmount || 0) > 0),
    [items]
  );

  const openIncrementModal = (structure) => {
    setIncTarget(structure);
    setIncForm({ amount: "", percent: "", reason: "" });
  };

  const handleIncAmountChange = (val) => {
    const num = Number(val);
    const base = Number(incTarget?.grossSalary || incTarget?.netSalary || 0);
    const pct =
      val !== "" && Number.isFinite(num) && num >= 0 && base > 0
        ? String(Math.round((num / base) * 10000) / 100)
        : "";
    setIncForm((p) => ({ ...p, amount: val, percent: pct }));
  };

  const handleIncPercentChange = (val) => {
    const num = Number(val);
    const base = Number(incTarget?.grossSalary || incTarget?.netSalary || 0);
    const amt =
      val !== "" && Number.isFinite(num) && num >= 0 && base > 0
        ? String(Math.round(((base * num) / 100) * 100) / 100)
        : "";
    setIncForm((p) => ({ ...p, percent: val, amount: amt }));
  };

  const handleIncrementSubmit = async (e) => {
    e.preventDefault();
    if (!incTarget) return;
    try {
      setIncSaving(true);
      const res = await hrmsApi.createSalaryStructure({
        employeeId: incTarget.employeeId?._id || incTarget.employeeId,
        isIncrement: true,
        incrementAmount: Number(incForm.amount || 0),
        incrementReason: incForm.reason,
      });
      setFeedback({ type: "success", text: res.message || "Salary increment saved." });
      setIncTarget(null);
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Increment failed." });
    } finally {
      setIncSaving(false);
    }
  };

  const revisionPreview = useMemo(() => {
    const basic = Math.max(0, Number(form.basicSalary || 0));
    const hra = Math.max(0, Number(form.hra || 0));
    const allowSum = (form.allowances || []).reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const otherSum = (form.otherEarnings || []).reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const dedSum = (form.deductions || []).reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const grossSalary = Math.round((basic + hra + allowSum + otherSum) * 100) / 100;
    const totalDeductions = Math.round(dedSum * 100) / 100;
    const netSalary = Math.round(Math.max(0, grossSalary - totalDeductions) * 100) / 100;
    return { grossSalary, totalDeductions, netSalary };
  }, [form.basicSalary, form.hra, form.allowances, form.otherEarnings, form.deductions]);

  const openNewRevisionModal = () => {
    structureReqRef.current += 1;
    setLoadingStructure(false);
    setStructureNotice(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const handleRevisionEmployeeChange = async (employeeId) => {
    const reqId = ++structureReqRef.current;
    setForm((p) => ({
      ...emptyForm,
      employeeId,
      effectiveFrom: p.effectiveFrom || emptyForm.effectiveFrom,
    }));
    setStructureNotice(null);

    if (!employeeId) {
      setLoadingStructure(false);
      return;
    }

    try {
      setLoadingStructure(true);
      const res = await hrmsApi.listSalaryStructures({ employeeId });
      if (structureReqRef.current !== reqId) return;

      const latest = res.data?.[0];
      if (!latest) {
        setForm((p) => ({
          ...emptyForm,
          employeeId,
          effectiveFrom: p.effectiveFrom || emptyForm.effectiveFrom,
          basicSalary: "",
          hra: "0",
          allowances: [],
          otherEarnings: [],
          deductions: [],
        }));
        setStructureNotice({
          type: "empty",
          text: "No existing salary structure found. Enter initial salary details.",
        });
        return;
      }

      setForm((p) => ({
        ...p,
        employeeId,
        basicSalary: latest.basicSalary != null ? String(latest.basicSalary) : "",
        hra: latest.hra != null ? String(latest.hra) : "0",
        allowances: mapLineItemsForForm(latest.allowances),
        otherEarnings: mapLineItemsForForm(latest.otherEarnings),
        deductions: mapLineItemsForForm(latest.deductions),
        advanceRecoveryEnabled: latest.advanceRecoveryEnabled !== false,
        maxAdvanceRecoveryPerMonth: String(latest.maxAdvanceRecoveryPerMonth ?? 0),
        remarks: "",
      }));
      setStructureNotice({
        type: "info",
        text: `Loaded Revision #${latest.revisionNumber} (Effective ${latest.effectiveFrom}). Edit values before saving.`,
      });
    } catch (err) {
      if (structureReqRef.current !== reqId) return;
      setStructureNotice({
        type: "error",
        text: err.response?.data?.message || "Failed to load employee salary structure.",
      });
    } finally {
      if (structureReqRef.current === reqId) {
        setLoadingStructure(false);
      }
    }
  };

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
          {canCreate && (
            <button type="button" onClick={openNewRevisionModal} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">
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
                {canCreate && <th className="py-2.5 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((s) => {
                const eid = String(s.employeeId?._id || s.employeeId || "");
                const isLatest = latestRevisionByEmp.get(eid)?._id === s._id;
                return (
                  <tr key={s._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-bold">{s.employeeId?.fullName || "—"} <span className="font-mono text-slate-500">({s.employeeId?.employeeCode})</span></td>
                    <td className="py-2.5 px-3 font-mono font-bold">#{s.revisionNumber}</td>
                    <td className="py-2.5 px-3 font-mono">{s.effectiveFrom}</td>
                    <td className="py-2.5 px-3 font-mono">₹{Number(s.basicSalary).toLocaleString("en-IN")} + ₹{Number(s.hra).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono font-bold">₹{Number(s.grossSalary).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono text-rose-700">₹{Number(s.totalDeductions).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono font-black text-emerald-700">₹{Number(s.netSalary).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3"><StatusBadge status={s.isActive ? "Active" : "Inactive"} /></td>
                    {canCreate && (
                      <td className="py-2.5 px-3 text-right">
                        {isLatest && (
                          <button
                            type="button"
                            onClick={() => openIncrementModal(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold cursor-pointer hover:bg-emerald-100"
                          >
                            <TrendingUp size={12} /> Give Increment
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Increment / Revision History */}
      <div className="pt-4 border-t border-slate-200 space-y-2">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
          <TrendingUp size={14} className="text-[#5A0000]" /> Increment History
        </h3>
        {incrementHistory.length === 0 ? (
          <EmptyState text="No salary increments recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Employee</th>
                  <th className="py-2.5 px-3">Previous Salary</th>
                  <th className="py-2.5 px-3">Increment</th>
                  <th className="py-2.5 px-3">Percentage</th>
                  <th className="py-2.5 px-3">New Salary</th>
                  <th className="py-2.5 px-3">Effective From</th>
                  <th className="py-2.5 px-3">Reason</th>
                  <th className="py-2.5 px-3">Created By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incrementHistory.map((h) => (
                  <tr key={h._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-bold">
                      {h.employeeId?.fullName || "—"}{" "}
                      <span className="font-mono text-slate-500">({h.employeeId?.employeeCode})</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">₹{Number(h.previousNetSalary || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-700">+₹{Number(h.incrementAmount || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono">{Number(h.incrementPercent || 0)}%</td>
                    <td className="py-2.5 px-3 font-mono font-black text-emerald-800">₹{Number(h.netSalary || 0).toLocaleString("en-IN")}</td>
                    <td className="py-2.5 px-3 font-mono">{h.effectiveFrom}</td>
                    <td className="py-2.5 px-3 text-slate-600">{h.incrementReason || h.remarks || "—"}</td>
                    <td className="py-2.5 px-3 text-slate-600">{h.createdBy?.name || h.createdBy?.loginId || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {incTarget && (() => {
        const allowancesTotal = (incTarget.allowances || []).reduce((sum, x) => sum + Number(x.amount || 0), 0);
        const incNum = Math.max(0, Number(incForm.amount || 0));
        const newBasic = Math.round((Number(incTarget.basicSalary || 0) + incNum) * 100) / 100;
        const newGross = Math.round((Number(incTarget.grossSalary || 0) + incNum) * 100) / 100;
        const newNet = Math.max(0, Math.round((newGross - Number(incTarget.totalDeductions || 0)) * 100) / 100);
        return (
          <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
            <form onSubmit={handleIncrementSubmit} className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl text-xs max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b pb-2">
                <h3 className="text-sm font-black text-slate-900">
                  Give Increment — {incTarget.employeeId?.fullName} ({incTarget.employeeId?.employeeCode})
                </h3>
                <button type="button" onClick={() => setIncTarget(null)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>Basic: <strong className="font-mono">₹{Number(incTarget.basicSalary || 0).toLocaleString("en-IN")}</strong></div>
                <div>HRA: <strong className="font-mono">₹{Number(incTarget.hra || 0).toLocaleString("en-IN")}</strong></div>
                <div>Allowances: <strong className="font-mono">₹{allowancesTotal.toLocaleString("en-IN")}</strong></div>
                <div>Deductions: <strong className="font-mono text-rose-700">₹{Number(incTarget.totalDeductions || 0).toLocaleString("en-IN")}</strong></div>
                <div>Current Gross: <strong className="font-mono">₹{Number(incTarget.grossSalary || 0).toLocaleString("en-IN")}</strong></div>
                <div>Current Net: <strong className="font-mono text-emerald-700">₹{Number(incTarget.netSalary || 0).toLocaleString("en-IN")}</strong></div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Increment Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={incForm.amount}
                    onChange={(e) => handleIncAmountChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600">Increment Percentage (%)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={incForm.percent}
                    onChange={(e) => handleIncPercentChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Previous Salary</div>
                  <div className="font-mono">Gross: ₹{Number(incTarget.grossSalary || 0).toLocaleString("en-IN")}</div>
                  <div className="font-mono font-bold">Net: ₹{Number(incTarget.netSalary || 0).toLocaleString("en-IN")}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700">New Salary Preview</div>
                  <div className="font-mono">Basic: ₹{newBasic.toLocaleString("en-IN")} | Gross: ₹{newGross.toLocaleString("en-IN")}</div>
                  <div className="font-mono font-black text-emerald-800">Net: ₹{newNet.toLocaleString("en-IN")}</div>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600">Increment Reason</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Annual appraisal, role upgrade, etc."
                  value={incForm.reason}
                  onChange={(e) => setIncForm((p) => ({ ...p, reason: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>

              <p className="text-[11px] text-slate-500">
                Effective date is automatically set to the 1st of next month (IST).
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setIncTarget(null)} className="px-3.5 py-2 rounded-xl border font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={incSaving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white font-bold cursor-pointer">
                  {incSaving ? "Saving..." : "Apply Increment"}
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-xl p-5 space-y-3 shadow-xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Create Salary Structure Revision</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select required value={form.employeeId} onChange={(e) => handleRevisionEmployeeChange(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">Select Employee</option>
                {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
              </select>
              <input type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            {loadingStructure && (
              <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600">
                Loading employee&apos;s latest salary structure...
              </div>
            )}
            {!loadingStructure && structureNotice && (
              <div
                className={`px-3 py-2 rounded-xl border text-[11px] font-semibold ${
                  structureNotice.type === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : structureNotice.type === "empty"
                    ? "bg-amber-50 border-amber-200 text-amber-800"
                    : "bg-sky-50 border-sky-200 text-sky-800"
                }`}
              >
                {structureNotice.text}
              </div>
            )}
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

            <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Current Gross</div>
                <div className="font-mono font-bold text-slate-900">₹{revisionPreview.grossSalary.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Total Deductions</div>
                <div className="font-mono font-bold text-rose-700">₹{revisionPreview.totalDeductions.toLocaleString("en-IN")}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Current Net</div>
                <div className="font-mono font-black text-emerald-700">₹{revisionPreview.netSalary.toLocaleString("en-IN")}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 border border-slate-200 rounded-xl p-3 bg-slate-50/70">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.advanceRecoveryEnabled)}
                  onChange={(e) =>
                    setForm({ ...form, advanceRecoveryEnabled: e.target.checked })
                  }
                />
                Enable Advance Recovery in Payroll
              </label>
              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">
                  Monthly Advance Limit (₹, 0 = use installment)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={!form.advanceRecoveryEnabled}
                  value={form.maxAdvanceRecoveryPerMonth}
                  onChange={(e) =>
                    setForm({ ...form, maxAdvanceRecoveryPerMonth: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold disabled:opacity-50"
                />
              </div>
            </div>

            <input placeholder="Revision remarks (optional)" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving || loadingStructure} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer disabled:opacity-50">{saving ? "Saving..." : "Save Revision"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
