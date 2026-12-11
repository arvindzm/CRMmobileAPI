import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Edit3,
  Trash2,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Maximize2,
  RotateCcw,
  Copy,
  Check,
  FileText,
  FileSpreadsheet,
  Printer,
  Plus,
  AlertTriangle,
  Loader2,
  Save,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function PlotSizeList() {
  const navigate = useNavigate();

  const [plotSizes, setPlotSizes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);

  // Edit Modal State
  const [editModalItem, setEditModalItem] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    width: "0",
    widthInch: "",
    height: "0",
    heightInch: "",
    totalArea: "0.00",
    unit: "Sq/Ft",
  });

  // Delete Confirmation Modal State
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  // Fetch plot sizes from MongoDB backend
  const fetchPlotSizes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/plot-sizes");
      if (res.data?.success) {
        setPlotSizes(Array.isArray(res.data.plotSizes) ? res.data.plotSizes : []);
      } else {
        setPlotSizes([]);
      }
    } catch (err) {
      console.error("Failed to load plot sizes from database:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load plot sizes from database.",
      });
      setPlotSizes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlotSizes();
  }, [fetchPlotSizes]);

  // Handle Opening Edit Modal
  const handleOpenEdit = (item) => {
    setEditModalItem(item);
    setEditForm({
      width: String(item.width ?? "0"),
      widthInch:
        item.widthInch !== null && item.widthInch !== undefined
          ? String(item.widthInch)
          : "",
      height: String(item.height ?? "0"),
      heightInch:
        item.heightInch !== null && item.heightInch !== undefined
          ? String(item.heightInch)
          : "",
      totalArea: String(item.totalArea ?? "0.00"),
      unit: item.unit || "Sq/Ft",
    });
  };

  // Recalculate area for edit modal
  const handleEditChange = (field, val) => {
    setEditForm((prev) => {
      const updated = { ...prev, [field]: val };
      const wFt = parseFloat(field === "width" ? val : updated.width) || 0;
      const wIn = parseFloat(field === "widthInch" ? val : updated.widthInch) || 0;
      const hFt = parseFloat(field === "height" ? val : updated.height) || 0;
      const hIn = parseFloat(field === "heightInch" ? val : updated.heightInch) || 0;

      const totalW = wFt + (wIn > 0 ? wIn / 12 : 0);
      const totalH = hFt + (hIn > 0 ? hIn / 12 : 0);

      if (field !== "totalArea" && totalW > 0 && totalH > 0) {
        const area = totalW * totalH;
        updated.totalArea = area % 1 === 0 ? area.toFixed(2) : parseFloat(area.toFixed(2)).toString();
      }
      return updated;
    });
  };

  // Save Edit Modal Changes to MongoDB
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalItem) return;

    const area = parseFloat(editForm.totalArea);
    if (isNaN(area) || area <= 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Total Plot Area greater than 0.",
      });
      return;
    }

    try {
      setSavingEdit(true);
      const payload = {
        width: parseFloat(editForm.width) || 0,
        widthInch:
          editForm.widthInch !== "" && editForm.widthInch !== null
            ? parseFloat(editForm.widthInch)
            : null,
        height: parseFloat(editForm.height) || 0,
        heightInch:
          editForm.heightInch !== "" && editForm.heightInch !== null
            ? parseFloat(editForm.heightInch)
            : null,
        totalArea: area,
        unit: editForm.unit || "Sq/Ft",
        measurementUnit: editForm.unit || "Sq/Ft",
      };

      const res = await api.put(`/plot-sizes/${editModalItem.id}`, payload);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Plot size updated successfully in MongoDB.",
        });
        setEditModalItem(null);
        fetchPlotSizes();
      } else {
        throw new Error(res.data?.message || "Failed to update plot size.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to update plot size in database.",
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
      const res = await api.delete(`/plot-sizes/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Plot size deleted successfully from MongoDB.",
        });
        setDeletingItem(null);
        fetchPlotSizes();
      } else {
        throw new Error(res.data?.message || "Failed to delete plot size.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to delete plot size from database.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Filtered dataset based on Search input
  const filtered = plotSizes.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const w = String(item.width ?? "");
    const wIn = String(item.widthInch ?? "");
    const h = String(item.height ?? "");
    const hIn = String(item.heightInch ?? "");
    const a = String(item.totalArea ?? "");
    const u = String(item.unit || "").toLowerCase();
    const n = String(item.name || "").toLowerCase();

    return (
      w.includes(q) ||
      wIn.includes(q) ||
      h.includes(q) ||
      hIn.includes(q) ||
      a.includes(q) ||
      u.includes(q) ||
      n.includes(q)
    );
  });

  // Action 1: Copy to clipboard (TSV format for Excel/Sheets)
  const handleCopy = async () => {
    try {
      const headers = [
        "S NO.",
        "WIDTH (FT)",
        "WIDTH INCH",
        "HEIGHT (FT)",
        "HEIGHT INCH",
        "PLOT AREA",
        "UNIT",
      ];
      const rows = filtered.map((item, idx) => [
        idx + 1,
        Number(item.width || 0).toFixed(2),
        item.widthInch !== null && item.widthInch !== undefined
          ? Number(item.widthInch).toFixed(2)
          : "",
        Number(item.height || 0).toFixed(2),
        item.heightInch !== null && item.heightInch !== undefined
          ? Number(item.heightInch).toFixed(2)
          : "",
        `${Number(item.totalArea || 0).toFixed(2)} ${item.unit || "Sq/Ft"}`,
        item.unit || "Sq/Ft",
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
      "WIDTH (FT)",
      "WIDTH INCH",
      "HEIGHT (FT)",
      "HEIGHT INCH",
      "PLOT AREA",
      "UNIT",
    ];
    const rows = filtered.map((item, idx) => [
      idx + 1,
      Number(item.width || 0).toFixed(2),
      item.widthInch !== null && item.widthInch !== undefined
        ? Number(item.widthInch).toFixed(2)
        : "",
      Number(item.height || 0).toFixed(2),
      item.heightInch !== null && item.heightInch !== undefined
        ? Number(item.heightInch).toFixed(2)
        : "",
      Number(item.totalArea || 0).toFixed(2),
      `"${item.unit || "Sq/Ft"}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Plot_Size_List_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Action 3: Export Excel (.xlsx)
  const handleExportExcel = () => {
    const exportData = filtered.map((item, idx) => ({
      "S NO.": idx + 1,
      "WIDTH (FT)": Number(item.width || 0).toFixed(2),
      "WIDTH INCH":
        item.widthInch !== null && item.widthInch !== undefined
          ? Number(item.widthInch).toFixed(2)
          : "",
      "HEIGHT (FT)": Number(item.height || 0).toFixed(2),
      "HEIGHT INCH":
        item.heightInch !== null && item.heightInch !== undefined
          ? Number(item.heightInch).toFixed(2)
          : "",
      "PLOT AREA": `${Number(item.totalArea || 0).toFixed(2)} ${
        item.unit || "Sq/Ft"
      }`,
      UNIT: item.unit || "Sq/Ft",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Plot Size Master");
    XLSX.writeFile(
      workbook,
      `Plot_Size_List_${new Date().toISOString().slice(0, 10)}.xlsx`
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

      {/* Top Header Card (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center border border-[#5A0000]/15 shrink-0">
            <Maximize2 size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Plot Size Master List
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Standard plot dimensions, square feet areas, and unit details
            </p>
          </div>
        </div>

        {/* Link back to Create Plot Size Master form */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/admin/master/plot-size")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Add New Plot Size</span>
          </button>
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

      {/* ============================================================== */}
      {/* DATATABLE TOOLBAR: [Copy] [CSV] [Excel] [Print] [Refresh]  Search: */}
      {/* ============================================================== */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Left Export Buttons: Copy, CSV, Excel, Print, Refresh */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Copy Button */}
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

          {/* CSV Button */}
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

          {/* Excel Button */}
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

          {/* Print Button */}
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

          {/* Refresh button */}
          <button
            type="button"
            onClick={fetchPlotSizes}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
            title="Refresh database records"
          >
            <RotateCcw size={12} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right: Search Input */}
        <div className="flex items-center gap-2 ml-auto">
          <label className="text-xs font-bold text-slate-700">Search:</label>
          <div className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by width, height..."
              className="w-44 sm:w-60 px-3 py-1.5 pr-7 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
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
              Plot Size Master List (MongoDB Database)
            </h2>
          </div>
          <div className="text-right text-[11px] text-slate-600 font-semibold">
            <p>Generated on: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
            <p>Total Records: {filtered.length}</p>
          </div>
        </div>
      </div>

      {/* Table Card (Matches the Uploaded Screenshot 100%) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#f8f9fa] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 text-center font-bold text-slate-700 border-r border-slate-200 w-16">
                  S NO.
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  WIDTH
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  WIDTH INCH
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  HEIGHT
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  HEIGHT INCH
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  PLOT AREA
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200 text-center">
                  UNIT
                </th>
                <th className="print:hidden py-3.5 px-4 font-bold text-slate-700 text-center w-36">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan="8"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 size={18} className="animate-spin text-[#5A0000]" />
                      <span>Loading plot sizes from MongoDB...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="8"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {plotSizes.length === 0
                      ? "No plot sizes found in database. Define plot sizes in Plot Size Master to view them here."
                      : `No plot sizes found matching "${searchTerm}".`}
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors border-b border-slate-200"
                  >
                    {/* S NO. */}
                    <td className="py-4 px-4 text-center font-bold text-slate-800 border-r border-slate-200">
                      {idx + 1}
                    </td>

                    {/* WIDTH */}
                    <td className="py-4 px-4 font-bold text-slate-900 border-r border-slate-200">
                      {Number(item.width || 0).toFixed(2)}
                      <span className="text-[10px] font-semibold text-slate-500 ml-1">
                        {item.unit === "Sq/M" ? "M" : "Ft"}
                      </span>
                    </td>

                    {/* WIDTH INCH */}
                    <td className="py-4 px-4 font-semibold text-slate-700 border-r border-slate-200">
                      {item.widthInch !== null && item.widthInch !== undefined
                        ? Number(item.widthInch).toFixed(2)
                        : ""}
                    </td>

                    {/* HEIGHT */}
                    <td className="py-4 px-4 font-bold text-slate-900 border-r border-slate-200">
                      {Number(item.height || 0).toFixed(2)}
                      <span className="text-[10px] font-semibold text-slate-500 ml-1">
                        {item.unit === "Sq/M" ? "M" : "Ft"}
                      </span>
                    </td>

                    {/* HEIGHT INCH */}
                    <td className="py-4 px-4 font-semibold text-slate-700 border-r border-slate-200">
                      {item.heightInch !== null && item.heightInch !== undefined
                        ? Number(item.heightInch).toFixed(2)
                        : ""}
                    </td>

                    {/* PLOT AREA */}
                    <td className="py-4 px-4 border-r border-slate-200">
                      <div className="font-bold text-slate-900 leading-tight">
                        <div>{Number(item.totalArea || 0).toFixed(2)}</div>
                        <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                          {item.unit || "Sq/Ft"}
                        </div>
                      </div>
                    </td>

                    {/* UNIT (Navy Badge) */}
                    <td className="py-4 px-4 border-r border-slate-200 text-center">
                      <span className="inline-block px-3 py-1 rounded-md bg-[#1d3557] text-white text-xs font-bold shadow-2xs">
                        {item.unit || "Sq/Ft"}
                      </span>
                    </td>

                    {/* ACTION (Stacked Cyan Edit & Red Delete Buttons) */}
                    <td className="print:hidden py-4 px-4 text-center">
                      <div className="flex flex-col items-center justify-center gap-1.5">
                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="w-24 px-3 py-1.5 rounded-xl bg-[#48cae4] hover:bg-[#00b4d8] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                          title="Edit this plot size"
                        >
                          <Edit3 size={13} />
                          <span>Edit</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => setDeletingItem(item)}
                          className="w-24 px-3 py-1.5 rounded-xl bg-[#ff5a5f] hover:bg-[#e03a3e] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                          title="Delete this plot size"
                        >
                          <Trash2 size={13} />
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

      {/* Bottom Step Navigation / Back */}
      <div className="print:hidden flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => navigate("/admin/master/plot-size")}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Create Plot Size Master</span>
        </button>

        <div className="text-xs text-slate-500 font-semibold">
          Total Plot Sizes in MongoDB: <span className="text-slate-900 font-bold">{plotSizes.length}</span>
        </div>
      </div>

      {/* ============================================================== */}
      {/* EDIT MODAL                                                     */}
      {/* ============================================================== */}
      {editModalItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-200">
                  <Edit3 size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Edit Plot Size Master
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Update dimensions and area directly in MongoDB
                  </p>
                </div>
              </div>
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
              {/* Measurement Unit */}
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Measurement Unit <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleEditChange("unit", "Sq/Ft")}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      (editForm.unit || "Sq/Ft") === "Sq/Ft"
                        ? "bg-[#5A0000] text-white border-[#5A0000]"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    Sq/Ft (Feet)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditChange("unit", "Sq/M")}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      editForm.unit === "Sq/M"
                        ? "bg-[#5A0000] text-white border-[#5A0000]"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    Sq/M (Meter)
                  </button>
                </div>
              </div>

              {/* Width & Inch */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Width ({editForm.unit === "Sq/M" ? "Meter" : "Feet"})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={editForm.width}
                    onChange={(e) => handleEditChange("width", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Width Inch
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="11.99"
                    value={editForm.widthInch}
                    onChange={(e) => handleEditChange("widthInch", e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
              </div>

              {/* Height & Inch */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Height ({editForm.unit === "Sq/M" ? "Meter" : "Feet"})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={editForm.height}
                    onChange={(e) => handleEditChange("height", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Height Inch
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    max="11.99"
                    value={editForm.heightInch}
                    onChange={(e) => handleEditChange("heightInch", e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
              </div>

              {/* Total Area & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Total Plot Area ({editForm.unit || "Sq/Ft"}) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={editForm.totalArea}
                    onChange={(e) => handleEditChange("totalArea", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    Unit Selected
                  </label>
                  <select
                    value={editForm.unit || "Sq/Ft"}
                    onChange={(e) => handleEditChange("unit", e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  >
                    <option value="Sq/Ft">Square Feet (Sq/Ft)</option>
                    <option value="Sq/M">Square Meter (Sq/M)</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const id = editModalItem.id;
                    setEditModalItem(null);
                    navigate(`/admin/master/plot-size?edit=${id}`);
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
                  Delete Plot Size Master?
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to permanently delete plot size{" "}
                  <strong className="text-slate-900 font-bold">
                    {Number(deletingItem.totalArea || 0).toFixed(2)}{" "}
                    {deletingItem.unit || "Sq/Ft"}
                  </strong>{" "}
                  ({Number(deletingItem.width || 0).toFixed(2)} Ft ×{" "}
                  {Number(deletingItem.height || 0).toFixed(2)} Ft) from MongoDB?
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
                  <>
                    <Trash2 size={14} />
                    <span>Yes, Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
