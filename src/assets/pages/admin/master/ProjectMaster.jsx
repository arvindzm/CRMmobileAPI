import React, { useState, useEffect, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  Building2,
  Plus,
  Edit3,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Copy,
  Check,
  FileText,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function ProjectMaster() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    location: "",
  });

  // Fetch all sites / projects from MongoDB
  const fetchProjects = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/projects");
      if (res.data?.success) {
        setProjects(Array.isArray(res.data.projects) ? res.data.projects : []);
      } else {
        setProjects([]);
      }
    } catch (err) {
      console.error("Failed to fetch sites:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load sites from database.",
      });
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const resetForm = () => {
    setEditingId(null);
    setFormData({ name: "", location: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = formData.name.trim();
    if (!cleanName) {
      setFeedback({ type: "error", text: "Please enter Site / Project Name." });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: cleanName,
        location: formData.location.trim(),
      };

      const res = editingId
        ? await api.put(`/projects/${editingId}`, payload)
        : await api.post("/projects", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Site saved successfully in MongoDB.",
        });
        resetForm();
        fetchProjects();
      } else {
        throw new Error(res.data?.message || "Failed to save site.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || err.message || "Unable to save site.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setFormData({
      name: item.name || "",
      location: item.location || "",
    });
    setFeedback(null);
    window.scrollTo({ top: 120, behavior: "smooth" });
  };

  const handleOpenDelete = (item) => {
    setDeletingItem(item);
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      setSavingDelete(true);
      const res = await api.delete(`/projects/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || `Site "${deletingItem.name}" deleted successfully.`,
        });
        if (editingId === deletingItem.id) resetForm();
        setDeletingItem(null);
        fetchProjects();
      } else {
        throw new Error(res.data?.message || "Unable to delete site.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || err.message || "Unable to delete site.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Filtered dataset
  const filtered = projects.filter((p) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.name || "").toLowerCase().includes(q) ||
      (p.location || "").toLowerCase().includes(q)
    );
  });

  // Action 1: Copy to clipboard (TSV format)
  const handleCopy = async () => {
    try {
      const headers = ["S NO.", "SITE / PROJECT NAME", "LOCATION", "CREATED DATE"];
      const rows = filtered.map((item, idx) => [
        idx + 1,
        item.name || "",
        item.location || "",
        item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN") : "",
      ]);

      const tsvContent = [
        headers.join("\t"),
        ...rows.map((r) => r.join("\t")),
      ].join("\n");

      await navigator.clipboard.writeText(tsvContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy table:", err);
    }
  };

  // Action 2: Export CSV
  const handleExportCSV = () => {
    const headers = ["S NO.", "SITE / PROJECT NAME", "LOCATION", "CREATED DATE"];
    const rows = filtered.map((item, idx) => [
      idx + 1,
      `"${item.name || ""}"`,
      `"${item.location || ""}"`,
      `"${item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN") : ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Project_Master_List_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Action 3: Export Excel (.xlsx)
  const handleExportExcel = () => {
    const exportData = filtered.map((item, idx) => ({
      "S NO.": idx + 1,
      "SITE / PROJECT NAME": item.name || "",
      LOCATION: item.location || "",
      "CREATED DATE": item.createdAt
        ? new Date(item.createdAt).toLocaleDateString("en-IN")
        : "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sites");
    XLSX.writeFile(
      workbook,
      `Project_Master_List_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  // Action 4: Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* 8-Step Master Navigation (Hidden during print) */}
      <div className="print:hidden">
        <MasterStepsNav />
      </div>

      {/* Header Card (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center border border-[#5A0000]/15 shrink-0">
            <Building2 size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Project / Site Master
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Add and manage Sites — all sites are stored in MongoDB and populate dropdowns dynamically
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">
            <span>Total Sites: {projects.length}</span>
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`print:hidden p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-semibold shadow-xs animate-in fade-in duration-200 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Add / Edit Site Form Card (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            {editingId ? "Update Site / Project" : "Add New Site / Project"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Site / Project Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="e.g. Harika Paradise"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, location: e.target.value }))
                }
                placeholder="City / Area, State"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Plus size={15} />
              )}
              <span>
                {saving
                  ? "Saving to Database..."
                  : editingId
                  ? "Update Site"
                  : "Save Site"}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* ============================================================== */}
      {/* DATATABLE TOOLBAR: [Copy] [CSV] [Excel] [Print] [Refresh] Search */}
      {/* ============================================================== */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Left Export Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleCopy}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Copy table data to clipboard"
          >
            {copied ? (
              <Check size={13} className="text-emerald-600" />
            ) : (
              <Copy size={13} className="text-slate-500" />
            )}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Download CSV"
          >
            <FileText size={13} className="text-slate-500" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Download Excel spreadsheet"
          >
            <FileSpreadsheet size={13} className="text-emerald-600" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Print table"
          >
            <Printer size={13} className="text-slate-500" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={fetchProjects}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right Search Input */}
        <div className="flex items-center gap-2 ml-auto">
          <label className="text-xs font-bold text-slate-700">Search:</label>
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search site, location..."
              className="w-48 sm:w-60 px-3 py-1.5 pr-7 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="Clear Search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Printable Heading (Only visible when printing) */}
      <div className="hidden print:block mb-4">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-2">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              ADI SHAKTI BUILDERS & DEVELOPERS
            </h1>
            <h2 className="text-sm font-bold text-slate-700">
              Project / Site Master List
            </h2>
          </div>
          <div className="text-right text-[11px] text-slate-600 font-semibold">
            <p>
              Generated on:{" "}
              {new Date().toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
            <p>Total Records: {filtered.length}</p>
          </div>
        </div>
      </div>

      {/* Site Directory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#f8f9fa] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 text-center font-bold text-slate-700 border-r border-slate-200 w-16">
                  S NO.
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  SITE / PROJECT NAME
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  LOCATION
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  CREATED DATE
                </th>
                <th className="print:hidden py-3.5 px-4 font-bold text-slate-700 text-center w-28">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan="5"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                      <span>Loading sites from MongoDB...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="5"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {projects.length === 0
                      ? "No sites found in database. Add a new site above to see it here."
                      : `No sites found matching "${searchTerm}".`}
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors border-b border-slate-200"
                  >
                    <td className="py-4 px-4 text-center font-bold text-slate-800 border-r border-slate-200">
                      {idx + 1}
                    </td>
                    <td className="py-4 px-4 font-black text-slate-900 border-r border-slate-200">
                      {item.name}
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-600 border-r border-slate-200">
                      {item.location || "—"}
                    </td>
                    <td className="py-4 px-4 text-xs font-semibold text-slate-500 border-r border-slate-200">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="print:hidden py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#48cae4] hover:bg-[#00b4d8] text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                          title="Edit this site"
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDelete(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#ff5a5f] hover:bg-[#e03a3e] text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                          title="Delete this site"
                        >
                          <Trash2 size={12} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200/60 mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Delete Site / Project?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to delete site{" "}
                <strong className="text-slate-900 font-bold">
                  &ldquo;{deletingItem.name}&rdquo;
                </strong>
                ? This will permanently remove it from MongoDB database.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDelete}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {savingDelete && <Loader2 size={13} className="animate-spin" />}
                <span>{savingDelete ? "Deleting..." : "Delete Permanently"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
