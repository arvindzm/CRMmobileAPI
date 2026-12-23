import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Upload, FileText, Search, Lock } from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  EmptyState,
  FeedbackBanner,
  LoadingState,
} from "../components/HrmsUi";

export default function HrmsDocuments() {
  const { me } = useOutletContext() || {};
  const canUpload =
    hasHrmsAction(me, "hrms_file_upload") ||
    hasHrmsAction(me, "hrms_employee_create", "hrms_employee_manage") ||
    hasHrmsAction(me, "hrms_employee_edit", "hrms_employee_manage");

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [empFilter, setEmpFilter] = useState("");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [uploadEmpId, setUploadEmpId] = useState("");
  const [category, setCategory] = useState("EmployeeDocument");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = hasHrmsAction(me, "hrms_employee_view", "hrms_employee_manage")
        ? await hrmsApi.listEmployees({ limit: 100 })
        : await hrmsApi.listEmployeeLookup();
      setEmployees(res.data || []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Failed to load documents." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const docs = useMemo(() => {
    const list = [];
    for (const emp of employees) {
      if (empFilter && emp._id !== empFilter) continue;
      for (const d of emp.documents || []) {
        list.push({
          ...d,
          employeeId: emp._id,
          employeeCode: emp.employeeCode,
          employeeName: emp.fullName,
        });
      }
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (d) =>
        (d.fileName || "").toLowerCase().includes(q) ||
        (d.employeeName || "").toLowerCase().includes(q) ||
        (d.employeeCode || "").toLowerCase().includes(q)
    );
  }, [employees, empFilter, search]);

  const handleUpload = async (file) => {
    if (!file || !uploadEmpId) {
      setFeedback({ type: "error", text: "Select an employee before uploading." });
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("entityType", "HrmsEmployee");
    fd.append("entityId", uploadEmpId);
    fd.append("category", category);
    try {
      await hrmsApi.uploadPrivateFile(fd);
      setFeedback({ type: "success", text: "Private document uploaded securely." });
      load();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Upload failed." });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Lock size={15} className="text-[#5A0000]" /> HRMS Private Documents
          </h2>
          <p className="text-[11px] text-slate-500">
            Stored outside public directories; downloads require JWT authorization &amp; audit logging.
          </p>
        </div>
      </div>

      {canUpload && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2 text-xs">
          <select value={uploadEmpId} onChange={(e) => setUploadEmpId(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold">
            <option value="">Select Employee for Upload</option>
            {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold">
            <option value="EmployeeDocument">Employee Document</option>
            <option value="IDProof">ID Proof</option>
            <option value="OfferLetter">Offer Letter</option>
            <option value="Medical">Medical</option>
          </select>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#5A0000] text-white font-bold cursor-pointer">
            <Upload size={13} /> Upload Private File
            <input type="file" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
          </label>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search file or employee..."
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
          />
        </div>
        <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold">
          <option value="">All Employees</option>
          {employees.map((e) => <option key={e._id} value={e._id}>{e.fullName} ({e.employeeCode})</option>)}
        </select>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading private documents..." />
      ) : docs.length === 0 ? (
        <EmptyState text="No private documents found." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">File Name</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Uploaded</th>
                <th className="py-2.5 px-3 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((d) => (
                <tr key={d.fileId} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold">{d.employeeName} <span className="font-mono text-slate-500">({d.employeeCode})</span></td>
                  <td className="py-2.5 px-3 font-semibold">{d.fileName}</td>
                  <td className="py-2.5 px-3">{d.category || "General"}</td>
                  <td className="py-2.5 px-3 font-mono">{Math.max(1, Math.round((d.sizeBytes || 0) / 1024))} KB</td>
                  <td className="py-2.5 px-3 text-slate-500">{d.uploadedAt ? new Date(d.uploadedAt).toLocaleDateString("en-IN") : "—"}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => hrmsApi.openPrivateFile(d.fileId, d.fileName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 cursor-pointer"
                    >
                      <FileText size={12} /> View / Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
