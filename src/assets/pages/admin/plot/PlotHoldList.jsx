import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Filter,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Unlock,
  Eye,
  X,
  FileText,
  Printer,
  Timer,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";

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

function formatRemainingHoldTime(expiresAtStr) {
  if (!expiresAtStr) return null;
  const expiry = new Date(expiresAtStr);
  const now = new Date();
  const diffMs = expiry.getTime() - now.getTime();

  if (diffMs <= 0) {
    return { isExpired: true, text: "Hold Expired" };
  }

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) return { isExpired: false, text: `${days}d ${hours}h left` };
  if (hours > 0) return { isExpired: false, text: `${hours}h ${minutes}m left` };
  return { isExpired: false, text: `${minutes}m left` };
}

export default function PlotHoldList() {
  // ── Filter State (Card 1: Search & Filter) ────────────────────────────────
  const [site, setSite] = useState("");
  const [sector, setSector] = useState("");
  const [block, setBlock] = useState("");
  const [plotNumber, setPlotNumber] = useState("");

  const [appliedFilters, setAppliedFilters] = useState({
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
  });

  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);

  // ── Table State (Card 2: Active Hold List) ────────────────────────────────
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("Approved"); // Defaults to Active Holds; switchable
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Action & Modals
  const [actionBusyId, setActionBusyId] = useState(null);
  const [viewHold, setViewHold] = useState(null);
  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState({
    netAmount: "",
    totalPaid: "",
    paymentMode: "Cash",
    transactionRef: "",
    remarks: "",
  });

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Fetch Filter Metadata ─────────────────────────────────────────────────
  const fetchLocationMeta = useCallback(async (selectedSite = "", selectedSector = "") => {
    try {
      const res = await api.get("/plots/filters-meta", {
        params: { site: selectedSite, sector: selectedSector },
      });
      if (res.data?.filtersMeta) {
        const meta = res.data.filtersMeta;
        setSiteOptions(meta.sites || []);
        setSectorOptions(meta.sectors || []);
        setBlockOptions(meta.blocks || []);
      }
    } catch (err) {
      console.error("Failed to fetch location meta:", err);
    }
  }, []);

  // ── Fetch Hold Records from Backend ───────────────────────────────────────
  const fetchHoldList = useCallback(async () => {
    setLoading(true);
    try {
      const params = { action: "Hold" };
      if (statusFilter && statusFilter !== "all") {
        params.status = statusFilter;
      }
      if (appliedFilters.site) params.site = appliedFilters.site;
      if (appliedFilters.sector) params.sector = appliedFilters.sector;
      if (appliedFilters.block) params.block = appliedFilters.block;
      if (appliedFilters.plotNumber) params.plotNumber = appliedFilters.plotNumber;

      const res = await api.get("/plot-requests", { params });
      if (res.data?.success) {
        setRecords(Array.isArray(res.data.requests) ? res.data.requests : []);
      } else {
        setRecords([]);
      }
    } catch (err) {
      console.error("Failed to fetch hold list:", err);
      showToast("error", err.response?.data?.message || "Failed to fetch hold list.");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, appliedFilters, showToast]);

  useEffect(() => {
    fetchLocationMeta();
  }, [fetchLocationMeta]);

  useEffect(() => {
    fetchHoldList();
  }, [fetchHoldList]);

  // ── Filter Handlers ───────────────────────────────────────────────────────
  const handleSiteChange = (e) => {
    const val = e.target.value;
    setSite(val);
    setSector("");
    setBlock("");
    fetchLocationMeta(val, "");
  };

  const handleSectorChange = (e) => {
    const val = e.target.value;
    setSector(val);
    setBlock("");
    fetchLocationMeta(site, val);
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setAppliedFilters({
      site: site.trim(),
      sector: sector.trim(),
      block: block.trim(),
      plotNumber: plotNumber.trim(),
    });
  };

  const handleResetFilters = () => {
    setSite("");
    setSector("");
    setBlock("");
    setPlotNumber("");
    setTableSearch("");
    setCurrentPage(1);
    setAppliedFilters({ site: "", sector: "", block: "", plotNumber: "" });
    fetchLocationMeta("", "");
  };

  // ── Search & Pagination (Client-side on fetched rows) ─────────────────────
  const filteredRows = useMemo(() => {
    if (!tableSearch.trim()) return records;
    const q = tableSearch.toLowerCase().trim();
    return records.filter((r) => {
      const plotDetails = `${r.siteName || ""} ${r.sectorName || ""} ${r.blockName || ""} ${
        r.plotNumber || ""
      }`.toLowerCase();
      return (
        plotDetails.includes(q) ||
        (r.customerName && r.customerName.toLowerCase().includes(q)) ||
        (r.customerMobile && r.customerMobile.toLowerCase().includes(q)) ||
        (r.associateName && r.associateName.toLowerCase().includes(q)) ||
        (r.remarks && r.remarks.toLowerCase().includes(q))
      );
    });
  }, [records, tableSearch]);

  const totalCount = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  // ── Hold Actions (Release / Approve / Reject / Convert to Booking) ────────
  const handleReleaseHold = async (rec) => {
    setActionBusyId(rec._id);
    try {
      const res = await api.put(`/plot-requests/${rec._id}/release`, {
        reason: "Released from Plot Hold List",
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold released; plot is now Available.");
        fetchHoldList();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to release hold.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApprovePending = async (rec) => {
    setActionBusyId(rec._id);
    try {
      const res = await api.put(`/plot-requests/${rec._id}/approve`);
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold request approved for 48 hours.");
        fetchHoldList();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to approve hold request.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRejectPending = async (rec) => {
    setActionBusyId(rec._id);
    try {
      const res = await api.put(`/plot-requests/${rec._id}/reject`, {
        rejectionReason: "Declined by Admin in Plot Hold List.",
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold request rejected.");
        fetchHoldList();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to reject request.");
    } finally {
      setActionBusyId(null);
    }
  };

  const openConvertModal = (rec) => {
    setConvertTarget(rec);
    setConvertForm({
      netAmount: String(rec.totalAmount || ""),
      totalPaid: String(rec.holdAmount || rec.bookingAmount || ""),
      paymentMode: "Cash",
      transactionRef: "",
      remarks: rec.remarks || "",
    });
  };

  const handleConvertBooking = async (e) => {
    e.preventDefault();
    if (!convertTarget) return;
    setActionBusyId(convertTarget._id);
    try {
      const res = await api.put(`/plot-requests/${convertTarget._id}/convert-to-booking`, {
        netAmount: Number(convertForm.netAmount || 0),
        totalPaid: Number(convertForm.totalPaid || 0),
        paymentMode: convertForm.paymentMode,
        transactionRef: convertForm.transactionRef,
        remarks: convertForm.remarks,
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold converted to Booking.");
        setConvertTarget(null);
        fetchHoldList();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to convert hold to booking.");
    } finally {
      setActionBusyId(null);
    }
  };

  // ── Export Utilities (Copy, CSV, Excel, Print) ───────────────────────────
  const formatRowDetails = (r) => {
    const sec = r.sectorName ? ` / ${r.sectorName}` : "";
    const blk = r.blockName ? ` / ${r.blockName}` : "";
    return `${r.siteName || ""}${sec}${blk} - Plot: ${r.plotNumber}`;
  };

  const formatDurationStr = (r) => {
    if (r.holdFromDate || r.holdStartAt) {
      return `${fmtDate(r.holdFromDate || r.holdStartAt)} to ${fmtDate(
        r.holdToDate || r.holdExpiresAt
      )}`;
    }
    return fmtDate(r.createdAt);
  };

  const handleCopy = () => {
    if (!filteredRows.length) {
      showToast("error", "No data to copy");
      return;
    }
    const headers = [
      "S NO.",
      "PLOT DETAILS",
      "HOLD AMOUNT",
      "HOLD DURATION",
      "CUSTOMER NAME",
      "MOBILE NUMBER",
    ];
    const rows = filteredRows.map((r, i) => [
      i + 1,
      formatRowDetails(r),
      r.holdAmount || r.bookingAmount || 0,
      formatDurationStr(r),
      r.customerName || "",
      r.customerMobile || "",
    ]);
    const tsv = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(tsv);
    showToast("success", "Hold list copied to clipboard!");
  };

  const handleExportCSV = () => {
    if (!filteredRows.length) {
      showToast("error", "No data to export");
      return;
    }
    const headers = [
      "S NO.",
      "PLOT DETAILS",
      "HOLD AMOUNT",
      "HOLD DURATION",
      "CUSTOMER NAME",
      "MOBILE NUMBER",
    ];
    const csvRows = filteredRows.map((r, i) => [
      i + 1,
      `"${formatRowDetails(r).replace(/"/g, '""')}"`,
      r.holdAmount || r.bookingAmount || 0,
      `"${formatDurationStr(r)}"`,
      `"${(r.customerName || "").replace(/"/g, '""')}"`,
      `"${(r.customerMobile || "").replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...csvRows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `plot_hold_list_${new Date().toISOString().slice(0, 10)}.csv`);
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
    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8"></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background-color: #c59a3f; color: #ffffff;">
              <th>S NO.</th>
              <th>PLOT DETAILS</th>
              <th>HOLD AMOUNT</th>
              <th>HOLD DURATION</th>
              <th>CUSTOMER NAME</th>
              <th>MOBILE NUMBER</th>
            </tr>
          </thead>
          <tbody>
            ${filteredRows
              .map(
                (r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${formatRowDetails(r)}</td>
                <td>${r.holdAmount || r.bookingAmount || 0}</td>
                <td>${formatDurationStr(r)}</td>
                <td>${r.customerName || ""}</td>
                <td>${r.customerMobile || ""}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </body>
      </html>
    `;
    const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plot_hold_list_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("success", "Excel file downloaded!");
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-8 font-sans">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-xl text-white font-medium text-sm transition-all duration-300 ${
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

      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
          Plot Hold Records
        </h1>
      </div>

      {/* ── CARD 1: Search & Filter (Dark Red Banner #701a28) ────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#701a28] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-white font-semibold text-base sm:text-lg">
            <Filter className="w-5 h-5 text-white/90" />
            <span>Search & Filter</span>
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

        <form onSubmit={handleFilterSubmit} className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Select Site */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Select Site
              </label>
              <select
                value={site}
                onChange={handleSiteChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
              >
                <option value="">Select Site</option>
                {siteOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Sector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Select Sector
              </label>
              <select
                value={sector}
                onChange={handleSectorChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
              >
                <option value="">Select Sector</option>
                {sectorOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Block */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Select Block
              </label>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
              >
                <option value="">Select Block</option>
                {blockOptions.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            {/* Plot Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Plot Number
              </label>
              <input
                type="text"
                placeholder="Search by Plot No"
                value={plotNumber}
                onChange={(e) => setPlotNumber(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400"
              />
            </div>
          </div>

          {/* Filter Hold List Button */}
          <div className="mt-6">
            <button
              type="submit"
              disabled={loading}
              className="bg-[#701a28] hover:bg-[#5a1520] text-white font-medium text-xs sm:text-sm px-6 py-2.5 rounded-lg flex items-center gap-2 transition duration-200 shadow-sm active:scale-95 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>Filter Hold List</span>
            </button>
          </div>
        </form>
      </div>

      {/* ── CARD 2: Active Hold List (Gold Banner #c59a3f) ───────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#c59a3f] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-white font-bold text-base sm:text-lg">
            <Clock className="w-5 h-5 text-white/95" />
            <span>Active Hold List</span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs font-semibold bg-black/15 text-white border border-white/25 rounded-lg px-2.5 py-1.5 focus:outline-none [&>option]:text-slate-800"
            >
              <option value="Approved">Active On Hold</option>
              <option value="all">All Hold Records</option>
              <option value="Pending">Pending Approval</option>
              <option value="ConvertedToBooking">Converted to Booking</option>
              <option value="Released">Released</option>
              <option value="Expired">Expired (48h)</option>
            </select>

            <button
              type="button"
              onClick={fetchHoldList}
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

        {/* Action Toolbar: Export Buttons & Search */}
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
              onClick={handlePrint}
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

        {/* Horizontally Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[900px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLOT DETAILS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">HOLD AMOUNT</th>
                <th className="px-4 py-3.5 whitespace-nowrap">HOLD DURATION</th>
                <th className="px-4 py-3.5 whitespace-nowrap">CUSTOMER NAME</th>
                <th className="px-4 py-3.5 whitespace-nowrap">MOBILE NUMBER</th>
                <th className="px-4 py-3.5 text-center whitespace-nowrap">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#c59a3f]" />
                    <span>Loading hold list from MongoDB...</span>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No data available in table
                  </td>
                </tr>
              ) : (
                paginatedRows.map((rec, idx) => {
                  const sNo = (currentPage - 1) * pageSize + idx + 1;
                  const amt = rec.holdAmount || rec.bookingAmount || 0;
                  const timer =
                    rec.status === "Approved" && rec.holdExpiresAt
                      ? formatRemainingHoldTime(rec.holdExpiresAt)
                      : null;
                  const isBusy = actionBusyId === rec._id;

                  return (
                    <tr key={rec._id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{sNo}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#701a28]">
                          {rec.siteName} — Plot #{rec.plotNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rec.sectorName ? `Sector: ${rec.sectorName}` : "No Sector"}
                          {rec.blockName ? ` | Block: ${rec.blockName}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-800 whitespace-nowrap">
                        {fmtMoney(amt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-700 font-medium whitespace-nowrap">
                          {formatDurationStr(rec)}
                        </div>
                        {timer && (
                          <span
                            className={`inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              timer.isExpired
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            <Timer className="w-3 h-3" />
                            {timer.text}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{rec.customerName}</div>
                        <span
                          className={`inline-block mt-0.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            rec.status === "Approved"
                              ? "bg-amber-100 text-amber-800"
                              : rec.status === "Pending"
                              ? "bg-blue-100 text-blue-800"
                              : rec.status === "ConvertedToBooking"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {rec.status === "Approved"
                            ? "On Hold"
                            : rec.status === "ConvertedToBooking"
                            ? "Booked"
                            : rec.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-700 whitespace-nowrap">
                        {rec.customerMobile || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {rec.status === "Pending" && (
                            <>
                              {canPerform("approveHold") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleApprovePending(rec)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Approve
                              </button>
                              )}
                              {canPerform("approveHold") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRejectPending(rec)}
                                className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Reject
                              </button>
                              )}
                            </>
                          )}

                          {rec.status === "Approved" && (
                            <>
                              {canPerform("convertHold") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => openConvertModal(rec)}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Book
                              </button>
                              )}
                              {canPerform("approveHold") && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleReleaseHold(rec)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-700 hover:bg-slate-800 text-white rounded text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                <Unlock className="w-3 h-3" />
                                <span>Release</span>
                              </button>
                              )}
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => setViewHold(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[11px] font-semibold transition"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </button>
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

      {/* ── MODAL: Convert Hold to Booking ────────────────────────────────────── */}
      {convertTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="bg-[#701a28] px-5 py-3.5 flex items-center justify-between text-white">
              <h3 className="font-bold text-sm sm:text-base">
                Convert Hold to Booking — Plot #{convertTarget.plotNumber}
              </h3>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConvertBooking} className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="font-bold text-slate-800">{convertTarget.customerName}</div>
                <div className="text-slate-500">
                  {convertTarget.siteName} • Mobile: {convertTarget.customerMobile}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Net Plot Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={convertForm.netAmount}
                    onChange={(e) =>
                      setConvertForm((p) => ({ ...p, netAmount: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Booking Paid Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={convertForm.totalPaid}
                    onChange={(e) =>
                      setConvertForm((p) => ({ ...p, totalPaid: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={convertForm.paymentMode}
                    onChange={(e) =>
                      setConvertForm((p) => ({ ...p, paymentMode: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Online">Online</option>
                    <option value="NEFT/RTGS">NEFT/RTGS</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Txn Ref</label>
                  <input
                    type="text"
                    placeholder="Optional ref"
                    value={convertForm.transactionRef}
                    onChange={(e) =>
                      setConvertForm((p) => ({ ...p, transactionRef: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={convertForm.remarks}
                  onChange={(e) =>
                    setConvertForm((p) => ({ ...p, remarks: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConvertTarget(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusyId === convertTarget._id}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center gap-1.5"
                >
                  {actionBusyId === convertTarget._id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>Confirm Booking</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: View Hold Details ─────────────────────────────────────────── */}
      {viewHold && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="bg-[#c59a3f] px-5 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <h3 className="font-bold text-sm sm:text-base">Hold Plot Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewHold(null)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-700">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">Site / Project</span>
                  <span className="font-bold text-slate-900">{viewHold.siteName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Plot Number</span>
                  <span className="font-bold text-[#701a28]">#{viewHold.plotNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Sector / Block</span>
                  <span className="font-medium">
                    {viewHold.sectorName || "—"} / {viewHold.blockName || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hold Status</span>
                  <span className="font-bold">{viewHold.status}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Customer Name</span>
                  <span className="font-semibold text-slate-900">{viewHold.customerName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Mobile Number</span>
                  <span className="font-mono">{viewHold.customerMobile}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hold Amount</span>
                  <span className="font-bold text-emerald-700">
                    {fmtMoney(viewHold.holdAmount || viewHold.bookingAmount || 0)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Hold Duration</span>
                  <span>{formatDurationStr(viewHold)}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block">Internal Remark</span>
                  <span>{viewHold.remarks || "—"}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#c59a3f] hover:bg-[#b08732] text-white rounded-lg font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewHold(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
