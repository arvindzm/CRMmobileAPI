import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  Copy,
  Check,
  FileText,
  FileSpreadsheet,
  Printer,
  Plus,
  AlertTriangle,
  Loader2,
  RotateCcw,
  Layers,
  Filter,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

const STATUS_BADGE_STYLES = {
  Available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Booked: "bg-rose-50 text-rose-700 border-rose-200",
  "On Hold": "bg-amber-50 text-amber-700 border-amber-200",
  Registered: "bg-sky-50 text-sky-700 border-sky-200",
  Cancelled: "bg-slate-100 text-slate-700 border-slate-300",
};

export default function PlotList() {
  const navigate = useNavigate();

  const [plots, setPlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);

  // Filters
  const [projectFilter, setProjectFilter] = useState("");
  const [sectorFilter, setSectorFilter] = useState("");
  const [blockFilter, setBlockFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Masters for filters
  const [projects, setProjects] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [blocks, setBlocks] = useState([]);

  // Pagination state (10 entries per page default)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Delete Confirmation Modal State
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  // Fetch Plots and Location Masters live from MongoDB
  const fetchPlotsAndFilters = useCallback(async () => {
    try {
      setLoading(true);
      const [invRes, projRes, secRes, blkRes] = await Promise.allSettled([
        api.get("/plots/inventory?status=all"),
        api.get("/projects"),
        api.get("/sectors"),
        api.get("/blocks"),
      ]);

      if (invRes.status === "fulfilled" && invRes.value?.data?.success) {
        setPlots(Array.isArray(invRes.value.data.plots) ? invRes.value.data.plots : []);
      } else {
        setPlots([]);
      }

      if (projRes.status === "fulfilled" && projRes.value?.data?.success) {
        setProjects(projRes.value.data.projects || []);
      }
      if (secRes.status === "fulfilled" && secRes.value?.data?.success) {
        setSectors(secRes.value.data.sectors || []);
      }
      if (blkRes.status === "fulfilled" && blkRes.value?.data?.success) {
        setBlocks(blkRes.value.data.blocks || []);
      }
    } catch (err) {
      console.error("Failed to load plots:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load plots from database.",
      });
      setPlots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlotsAndFilters();
  }, [fetchPlotsAndFilters]);

  // Filtered Sectors based on selected Project
  const availableSectors = useMemo(() => {
    if (!projectFilter) return sectors;
    return sectors.filter(
      (s) =>
        String(s.siteName || "").trim().toLowerCase() ===
        projectFilter.trim().toLowerCase()
    );
  }, [sectors, projectFilter]);

  // Filtered Blocks based on selected Project & Sector
  const availableBlocks = useMemo(() => {
    return blocks.filter((b) => {
      if (
        projectFilter &&
        String(b.siteName || "").trim().toLowerCase() !==
          projectFilter.trim().toLowerCase()
      ) {
        return false;
      }
      if (
        sectorFilter &&
        String(b.sectorName || "").trim().toLowerCase() !==
          sectorFilter.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [blocks, projectFilter, sectorFilter]);

  // Filter & Search Logic
  const filteredPlots = useMemo(() => {
    return plots.filter((plot) => {
      // Location dropdown filters
      if (
        projectFilter &&
        String(plot.siteName || "").toLowerCase() !== projectFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        sectorFilter &&
        String(plot.sectorName || "").toLowerCase() !== sectorFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        blockFilter &&
        String(plot.blockName || "").toLowerCase() !== blockFilter.toLowerCase()
      ) {
        return false;
      }
      if (
        statusFilter &&
        String(plot.status || "").toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }

      // Search term
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const plotNum = String(plot.plotNumber || "").toLowerCase();
      const site = String(plot.siteName || "").toLowerCase();
      const sector = String(plot.sectorName || "").toLowerCase();
      const block = String(plot.blockName || "").toLowerCase();
      const type = String(plot.plotType || "").toLowerCase();
      const cust = String(plot.customerName || "").toLowerCase();
      const assoc = String(plot.associateCode || "").toLowerCase();

      return (
        plotNum.includes(term) ||
        site.includes(term) ||
        sector.includes(term) ||
        block.includes(term) ||
        type.includes(term) ||
        cust.includes(term) ||
        assoc.includes(term)
      );
    });
  }, [plots, projectFilter, sectorFilter, blockFilter, statusFilter, searchTerm]);

  // Pagination calculation
  const totalEntries = filteredPlots.length;
  const totalPages = Math.ceil(totalEntries / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalEntries);
  const currentEntries = filteredPlots.slice(startIndex, endIndex);

  // Reset to page 1 on filter or search change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, projectFilter, sectorFilter, blockFilter, statusFilter]);

  // Handle Delete Confirmation
  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;

    try {
      setSavingDelete(true);
      const res = await api.delete(`/plots/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: `Plot "${deletingItem.plotNumber}" deleted successfully from database.`,
        });
        setDeletingItem(null);
        fetchPlotsAndFilters();
      } else {
        throw new Error(res.data?.message || "Failed to delete plot.");
      }
    } catch (err) {
      console.error("Delete Plot Error:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || err.message || "Failed to delete plot.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Export: Copy to Clipboard
  const handleCopy = () => {
    if (filteredPlots.length === 0) return;
    const header = [
      "SR NO",
      "PLOT NO",
      "PROJECT",
      "SECTOR",
      "BLOCK",
      "TYPE",
      "AREA",
      "RATE (₹)",
      "BASIC AMT (₹)",
      "PLC AMT (₹)",
      "TOTAL AMT (₹)",
      "ALLOTMENT %",
      "STATUS",
    ].join("\t");

    const rows = filteredPlots.map((p, idx) =>
      [
        idx + 1,
        p.plotNumber,
        p.siteName,
        p.sectorName || "-",
        p.blockName || "-",
        p.plotType || "Regular Plot",
        `${p.areaSqFt} ${p.unit || "Sq/Ft"}`,
        p.plotRate || p.ratePerSqFt,
        p.basicAmount,
        p.totalPlcAmount,
        p.totalAmount,
        `${p.allotmentPercent}%`,
        p.status,
      ].join("\t")
    );

    const text = [header, ...rows].join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Export: CSV
  const handleExportCSV = () => {
    if (filteredPlots.length === 0) return;
    const data = filteredPlots.map((p, idx) => ({
      "SR NO": idx + 1,
      "PLOT NO": p.plotNumber,
      "PROJECT / SITE": p.siteName,
      SECTOR: p.sectorName || "",
      BLOCK: p.blockName || "",
      "PLOT TYPE": p.plotType || "Regular Plot",
      "AREA": `${p.areaSqFt} ${p.unit || "Sq/Ft"}`,
      "PLOT RATE (₹)": p.plotRate || p.ratePerSqFt,
      "BASIC AMOUNT (₹)": p.basicAmount,
      "PLC AMOUNT (₹)": p.totalPlcAmount,
      "TOTAL PLOT AMOUNT (₹)": p.totalAmount,
      "ALLOTMENT (%)": p.allotmentPercent,
      STATUS: p.status,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const csvOutput = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Plot_List_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export: Excel
  const handleExportExcel = () => {
    if (filteredPlots.length === 0) return;
    const data = filteredPlots.map((p, idx) => ({
      "SR NO": idx + 1,
      "PLOT NO": p.plotNumber,
      "PROJECT / SITE": p.siteName,
      SECTOR: p.sectorName || "",
      BLOCK: p.blockName || "",
      "PLOT TYPE": p.plotType || "Regular Plot",
      "AREA": `${p.areaSqFt} ${p.unit || "Sq/Ft"}`,
      "PLOT RATE (₹)": p.plotRate || p.ratePerSqFt,
      "BASIC AMOUNT (₹)": p.basicAmount,
      "PLC AMOUNT (₹)": p.totalPlcAmount,
      "TOTAL PLOT AMOUNT (₹)": p.totalAmount,
      "ALLOTMENT (%)": p.allotmentPercent,
      STATUS: p.status,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Plots");
    XLSX.writeFile(wb, `Plot_List_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Export: Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Wizard Steps Navigation */}
      <MasterStepsNav />

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-semibold shadow-xs animate-in fade-in duration-200 ${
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

      {/* Main Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-5">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 flex items-center justify-center text-[#5A0000]">
              <Layers size={22} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Plot List
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Live database plot inventory with rates, applicable PLCs, and status
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/admin/master/plot")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer"
            >
              <Plus size={16} />
              <span>Create Plots</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Project Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Project
            </label>
            <select
              value={projectFilter}
              onChange={(e) => {
                setProjectFilter(e.target.value);
                setSectorFilter("");
                setBlockFilter("");
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#800020]"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id || p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sector Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Sector
            </label>
            <select
              value={sectorFilter}
              onChange={(e) => {
                setSectorFilter(e.target.value);
                setBlockFilter("");
              }}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#800020]"
            >
              <option value="">All Sectors</option>
              {availableSectors.map((s) => (
                <option key={s._id || s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Block Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Block
            </label>
            <select
              value={blockFilter}
              onChange={(e) => setBlockFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#800020]"
            >
              <option value="">All Blocks</option>
              {availableBlocks.map((b) => (
                <option key={b._id || b.id} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#800020]"
            >
              <option value="">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Booked">Booked</option>
              <option value="On Hold">On Hold</option>
              <option value="Registered">Registered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Action Controls & Search (Matches standard master tables) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              {copied ? (
                <Check size={13} className="text-emerald-600" />
              ) : (
                <Copy size={13} />
              )}
              <span>{copied ? "Copied!" : "Copy"}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <FileText size={13} />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={13} />
              <span>Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <Printer size={13} />
              <span>Print</span>
            </button>
          </div>

          {/* Search Box */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-600">Search:</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Plot no, project, sector..."
                className="w-48 sm:w-64 pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
              />
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Data Table */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm font-semibold">
            <Loader2 size={32} className="animate-spin text-[#5A0000]" />
            <span>Loading plot list from database...</span>
          </div>
        ) : filteredPlots.length === 0 ? (
          <div className="py-16 text-center text-slate-500 text-sm font-semibold border border-dashed border-slate-200 rounded-xl">
            No plots found matching your criteria.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50/90 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
                  <th className="py-3 px-3.5 w-12 text-center">SR NO</th>
                  <th className="py-3 px-3.5">PLOT NO</th>
                  <th className="py-3 px-3.5">PROJECT</th>
                  <th className="py-3 px-3.5">SECTOR / BLOCK</th>
                  <th className="py-3 px-3.5">PLOT TYPE</th>
                  <th className="py-3 px-3.5">AREA</th>
                  <th className="py-3 px-3.5">RATE (₹)</th>
                  <th className="py-3 px-3.5">BASIC AMT (₹)</th>
                  <th className="py-3 px-3.5">PLC AMT (₹)</th>
                  <th className="py-3 px-3.5 font-extrabold text-slate-900">
                    PLOT AMT (₹)
                  </th>
                  <th className="py-3 px-3.5">ALLOTMENT</th>
                  <th className="py-3 px-3.5 text-center">STATUS</th>
                  <th className="py-3 px-3.5 text-center w-28">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-semibold text-slate-800">
                {currentEntries.map((plot, index) => {
                  const srNo = startIndex + index + 1;
                  const statusStyle =
                    STATUS_BADGE_STYLES[plot.status] ||
                    "bg-slate-100 text-slate-700 border-slate-200";

                  return (
                    <tr
                      key={plot.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-3.5 text-center font-bold text-slate-600">
                        {srNo}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="font-black text-[#5A0000] text-sm">
                          {plot.plotNumber}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900">
                        {plot.siteName}
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-600">
                        <span>{plot.sectorName || "-"}</span> /{" "}
                        <span className="font-bold text-slate-800">
                          {plot.blockName || "-"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {plot.plotType || "Regular Plot"}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900">
                        {plot.areaSqFt} <span className="text-[10px] text-slate-500 font-normal">{plot.unit || "Sq/Ft"}</span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">
                        ₹{Number(plot.plotRate || plot.ratePerSqFt || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-3.5 text-slate-700">
                        ₹{Number(plot.basicAmount || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-3 px-3.5 text-amber-700 font-bold">
                        {Number(plot.totalPlcAmount || 0) > 0 ? (
                          `+₹${Number(plot.totalPlcAmount).toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}`
                        ) : (
                          <span className="text-slate-400 font-normal">₹0.00</span>
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-black text-emerald-800 text-sm">
                        ₹{Number(plot.totalAmount || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-700">
                        <span className="font-bold">{plot.allotmentPercent || 0}%</span>
                        {plot.allotmentAmount ? (
                          <span className="block text-[10px] text-slate-400">
                            (₹{Number(plot.allotmentAmount).toLocaleString("en-IN")})
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-[11px] border ${statusStyle}`}
                        >
                          {plot.status}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/master/plot?edit=${plot.id}`)
                            }
                            title="Edit Plot"
                            className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem(plot)}
                            title="Delete Plot"
                            className="p-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Bottom Pagination & Previous Nav */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate("/admin/master/plot")}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Previous (Plot Master)</span>
            </button>

            <span className="text-xs text-slate-500 font-medium">
              Showing {totalEntries > 0 ? startIndex + 1 : 0} to {endIndex} of{" "}
              {totalEntries} entries
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    currentPage === page
                      ? "bg-[#5A0000] text-white"
                      : "border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {page}
                </button>
              ))}

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-slate-900">
                Delete Plot?
              </h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to delete plot{" "}
                <strong className="text-slate-900">
                  {deletingItem.plotNumber}
                </strong>{" "}
                in project {deletingItem.siteName}? This action removes it permanently from MongoDB.
              </p>
            </div>

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDelete}
                onClick={handleDeleteConfirm}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                {savingDelete ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Plot</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
