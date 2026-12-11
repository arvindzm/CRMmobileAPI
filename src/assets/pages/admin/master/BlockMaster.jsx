import React, { useState, useEffect, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  Grid2X2,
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
  Filter,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function BlockMaster() {
  const [sites, setSites] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [filterSite, setFilterSite] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  const [formData, setFormData] = useState({
    siteName: "",
    sectorName: "",
    name: "",
  });

  // Fetch sites, sectors, and blocks directly from MongoDB
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [projRes, secRes, blkRes] = await Promise.all([
        api.get("/projects"),
        api.get("/sectors"),
        api.get("/blocks"),
      ]);
      if (projRes.data?.success) {
        setSites(Array.isArray(projRes.data.projects) ? projRes.data.projects : []);
      } else {
        setSites([]);
      }
      if (secRes.data?.success) {
        setSectors(Array.isArray(secRes.data.sectors) ? secRes.data.sectors : []);
      } else {
        setSectors([]);
      }
      if (blkRes.data?.success) {
        setBlocks(Array.isArray(blkRes.data.blocks) ? blkRes.data.blocks : []);
      } else {
        setBlocks([]);
      }
    } catch (err) {
      console.error("Failed to fetch block master data:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load blocks from database.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Available sectors filtered by selected site
  const availableSectorsForForm = sectors.filter(
    (s) =>
      !formData.siteName ||
      (s.siteName || "").toLowerCase() === formData.siteName.toLowerCase()
  );

  const resetForm = () => {
    setEditingId(null);
    setFormData({ siteName: "", sectorName: "", name: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const siteName = formData.siteName.trim();
    const name = formData.name.trim();

    if (!siteName || !name) {
      setFeedback({
        type: "error",
        text: "Please select Site and enter Block Name.",
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        siteName,
        sectorName: formData.sectorName.trim(),
        name,
      };

      const res = editingId
        ? await api.put(`/blocks/${editingId}`, payload)
        : await api.post("/blocks", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Block saved successfully in MongoDB.",
        });
        resetForm();
        fetchData();
      } else {
        throw new Error(res.data?.message || "Failed to save block.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || err.message || "Unable to save block.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setFormData({
      siteName: item.siteName || "",
      sectorName: item.sectorName || "",
      name: item.name || "",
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
      const res = await api.delete(`/blocks/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || `Block "${deletingItem.name}" deleted successfully.`,
        });
        if (editingId === deletingItem.id) resetForm();
        setDeletingItem(null);
        fetchData();
      } else {
        throw new Error(res.data?.message || "Unable to delete block.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || err.message || "Unable to delete block.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Filtered dataset
  const filtered = blocks.filter((b) => {
    const matchesSite =
      !filterSite ||
      (b.siteName || "").toLowerCase() === filterSite.toLowerCase();
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (b.name || "").toLowerCase().includes(q) ||
      (b.sectorName || "").toLowerCase().includes(q) ||
      (b.siteName || "").toLowerCase().includes(q);

    return matchesSite && matchesSearch;
  });

  // Action 1: Copy to clipboard (TSV format)
  const handleCopy = async () => {
    try {
      const headers = [
        "S NO.",
        "SITE NAME",
        "SECTOR NAME",
        "BLOCK NAME",
        "CREATED DATE",
      ];
      const rows = filtered.map((item, idx) => [
        idx + 1,
        item.siteName || "",
        item.sectorName || "—",
        item.name || "",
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
    const headers = [
      "S NO.",
      "SITE NAME",
      "SECTOR NAME",
      "BLOCK NAME",
      "CREATED DATE",
    ];
    const rows = filtered.map((item, idx) => [
      idx + 1,
      `"${item.siteName || ""}"`,
      `"${item.sectorName || "—"}"`,
      `"${item.name || ""}"`,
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
      `Block_Master_List_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Action 3: Export Excel (.xlsx)
  const handleExportExcel = () => {
    const exportData = filtered.map((item, idx) => ({
      "S NO.": idx + 1,
      "SITE NAME": item.siteName || "",
      "SECTOR NAME": item.sectorName || "—",
      "BLOCK NAME": item.name || "",
      "CREATED DATE": item.createdAt
        ? new Date(item.createdAt).toLocaleDateString("en-IN")
        : "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Blocks");
    XLSX.writeFile(
      workbook,
      `Block_Master_List_${new Date().toISOString().slice(0, 10)}.xlsx`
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
            <Grid2X2 size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Block Master
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Add Blocks under Sites &amp; Sectors — all blocks are saved directly in MongoDB
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">
            <span>Total Blocks: {blocks.length}</span>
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

      {/* Add / Edit Block Form Card (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-7 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900">
            {editingId ? "Update Block" : "Add New Block"}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            {/* Select Site */}
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Select Site <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.siteName}
                onChange={(e) =>
                  setFormData((p) => ({
                    ...p,
                    siteName: e.target.value,
                    sectorName: "",
                  }))
                }
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] cursor-pointer"
              >
                <option value="">Select Site</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.name}>
                    {site.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Sector (filtered by site) */}
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Select Sector
              </label>
              <select
                value={formData.sectorName}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, sectorName: e.target.value }))
                }
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] cursor-pointer"
              >
                <option value="">Select Sector (Optional)</option>
                {availableSectorsForForm.map((sec) => (
                  <option key={sec.id} value={sec.name}>
                    {sec.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Block Name */}
            <div className="space-y-1.5">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Block Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData((p) => ({ ...p, name: e.target.value }))
                }
                placeholder="e.g. Block A"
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
                  ? "Update Block"
                  : "Save Block"}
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
            onClick={fetchData}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right: Site Filter & Search Input */}
        <div className="flex items-center gap-3 ml-auto flex-wrap">
          {/* Site Filter */}
          <div className="flex items-center gap-1.5">
            <Filter size={13} className="text-slate-400 shrink-0" />
            <select
              value={filterSite}
              onChange={(e) => setFilterSite(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] cursor-pointer"
            >
              <option value="">All Sites</option>
              {sites.map((site) => (
                <option key={site.id} value={site.name}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-700">Search:</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search block, sector..."
                className="w-44 sm:w-56 px-3 py-1.5 pr-7 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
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
      </div>

      {/* Printable Heading (Only visible when printing) */}
      <div className="hidden print:block mb-4">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-2">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              ADI SHAKTI BUILDERS & DEVELOPERS
            </h1>
            <h2 className="text-sm font-bold text-slate-700">
              Block Master List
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

      {/* Block Directory Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#f8f9fa] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 text-center font-bold text-slate-700 border-r border-slate-200 w-16">
                  S NO.
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  SITE NAME
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  SECTOR NAME
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  BLOCK NAME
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
                    colSpan="6"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                      <span>Loading blocks from MongoDB...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {blocks.length === 0
                      ? "No blocks found in database. Add a new block above to view it here."
                      : `No blocks found matching "${searchTerm}".`}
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
                    <td className="py-4 px-4 font-semibold text-slate-700 border-r border-slate-200">
                      {item.siteName}
                    </td>
                    <td className="py-4 px-4 font-semibold text-slate-600 border-r border-slate-200">
                      {item.sectorName || "—"}
                    </td>
                    <td className="py-4 px-4 font-black text-slate-900 border-r border-slate-200">
                      {item.name}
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
                          title="Edit this block"
                        >
                          <Edit3 size={12} />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDelete(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#ff5a5f] hover:bg-[#e03a3e] text-white text-xs font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                          title="Delete this block"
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
                Delete Block?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to delete block{" "}
                <strong className="text-slate-900 font-bold">
                  &ldquo;{deletingItem.name}&rdquo; ({deletingItem.siteName}
                  {deletingItem.sectorName ? ` - ${deletingItem.sectorName}` : ""})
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
