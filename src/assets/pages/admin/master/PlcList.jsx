import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  X,
  RotateCcw,
  Plus,
  AlertTriangle,
  Loader2,
  Save,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function PlcList() {
  const navigate = useNavigate();

  const [plcs, setPlcs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);

  // Pagination state (10 entries per page default)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Edit Modal State
  const [editModalItem, setEditModalItem] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    chargePercent: "0.00",
  });

  // Delete Confirmation Modal State
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  // Fetch PLCs live from MongoDB
  const fetchPlcs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/plc");
      if (res.data?.success) {
        setPlcs(Array.isArray(res.data.plcs) ? res.data.plcs : []);
      } else {
        setPlcs([]);
      }
    } catch (err) {
      console.error("Failed to load PLCs from database:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load PLCs from database.",
      });
      setPlcs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlcs();
  }, [fetchPlcs]);

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setEditModalItem(item);
    setEditForm({
      name: item.name || "",
      chargePercent:
        item.chargePercent !== undefined && item.chargePercent !== null
          ? String(Number(item.chargePercent).toFixed(2))
          : "0.00",
    });
  };

  // Save Edit to MongoDB
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalItem) return;

    const cleanName = editForm.name.trim();
    if (!cleanName) {
      setFeedback({
        type: "error",
        text: "Please enter PLC Name.",
      });
      return;
    }

    const percent = parseFloat(editForm.chargePercent);
    if (isNaN(percent) || percent < 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid non-negative PLC Charge.",
      });
      return;
    }

    try {
      setSavingEdit(true);
      const payload = {
        name: cleanName,
        chargePercent: percent,
      };

      const res = await api.put(`/plc/${editModalItem.id}`, payload);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "PLC updated successfully in MongoDB.",
        });
        setEditModalItem(null);
        fetchPlcs();
      } else {
        throw new Error(res.data?.message || "Failed to update PLC.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to update PLC in database.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Handle Delete Confirmation from MongoDB
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      setSavingDelete(true);
      const res = await api.delete(`/plc/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || `PLC "${deletingItem.name}" deleted successfully.`,
        });
        setDeletingItem(null);
        fetchPlcs();
      } else {
        throw new Error(res.data?.message || "Failed to delete PLC.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to delete PLC from database.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Filtered dataset based on Search input
  const filtered = plcs.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const n = String(item.name || "").toLowerCase();
    const c = String(item.chargePercent || "");

    return n.includes(q) || c.includes(q);
  });

  // Pagination calculation
  const totalEntries = filtered.length;
  const totalPages = Math.ceil(totalEntries / pageSize) || 1;
  const validCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const paginatedRows = filtered.slice(startIndex, startIndex + pageSize);

  // Action 1: Copy to clipboard (TSV format for Excel/Sheets)
  const handleCopy = async () => {
    try {
      const headers = ["PLC NAME", "PLC CHARGE"];
      const rows = filtered.map((item) => [
        (item.name || "").toUpperCase(),
        Number(item.chargePercent || 0).toFixed(2),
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
    const headers = ["PLC NAME", "PLC CHARGE"];
    const rows = filtered.map((item) => [
      `"${(item.name || "").toUpperCase()}"`,
      Number(item.chargePercent || 0).toFixed(2),
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `PLC_List_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Action 3: Export Excel (.xlsx)
  const handleExportExcel = () => {
    const exportData = filtered.map((item) => ({
      "PLC NAME": (item.name || "").toUpperCase(),
      "PLC CHARGE": Number(item.chargePercent || 0).toFixed(2),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "PLC List");
    XLSX.writeFile(
      workbook,
      `PLC_List_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  // Action 4: Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Steps Navigation Bar (Hidden during print) */}
      <div className="print:hidden">
        <MasterStepsNav />
      </div>

      {/* Top Title: PLC List (Matches Uploaded Screenshot Exactly) */}
      <div className="print:hidden flex items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          PLC List
        </h1>
        <button
          type="button"
          onClick={() => navigate("/admin/master/plc")}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
        >
          <Plus size={16} />
          <span>Create PLC Master</span>
        </button>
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

      {/* Main White Card Container (Matches Screenshot 100%) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0">
        {/* ============================================================== */}
        {/* TOP TOOLBAR: [Copy] [CSV] [Excel] [Print]           Search:    */}
        {/* ============================================================== */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
          {/* Left Buttons: Copy, CSV, Excel, Print */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopy}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {copied ? "Copied!" : "Copy"}
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              CSV
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              Excel
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              Print
            </button>

            {/* Refresh Button */}
            <button
              type="button"
              onClick={fetchPlcs}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer"
              title="Refresh MongoDB Data"
            >
              <RotateCcw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>

          {/* Right: Search Input */}
          <div className="flex items-center gap-2 ml-auto">
            <label className="text-xs sm:text-sm font-bold text-slate-700">
              Search:
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-48 sm:w-60 px-3 py-1.5 pr-7 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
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
                PLC List (Preferential Location Charges)
              </h2>
            </div>
            <div className="text-right text-[11px] text-slate-600 font-semibold">
              <p>
                Generated:{" "}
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

        {/* Table (3 Columns: PLC NAME, PLC CHARGE, ACTION - Exact Screenshot Match) */}
        <div className="w-full overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#fcfdfd] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-4 px-6 font-bold text-slate-700 border-r border-slate-200 w-1/2">
                  PLC NAME
                </th>
                <th className="py-4 px-6 font-bold text-slate-700 border-r border-slate-200 w-1/4">
                  PLC CHARGE
                </th>
                <th className="print:hidden py-4 px-6 font-bold text-slate-700 w-1/4">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan="3"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 size={18} className="animate-spin text-[#5A0000]" />
                      <span>Loading PLC list from database...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="3"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {plcs.length === 0
                      ? "No PLC records found in database. Create PLC Master to view them here."
                      : `No PLC records found matching "${searchTerm}".`}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors border-b border-slate-200"
                  >
                    {/* PLC NAME (e.g. CORNER PLOT, NO) */}
                    <td className="py-4 px-6 font-bold text-slate-900 uppercase border-r border-slate-200">
                      {item.name}
                    </td>

                    {/* PLC CHARGE (e.g. 10.00, 0.00) */}
                    <td className="py-4 px-6 font-bold text-slate-800 border-r border-slate-200">
                      {Number(item.chargePercent || 0).toFixed(2)}
                    </td>

                    {/* ACTION (Side-by-Side: Cyan Edit & Red Delete) */}
                    <td className="print:hidden py-4 px-6">
                      <div className="flex items-center gap-2">
                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="px-5 py-1.5 rounded-lg bg-[#38bdf8] hover:bg-[#0284c7] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                        >
                          Edit
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          className="px-5 py-1.5 rounded-lg bg-[#f87171] hover:bg-[#ef4444] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Bottom Pagination & Counter (Matches Screenshot: Showing 1 to 2 of 2 entries | Previous 1 Next) */}
        <div className="print:hidden flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-slate-500 font-semibold">
          <div>
            Showing{" "}
            <span className="text-slate-800 font-bold">
              {filtered.length === 0 ? 0 : startIndex + 1}
            </span>{" "}
            to{" "}
            <span className="text-slate-800 font-bold">
              {Math.min(startIndex + pageSize, totalEntries)}
            </span>{" "}
            of{" "}
            <span className="text-slate-800 font-bold">{totalEntries}</span>{" "}
            entries
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={validCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Previous
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setCurrentPage(pg)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  pg === validCurrentPage
                    ? "bg-[#5A0000] text-white shadow-xs"
                    : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                }`}
              >
                {pg}
              </button>
            ))}

            <button
              type="button"
              disabled={validCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Back to Form link */}
      <div className="print:hidden flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => navigate("/admin/master/plc")}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Create PLC Master</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* EDIT MODAL                                                     */}
      {/* ============================================================== */}
      {editModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                Edit PLC Master
              </h3>
              <button
                type="button"
                onClick={() => setEditModalItem(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  PLC Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  PLC Charge (%) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editForm.chargePercent}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      chargePercent: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const id = editModalItem.id;
                    setEditModalItem(null);
                    navigate(`/admin/master/plc?edit=${id}`);
                  }}
                  className="text-xs font-bold text-slate-600 hover:text-[#5A0000] underline cursor-pointer"
                >
                  Open in Full Form
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditModalItem(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {savingEdit ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Save size={14} />
                        <span>Update in DB</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DELETE CONFIRMATION MODAL                                      */}
      {/* ============================================================== */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200 shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900">
                  Delete PLC?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to permanently delete PLC{" "}
                  <strong className="text-slate-900 font-bold">
                    "{deletingItem.name}" ({Number(deletingItem.chargePercent || 0).toFixed(2)})
                  </strong>{" "}
                  from MongoDB?
                </p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={savingDelete}
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDelete}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
              >
                {savingDelete ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
