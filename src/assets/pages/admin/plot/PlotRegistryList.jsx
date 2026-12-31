import React, { useState, useEffect, useCallback } from "react";
import {
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Eye,
  Edit2,
  FileDown,
  AlertCircle,
  CheckCircle2,
  X,
  Save,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";
import RegistryDocumentPreview from "./RegistryDocumentPreview";
import { exportRegistryToPDF, exportRegistryToWord } from "./registryExportUtils";

function fmtNum(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "0";
  return Number(val).toLocaleString("en-IN");
}

function fmtMoney(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "₹ 0";
  return "₹ " + Number(val).toLocaleString("en-IN");
}

function fmtDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(val);
  }
}

export default function PlotRegistryList() {
  const [registries, setRegistries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [siteFilter, setSiteFilter] = useState("");
  const [siteOptions, setSiteOptions] = useState([]);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 15;

  const [summary, setSummary] = useState({
    totalRecords: 0,
    totalSites: 0,
    totalSectorBlocks: 0,
    totalPlots: 0,
    totalArea: 0,
    totalRate: 0,
    totalAmount: 0,
    totalPlc: 0,
  });

  // Modals
  const [previewRegistry, setPreviewRegistry] = useState(null);
  const [editRecord, setEditRecord] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchSiteOptions = useCallback(async () => {
    try {
      const res = await api.get("/plots/filters-meta");
      if (res.data?.filtersMeta?.sites) {
        setSiteOptions(res.data.filtersMeta.sites);
      }
    } catch {
      // silent
    }
  }, []);

  const fetchRegistries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/plot-registries", {
        params: {
          search: search.trim(),
          status: statusFilter,
          site: siteFilter,
          page: currentPage,
          limit: pageSize,
        },
      });
      if (res.data?.success) {
        setRegistries(res.data.registries || []);
        setTotalCount(res.data.count || 0);
        setTotalPages(res.data.totalPages || 1);
        setSummary(
          res.data.summary || {
            totalArea: 0,
            totalRate: 0,
            totalAmount: 0,
            totalPlc: 0,
          }
        );
      } else {
        setRegistries([]);
      }
    } catch (err) {
      console.error("Failed to fetch Plot Registry List:", err);
      showToast("error", err.response?.data?.message || "Failed to load Plot Registry List.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, siteFilter, currentPage, pageSize, showToast]);

  useEffect(() => {
    fetchSiteOptions();
  }, [fetchSiteOptions]);

  useEffect(() => {
    fetchRegistries();
  }, [fetchRegistries]);

  // ── Edit Modal Save ───────────────────────────────────────────────────────
  const openEditModal = (rec) => {
    setEditRecord({
      ...rec,
      registryDate: rec.registryDate
        ? new Date(rec.registryDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editRecord) return;
    setSavingEdit(true);
    try {
      const res = await api.put(`/plot-registries/${editRecord.id}`, editRecord);
      if (res.data?.success) {
        showToast("success", res.data.message || "Registry updated in MongoDB.");
        setEditRecord(null);
        fetchRegistries();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to update registry.");
    } finally {
      setSavingEdit(false);
    }
  };

  // ── Export Toolbar (Copy, CSV, Excel, Print) ──────────────────────────────
  const handleCopy = () => {
    if (!registries.length) {
      showToast("error", "No data to copy");
      return;
    }
    const headers = [
      "S NO.",
      "SITE DETAILS",
      "SECTOR/BLOCK",
      "PLOT NO.",
      "AREA",
      "RATE",
      "AMOUNT",
      "PLC",
      "REGISTRY INFO",
    ];
    const rows = registries.map((r, i) => [
      (currentPage - 1) * pageSize + i + 1,
      r.siteName || "",
      `${r.sectorName || "—"} / ${r.blockName || "—"}`,
      r.plotNumber || "",
      `${r.areaSqFt || 0} ${r.unit || "Sq/Ft"}`,
      r.plotRate || 0,
      r.totalPlotAmount || 0,
      r.plcAmount || 0,
      `${r.registryNo} | ${r.customerName} | ${fmtDate(r.registryDate)}`,
    ]);
    const tsv = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(tsv);
    showToast("success", "Registered plots copied to clipboard!");
  };

  const handleExportCSV = () => {
    if (!registries.length) {
      showToast("error", "No data to export");
      return;
    }
    const headers = [
      "S NO.",
      "SITE DETAILS",
      "SECTOR/BLOCK",
      "PLOT NO.",
      "AREA",
      "RATE",
      "AMOUNT",
      "PLC",
      "REGISTRY NO",
      "CUSTOMER NAME",
      "REGISTRY DATE",
    ];
    const csvRows = registries.map((r, i) => [
      (currentPage - 1) * pageSize + i + 1,
      `"${(r.siteName || "").replace(/"/g, '""')}"`,
      `"${r.sectorName || "—"} / ${r.blockName || "—"}"`,
      `"${r.plotNumber || ""}"`,
      r.areaSqFt || 0,
      r.plotRate || 0,
      r.totalPlotAmount || 0,
      r.plcAmount || 0,
      `"${r.registryNo || ""}"`,
      `"${(r.customerName || "").replace(/"/g, '""')}"`,
      `"${fmtDate(r.registryDate)}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...csvRows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `registered_plots_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "CSV downloaded!");
  };

  const handleExportExcel = () => {
    if (!registries.length) {
      showToast("error", "No data to export");
      return;
    }
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8"></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background-color:#c59a3f;color:#ffffff;">
              <th>S NO.</th><th>SITE DETAILS</th><th>SECTOR/BLOCK</th><th>PLOT NO.</th>
              <th>AREA</th><th>RATE</th><th>AMOUNT</th><th>PLC</th><th>REGISTRY INFO</th>
            </tr>
          </thead>
          <tbody>
            ${registries
              .map(
                (r, i) => `
              <tr>
                <td>${(currentPage - 1) * pageSize + i + 1}</td>
                <td>${r.siteName || ""}</td>
                <td>${r.sectorName || "—"} / ${r.blockName || "—"}</td>
                <td>${r.plotNumber || ""}</td>
                <td>${r.areaSqFt || 0}</td>
                <td>${r.plotRate || 0}</td>
                <td>${r.totalPlotAmount || 0}</td>
                <td>${r.plcAmount || 0}</td>
                <td>${r.registryNo} - ${r.customerName} (${fmtDate(r.registryDate)})</td>
              </tr>`
              )
              .join("")}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" align="right"><b>TOTAL SUMMARY:</b></td>
              <td><b>${summary.totalArea}</b></td>
              <td><b>${summary.totalRate}</b></td>
              <td><b>${summary.totalAmount}</b></td>
              <td><b>${summary.totalPlc}</b></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `registered_plots_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("success", "Excel file downloaded!");
  };

  const handlePrintTable = () => {
    window.print();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-xl text-white font-medium text-sm ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── Page Header (Matching Reference Image) ───────────────────────────── */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
          Plot Registry Directory
        </h1>
      </div>

      {/* ── CARD: Registered Plots (Gold/Mustard Banner #c59a3f) ─────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#c59a3f] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2.5 font-bold text-base sm:text-lg">
            <FileSpreadsheet className="w-5 h-5 text-white/95" />
            <span>Registered Plots</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={siteFilter}
              onChange={(e) => {
                setSiteFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs font-semibold bg-black/15 text-white border border-white/25 rounded-lg px-2.5 py-1.5 focus:outline-none [&>option]:text-slate-800"
            >
              <option value="">All Sites</option>
              {siteOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs font-semibold bg-black/15 text-white border border-white/25 rounded-lg px-2.5 py-1.5 focus:outline-none [&>option]:text-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="Registered">Registered</option>
              <option value="Verified">Verified</option>
              <option value="Draft">Draft</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSiteFilter("");
                setStatusFilter("all");
                setSearch("");
                setCurrentPage(1);
              }}
              className="text-xs text-white/90 hover:text-white px-2.5 py-1.5 rounded-lg bg-black/15 hover:bg-black/25 flex items-center gap-1 transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <button
              type="button"
              onClick={fetchRegistries}
              disabled={loading}
              className="text-xs text-white/90 hover:text-white px-2.5 py-1.5 rounded-lg bg-black/15 hover:bg-black/25 flex items-center gap-1 transition"
            >
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Toolbar: Export Buttons & Search */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Excel
            </button>
            <button
              type="button"
              onClick={handlePrintTable}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Print
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Search:</label>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs px-3 py-1.5 rounded border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] w-48 sm:w-60"
            />
          </div>
        </div>

        {/* Horizontally Scrollable Table (Exact 10 Columns) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[1050px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">SITE DETAILS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">SECTOR/BLOCK</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLOT NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">AREA</th>
                <th className="px-4 py-3.5 whitespace-nowrap">RATE</th>
                <th className="px-4 py-3.5 whitespace-nowrap">AMOUNT</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLC</th>
                <th className="px-4 py-3.5 whitespace-nowrap">REGISTRY INFO</th>
                <th className="px-4 py-3.5 text-center whitespace-nowrap">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="10" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#c59a3f]" />
                    <span>Loading registered plots from MongoDB...</span>
                  </td>
                </tr>
              ) : registries.length === 0 ? (
                <tr>
                  <td colSpan="10" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No data available in table
                  </td>
                </tr>
              ) : (
                registries.map((r, idx) => {
                  const sNo = (currentPage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={r.id || r._id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{sNo}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{r.siteName}</div>
                        {r.bookingNo && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            BK: {r.bookingNo}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {r.sectorName || "—"} / {r.blockName || "—"}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#701a28]">{r.plotNumber}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {fmtNum(r.areaSqFt)} <span className="text-[10px] text-slate-400">{r.unit || "Sq/Ft"}</span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">{fmtMoney(r.plotRate)}</td>
                      <td className="px-4 py-3.5 font-bold text-emerald-700 whitespace-nowrap">
                        {fmtMoney(r.totalPlotAmount)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-sky-600 whitespace-nowrap">
                        {fmtMoney(r.plcAmount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-slate-900">{r.registryNo}</div>
                        <div className="text-[11px] text-slate-700">{r.customerName}</div>
                        <div className="text-[10px] text-slate-500">
                          {fmtDate(r.registryDate)} •{" "}
                          <span
                            className={`font-bold ${
                              r.status === "Registered"
                                ? "text-emerald-700"
                                : r.status === "Draft"
                                ? "text-amber-600"
                                : "text-slate-600"
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewRegistry(r)}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                            title="Preview & Print A4 Agreement"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Agreement</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportRegistryToPDF(r)}
                            className="px-2 py-1 bg-[#701a28] hover:bg-[#5a1520] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                            title="Download PDF"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportRegistryToWord(r)}
                            className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                            title="Download Word (.docx)"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>Word</span>
                          </button>
                          {canPerform("saveRegistry") && (
                          <button
                            type="button"
                            onClick={() => openEditModal(r)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                            title="Edit Registry"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* TOTAL SUMMARY ROW */}
            <tfoot>
              <tr className="bg-slate-50/90 border-t border-slate-200 font-bold text-xs">
                <td colSpan="4" className="px-4 py-3.5 text-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      Records: {summary.totalRecords ?? totalCount} • Sites: {summary.totalSites ?? 0} • Sector/Blocks: {summary.totalSectorBlocks ?? 0} • Plots: {summary.totalPlots ?? totalCount}
                    </span>
                    <span className="uppercase">TOTAL SUMMARY:</span>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-slate-900">{fmtNum(summary.totalArea)}</td>
                <td className="px-4 py-3.5 text-slate-900">{fmtNum(summary.totalRate)}</td>
                <td className="px-4 py-3.5 text-emerald-600">{fmtMoney(summary.totalAmount)}</td>
                <td className="px-4 py-3.5 text-sky-500">{fmtMoney(summary.totalPlc)}</td>
                <td colSpan="2" className="px-4 py-3.5"></td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{" "}
            {totalCount === 0
              ? "0 to 0 of 0 entries"
              : `${(currentPage - 1) * pageSize + 1} to ${Math.min(
                  currentPage * pageSize,
                  totalCount
                )} of ${totalCount} entries`}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 transition font-medium"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 transition font-medium"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL: Professional A4 Property Agreement Preview ─────────────────── */}
      {previewRegistry && (
        <RegistryDocumentPreview
          registry={previewRegistry}
          onClose={() => setPreviewRegistry(null)}
        />
      )}

      {/* ── MODAL: Edit Registry Record ──────────────────────────────────────── */}
      {editRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden my-8">
            <div className="bg-[#701a28] px-6 py-4 flex items-center justify-between text-white">
              <h3 className="font-bold text-base">
                Edit Registry Record — {editRecord.registryNo}
              </h3>
              <button
                type="button"
                onClick={() => setEditRecord(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editRecord.customerName || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, customerName: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={editRecord.status || "Registered"}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, status: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Verified">Verified</option>
                    <option value="Registered">Registered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Registry Date
                  </label>
                  <input
                    type="date"
                    value={editRecord.registryDate || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, registryDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Document Ref / Deed No
                  </label>
                  <input
                    type="text"
                    value={editRecord.documentRefNo || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, documentRefNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Sub-Registrar Office
                  </label>
                  <input
                    type="text"
                    value={editRecord.registrationOffice || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, registrationOffice: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mobile No</label>
                  <input
                    type="text"
                    value={editRecord.mobileNo || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, mobileNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Plot Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={editRecord.totalPlotAmount || 0}
                    onChange={(e) =>
                      setEditRecord((p) => ({
                        ...p,
                        totalPlotAmount: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Paid Amount (₹)
                  </label>
                  <input
                    type="number"
                    value={editRecord.totalPaidAmount || 0}
                    onChange={(e) =>
                      setEditRecord((p) => ({
                        ...p,
                        totalPaidAmount: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-emerald-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    type="text"
                    value={editRecord.remarks || ""}
                    onChange={(e) =>
                      setEditRecord((p) => ({ ...p, remarks: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditRecord(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-[#701a28] hover:bg-[#5a1520] text-white rounded-lg font-semibold flex items-center gap-1.5"
                >
                  {savingEdit ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
