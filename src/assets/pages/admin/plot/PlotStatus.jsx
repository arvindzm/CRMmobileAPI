import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Filter,
  LayoutGrid,
  Loader2,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Edit3,
  X,
  Save,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";

function fmtNum(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "0";
  return Number(val).toLocaleString("en-IN");
}

function fmtMoney(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "₹ 0";
  return "₹ " + Number(val).toLocaleString("en-IN");
}

const STATUS_BADGE = {
  Available: "bg-emerald-100 text-emerald-800 border-emerald-200",
  Booked: "bg-blue-100 text-blue-800 border-blue-200",
  "On Hold": "bg-amber-100 text-amber-800 border-amber-200",
  Registered: "bg-purple-100 text-purple-800 border-purple-200",
  Cancelled: "bg-red-100 text-red-800 border-red-200",
};

export default function PlotStatus() {
  // ── Search & Filter Inventory (Card 1) ────────────────────────────────────
  const [site, setSite] = useState("");
  const [sector, setSector] = useState("");
  const [block, setBlock] = useState("");
  const [plotNumber, setPlotNumber] = useState("");
  const [plc, setPlc] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
    plc: "",
  });

  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);
  const [plcOptions, setPlcOptions] = useState([]);

  // ── Inventory List State (Card 2) ─────────────────────────────────────────
  const [plots, setPlots] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    available: 0,
    booked: 0,
    onHold: 0,
    registered: 0,
    cancelled: 0,
  });
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // ── Status Update Modal ───────────────────────────────────────────────────
  const [statusModalPlot, setStatusModalPlot] = useState(null);
  const [statusForm, setStatusForm] = useState({
    status: "Available",
    customerName: "",
    associateCode: "",
    bookingNo: "",
    remarks: "",
  });
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Fetch Filter Metadata & PLCs ──────────────────────────────────────────
  const fetchMeta = useCallback(async (selectedSite = "", selectedSector = "") => {
    try {
      const res = await api.get("/plots/filters-meta", {
        params: { site: selectedSite, sector: selectedSector },
      });
      if (res.data?.filtersMeta) {
        const m = res.data.filtersMeta;
        setSiteOptions(m.sites || []);
        setSectorOptions(m.sectors || []);
        setBlockOptions(m.blocks || []);
      }
    } catch {
      // silent
    }
  }, []);

  const fetchPlcs = useCallback(async () => {
    try {
      const res = await api.get("/plc");
      const list = res.data?.plcs || res.data?.data || [];
      setPlcOptions(
        Array.isArray(list)
          ? list.map((p) => p.name || p.plcName).filter(Boolean)
          : []
      );
    } catch {
      // silent
    }
  }, []);

  // ── Fetch Live Plot Inventory ─────────────────────────────────────────────
  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (appliedFilters.site) params.site = appliedFilters.site;
      if (appliedFilters.sector) params.sector = appliedFilters.sector;
      if (appliedFilters.block) params.block = appliedFilters.block;
      if (appliedFilters.plotNumber) params.plotNumber = appliedFilters.plotNumber;
      if (appliedFilters.plc) params.plc = appliedFilters.plc;
      if (statusFilter && statusFilter !== "all") params.status = statusFilter;

      const res = await api.get("/plots/inventory", { params });
      if (res.data?.success) {
        setPlots(res.data.plots || []);
        if (res.data.summary) setSummary(res.data.summary);
      } else {
        setPlots([]);
      }
    } catch (err) {
      console.error("Failed to fetch plot inventory:", err);
      showToast("error", err.response?.data?.message || "Failed to load plot inventory.");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, statusFilter, showToast]);

  useEffect(() => {
    fetchMeta();
    fetchPlcs();
  }, [fetchMeta, fetchPlcs]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSiteChange = (e) => {
    const val = e.target.value;
    setSite(val);
    setSector("");
    setBlock("");
    fetchMeta(val, "");
  };

  const handleSectorChange = (e) => {
    const val = e.target.value;
    setSector(val);
    setBlock("");
    fetchMeta(site, val);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setAppliedFilters({
      site: site.trim(),
      sector: sector.trim(),
      block: block.trim(),
      plotNumber: plotNumber.trim(),
      plc: plc.trim(),
    });
  };

  const handleResetFilters = () => {
    setSite("");
    setSector("");
    setBlock("");
    setPlotNumber("");
    setPlc("");
    setStatusFilter("all");
    setTableSearch("");
    setCurrentPage(1);
    setAppliedFilters({ site: "", sector: "", block: "", plotNumber: "", plc: "" });
    fetchMeta("", "");
  };

  // ── Search & Pagination ───────────────────────────────────────────────────
  const filteredRows = useMemo(() => {
    if (!tableSearch.trim()) return plots;
    const q = tableSearch.toLowerCase().trim();
    return plots.filter((p) => {
      const plcNames = (p.applicablePlcs || []).map((x) => x.name).join(" ").toLowerCase();
      return (
        (p.siteName && p.siteName.toLowerCase().includes(q)) ||
        (p.sectorName && p.sectorName.toLowerCase().includes(q)) ||
        (p.blockName && p.blockName.toLowerCase().includes(q)) ||
        (p.plotNumber && p.plotNumber.toLowerCase().includes(q)) ||
        (p.status && p.status.toLowerCase().includes(q)) ||
        (p.customerName && p.customerName.toLowerCase().includes(q)) ||
        plcNames.includes(q)
      );
    });
  }, [plots, tableSearch]);

  const totalCount = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  // ── Status Update Modal ───────────────────────────────────────────────────
  const openStatusModal = (p) => {
    setStatusModalPlot(p);
    setStatusForm({
      status: p.status || "Available",
      customerName: p.customerName || "",
      associateCode: p.associateCode || "",
      bookingNo: p.bookingNo || "",
      remarks: p.remarks || "",
    });
  };

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    if (!statusModalPlot) return;
    setUpdatingStatus(true);
    try {
      const res = await api.patch(`/plots/${statusModalPlot.id}/status`, statusForm);
      if (res.data?.success) {
        showToast("success", res.data.message || "Plot status updated in MongoDB.");
        setStatusModalPlot(null);
        fetchInventory();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Status update failed.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  // ── Export Toolbar (Copy, CSV, Excel, Print) ──────────────────────────────
  const getBookingPercent = (p) => {
    const total = Number(p.totalAmount) || 0;
    const book = Number(p.bookingAmount) || 0;
    if (total <= 0) return "0%";
    return `${Math.round((book / total) * 100 * 100) / 100}%`;
  };

  const getPlcText = (p) => {
    if (Array.isArray(p.applicablePlcs) && p.applicablePlcs.length > 0) {
      return p.applicablePlcs.map((x) => `${x.name} (${x.chargePercent}%)`).join(", ");
    }
    return p.totalPlcAmount > 0 ? fmtMoney(p.totalPlcAmount) : "—";
  };

  const handleCopy = () => {
    if (!filteredRows.length) {
      showToast("error", "No data to copy");
      return;
    }
    const headers = [
      "S NO.",
      "SITE NAME",
      "SECTOR/BLOCK",
      "PLOT NO.",
      "AREA",
      "RATE",
      "TOTAL AMT",
      "PLC",
      "BOOKING %",
      "ALLOT %",
      "STATUS",
    ];
    const rows = filteredRows.map((p, i) => [
      i + 1,
      p.siteName,
      `${p.sectorName || "—"} / ${p.blockName || "—"}`,
      p.plotNumber,
      `${p.areaSqFt} ${p.unit || "Sq/Ft"}`,
      p.plotRate || 0,
      p.totalAmount || 0,
      getPlcText(p),
      getBookingPercent(p),
      `${p.allotmentPercent || 0}%`,
      p.status,
    ]);
    navigator.clipboard.writeText([headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n"));
    showToast("success", "Plot inventory copied to clipboard!");
  };

  const handleExportCSV = () => {
    if (!filteredRows.length) {
      showToast("error", "No data to export");
      return;
    }
    const headers = [
      "S NO.",
      "SITE NAME",
      "SECTOR/BLOCK",
      "PLOT NO.",
      "AREA",
      "RATE",
      "TOTAL AMT",
      "PLC",
      "BOOKING %",
      "ALLOT %",
      "STATUS",
    ];
    const rows = filteredRows.map((p, i) => [
      i + 1,
      `"${(p.siteName || "").replace(/"/g, '""')}"`,
      `"${p.sectorName || "—"} / ${p.blockName || "—"}"`,
      `"${p.plotNumber}"`,
      p.areaSqFt || 0,
      p.plotRate || 0,
      p.totalAmount || 0,
      `"${getPlcText(p).replace(/"/g, '""')}"`,
      `"${getBookingPercent(p)}"`,
      `"${p.allotmentPercent || 0}%"`,
      `"${p.status}"`,
    ]);
    const csv =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `plot_inventory_status_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "CSV downloaded!");
  };

  const handleExportExcel = () => {
    if (!filteredRows.length) {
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
              <th>S NO.</th><th>SITE NAME</th><th>SECTOR/BLOCK</th><th>PLOT NO.</th>
              <th>AREA</th><th>RATE</th><th>TOTAL AMT</th><th>PLC</th>
              <th>BOOKING %</th><th>ALLOT %</th><th>STATUS</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRows
              .map(
                (p, i) => `
              <tr>
                <td>${i + 1}</td><td>${p.siteName}</td>
                <td>${p.sectorName || "—"} / ${p.blockName || "—"}</td>
                <td>${p.plotNumber}</td><td>${p.areaSqFt}</td>
                <td>${p.plotRate || 0}</td><td>${p.totalAmount || 0}</td>
                <td>${getPlcText(p)}</td><td>${getBookingPercent(p)}</td>
                <td>${p.allotmentPercent || 0}%</td><td>${p.status}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </body>
      </html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plot_inventory_status_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("success", "Excel file downloaded!");
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-8 font-sans">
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
          Plot Inventory Directory
        </h1>
      </div>

      {/* ── CARD 1: Search & Filter Inventory (#701a28 Maroon Banner) ────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#701a28] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-white font-semibold text-base sm:text-lg">
            <Filter className="w-5 h-5 text-white/90" />
            <span>Search &amp; Filter Inventory</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white transition px-2.5 py-1 rounded bg-white/10 hover:bg-white/20"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Site */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Site</label>
              <select
                value={site}
                onChange={handleSiteChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Site</option>
                {siteOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Sector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Sector</label>
              <select
                value={sector}
                onChange={handleSectorChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Sector</option>
                {sectorOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* Block */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Block</label>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Block</option>
                {blockOptions.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            {/* Plot No */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Plot No</label>
              <input
                type="text"
                placeholder="Search Plot No"
                value={plotNumber}
                onChange={(e) => setPlotNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white placeholder-slate-400"
              />
            </div>

            {/* PLC */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">PLC</label>
              <select
                value={plc}
                onChange={(e) => setPlc(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select PLC</option>
                {plcOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Plots Button */}
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="bg-[#701a28] hover:bg-[#5a1520] text-white font-medium text-xs sm:text-sm px-7 py-2.5 rounded-lg flex items-center gap-2 transition shadow-md active:scale-95 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Search Plots</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* ── CARD 2: Plot Inventory List (#c59a3f Gold Banner) ────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#c59a3f] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2.5 font-bold text-base sm:text-lg">
            <LayoutGrid className="w-5 h-5 text-white/95" />
            <span>Plot Inventory List</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden xl:inline-flex items-center gap-2 text-[11px] bg-black/15 px-3 py-1 rounded-lg">
              <span>Total: {summary.total}</span>
              <span>•</span>
              <span>Avail: {summary.available}</span>
              <span>•</span>
              <span>Booked: {summary.booked}</span>
              <span>•</span>
              <span>Hold: {summary.onHold}</span>
              <span>•</span>
              <span>Reg: {summary.registered}</span>
            </span>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs font-semibold bg-black/15 text-white border border-white/25 rounded-lg px-2.5 py-1.5 focus:outline-none [&>option]:text-slate-800"
            >
              <option value="all">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Booked">Booked</option>
              <option value="On Hold">On Hold</option>
              <option value="Registered">Registered</option>
              <option value="Cancelled">Cancelled</option>
            </select>

            <button
              type="button"
              onClick={fetchInventory}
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
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Print
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Search:</label>
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs px-3 py-1.5 rounded border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] w-48 sm:w-60"
            />
          </div>
        </div>

        {/* Horizontally Scrollable Table (Exact 11 Columns) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[1150px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">SITE NAME</th>
                <th className="px-4 py-3.5 whitespace-nowrap">SECTOR/BLOCK</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLOT NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">AREA</th>
                <th className="px-4 py-3.5 whitespace-nowrap">RATE</th>
                <th className="px-4 py-3.5 whitespace-nowrap">TOTAL AMT</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLC</th>
                <th className="px-4 py-3.5 whitespace-nowrap">BOOKING %</th>
                <th className="px-4 py-3.5 whitespace-nowrap">ALLOT %</th>
                <th className="px-4 py-3.5 whitespace-nowrap">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="11" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#c59a3f]" />
                    <span>Loading plot inventory from MongoDB...</span>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan="11" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No data available in table
                  </td>
                </tr>
              ) : (
                paginatedRows.map((p, idx) => {
                  const sNo = (currentPage - 1) * pageSize + idx + 1;
                  const badgeStyle =
                    STATUS_BADGE[p.status] || "bg-slate-100 text-slate-700 border-slate-200";

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{sNo}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900">{p.siteName}</td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {p.sectorName || "—"} / {p.blockName || "—"}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-[#701a28]">{p.plotNumber}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {fmtNum(p.areaSqFt)}{" "}
                        <span className="text-[10px] text-slate-400">{p.unit || "Sq/Ft"}</span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">{fmtMoney(p.plotRate)}</td>
                      <td className="px-4 py-3.5 font-bold text-slate-900 whitespace-nowrap">
                        {fmtMoney(p.totalAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 max-w-[160px] truncate" title={getPlcText(p)}>
                        {getPlcText(p)}
                      </td>
                      <td className="px-4 py-3.5 font-medium">{getBookingPercent(p)}</td>
                      <td className="px-4 py-3.5 font-medium">{p.allotmentPercent || 0}%</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeStyle}`}
                          >
                            {p.status}
                          </span>
                          {canPerform("changePlotStatus") && (
                          <button
                            type="button"
                            onClick={() => openStatusModal(p)}
                            title="Update Plot Status"
                            className="p-1 text-slate-500 hover:text-[#701a28] hover:bg-slate-100 rounded transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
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

      {/* ── MODAL: Update Plot Status ────────────────────────────────────────── */}
      {statusModalPlot && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="bg-[#701a28] px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="font-bold text-sm sm:text-base">
                Update Plot Status — {statusModalPlot.siteName} #{statusModalPlot.plotNumber}
              </h3>
              <button
                type="button"
                onClick={() => setStatusModalPlot(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateStatus} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Plot Status *</label>
                <select
                  value={statusForm.status}
                  onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="Available">Available</option>
                  <option value="Booked">Booked</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Registered">Registered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              {statusForm.status !== "Available" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      value={statusForm.customerName}
                      onChange={(e) =>
                        setStatusForm((p) => ({ ...p, customerName: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Booking No</label>
                    <input
                      type="text"
                      value={statusForm.bookingNo}
                      onChange={(e) =>
                        setStatusForm((p) => ({ ...p, bookingNo: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  placeholder="Reason / notes..."
                  value={statusForm.remarks}
                  onChange={(e) => setStatusForm((p) => ({ ...p, remarks: e.target.value }))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStatusModalPlot(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="px-4 py-2 bg-[#701a28] hover:bg-[#5a1520] text-white rounded-lg font-semibold flex items-center gap-1.5"
                >
                  {updatingStatus ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>Save Status</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
