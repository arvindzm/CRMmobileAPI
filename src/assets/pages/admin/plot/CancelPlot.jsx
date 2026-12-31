import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Filter,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Printer,
  X,
  CreditCard,
  Building2,
  User,
  Calendar,
  DollarSign,
  Landmark,
  Eye,
  RotateCcw,
  Ban,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileSpreadsheet,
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

export default function CancelPlot() {
  // ── Filters State ─────────────────────────────────────────────────────────
  const [filters, setFilters] = useState({
    customerId: "",
    associateId: "",
    fromDate: "",
    toDate: "",
    bookingNo: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
  });

  // Dynamic dropdown options fetched from backend
  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);

  // Active bookings search results
  const [searchResults, setSearchResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);

  // Cancelled bookings state (for table card)
  const [cancelledList, setCancelledList] = useState([]);
  const [cancelledLoading, setCancelledLoading] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalBookingAmt, setTotalBookingAmt] = useState(0);
  const [totalRefundAmt, setTotalRefundAmt] = useState(0);
  const [totalCancelledCount, setTotalCancelledCount] = useState(0);

  // Modal states
  const [selectedBookingForCancel, setSelectedBookingForCancel] = useState(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [submittingCancel, setSubmittingCancel] = useState(false);

  // Cancellation form inputs inside modal
  const [cancelForm, setCancelForm] = useState({
    cancelDate: new Date().toISOString().slice(0, 10),
    deductionAmount: 0,
    refundAmount: 0,
    refundMode: "Cash",
    refundBankName: "",
    refundTransactionRef: "",
    refundChequeNo: "",
    refundChequeDate: "",
    remark: "",
  });

  // View Voucher modal state
  const [viewVoucher, setViewVoucher] = useState(null);

  // Notifications
  const [toast, setToast] = useState(null);
  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  };

  // ── Fetch Dropdown Meta & Initial Cancelled Records ───────────────────────
  const fetchFilterMeta = useCallback(async (site = "", sector = "") => {
    try {
      const res = await api.get("/plot-cancellations/search-bookings", {
        params: { site, sector, limit: 1 },
      });
      if (res.data?.filters) {
        if (res.data.filters.sites) setSiteOptions(res.data.filters.sites);
        if (res.data.filters.sectors) setSectorOptions(res.data.filters.sectors);
        if (res.data.filters.blocks) setBlockOptions(res.data.filters.blocks);
      }
    } catch {
      // Fallback silently if none yet
    }
  }, []);

  const fetchCancelledBookings = useCallback(async () => {
    setCancelledLoading(true);
    try {
      const res = await api.get("/plot-cancellations", {
        params: {
          search: tableSearch,
          page: currentPage,
          limit: pageSize,
        },
      });
      if (res.data?.success) {
        setCancelledList(res.data.data || []);
        setTotalBookingAmt(res.data.totalBookingAmt || 0);
        setTotalRefundAmt(res.data.totalRefundAmt || 0);
        setTotalCancelledCount(res.data.count || 0);
      }
    } catch (err) {
      console.error("Error fetching cancelled bookings:", err);
      showToast("error", err.response?.data?.message || "Failed to load cancelled bookings");
    } finally {
      setCancelledLoading(false);
    }
  }, [tableSearch, currentPage, pageSize]);

  useEffect(() => {
    fetchFilterMeta();
    fetchCancelledBookings();
  }, [fetchFilterMeta, fetchCancelledBookings]);

  // When Site changes in filter, update Sector and Block
  const handleSiteChange = (e) => {
    const siteVal = e.target.value;
    setFilters((prev) => ({ ...prev, site: siteVal, sector: "", block: "" }));
    fetchFilterMeta(siteVal, "");
  };

  const handleSectorChange = (e) => {
    const secVal = e.target.value;
    setFilters((prev) => ({ ...prev, sector: secVal, block: "" }));
    fetchFilterMeta(filters.site, secVal);
  };

  const handleFilterChange = (field, val) => {
    setFilters((prev) => ({ ...prev, [field]: val }));
  };

  const handleResetFilters = () => {
    setFilters({
      customerId: "",
      associateId: "",
      fromDate: "",
      toDate: "",
      bookingNo: "",
      site: "",
      sector: "",
      block: "",
      plotNumber: "",
    });
    setSearchResults([]);
    setHasSearched(false);
  };

  // ── Search Active Bookings for Cancellation ──────────────────────────────
  const handleSearchRecords = async (e) => {
    if (e) e.preventDefault();
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await api.get("/plot-cancellations/search-bookings", {
        params: {
          customerId: filters.customerId.trim(),
          associateId: filters.associateId.trim(),
          fromDate: filters.fromDate,
          toDate: filters.toDate,
          bookingNo: filters.bookingNo.trim(),
          site: filters.site,
          sector: filters.sector,
          block: filters.block,
          plotNumber: filters.plotNumber.trim(),
        },
      });
      if (res.data?.success) {
        setSearchResults(res.data.bookings || []);
      } else {
        setSearchResults([]);
      }
    } catch (err) {
      console.error("Search error:", err);
      showToast("error", err.response?.data?.message || "Search failed");
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  // ── Open Cancellation Modal ──────────────────────────────────────────────
  const handleOpenCancelModal = (booking) => {
    setSelectedBookingForCancel(booking);
    const paid = Number(booking.totalPaidAmount) || 0;
    setCancelForm({
      cancelDate: new Date().toISOString().slice(0, 10),
      deductionAmount: 0,
      refundAmount: paid,
      refundMode: "Cash",
      refundBankName: "",
      refundTransactionRef: "",
      refundChequeNo: "",
      refundChequeDate: "",
      remark: "",
    });
    setShowCancelModal(true);
  };

  // Handle deduction changes in cancellation form
  const handleDeductionChange = (val) => {
    const deduction = Math.max(0, Number(val) || 0);
    const totalPaid = Number(selectedBookingForCancel?.totalPaidAmount) || 0;
    const computedRefund = Math.max(0, totalPaid - deduction);
    setCancelForm((prev) => ({
      ...prev,
      deductionAmount: val,
      refundAmount: computedRefund,
    }));
  };

  // ── Submit Cancellation ──────────────────────────────────────────────────
  const handleConfirmCancellation = async (e) => {
    e.preventDefault();
    if (!selectedBookingForCancel) return;

    if (!cancelForm.remark || !cancelForm.remark.trim()) {
      showToast("error", "Please enter a remark or reason for plot cancellation.");
      return;
    }

    const deduction = Number(cancelForm.deductionAmount) || 0;
    const refund = Number(cancelForm.refundAmount) || 0;
    const totalPaid = Number(selectedBookingForCancel.totalPaidAmount) || 0;

    if (refund + deduction > totalPaid) {
      showToast(
        "error",
        `Refund (₹${refund}) + Deduction (₹${deduction}) exceeds Total Paid (₹${totalPaid}).`
      );
      return;
    }

    setSubmittingCancel(true);
    try {
      const payload = {
        bookingId: selectedBookingForCancel.id,
        cancelDate: cancelForm.cancelDate,
        deductionAmount: deduction,
        refundAmount: refund,
        refundMode: cancelForm.refundMode,
        refundBankName: cancelForm.refundBankName,
        refundTransactionRef: cancelForm.refundTransactionRef,
        refundChequeNo: cancelForm.refundChequeNo,
        refundChequeDate: cancelForm.refundChequeDate || null,
        remark: cancelForm.remark.trim(),
        cancellationReason: cancelForm.remark.trim(),
      };

      const res = await api.post("/plot-cancellations", payload);
      if (res.data?.success) {
        showToast("success", res.data.message || "Plot booking successfully cancelled.");
        setShowCancelModal(false);
        setSelectedBookingForCancel(null);

        // Refresh search results & cancelled table list
        handleSearchRecords();
        fetchCancelledBookings();

        // Optionally show receipt voucher
        if (res.data.cancellation) {
          const c = res.data.cancellation;
          setViewVoucher({
            cancellationNo: c.cancellationNo,
            bookingNo: c.bookingNo,
            customerName: c.customerName,
            customerCode: c.customerCode,
            associateName: c.associateName,
            associateCode: c.associateCode,
            plotDetails: `${c.siteName || ""} / ${c.sectorName || ""} / ${c.blockName || ""} - Plot: ${c.plotNumber}`,
            bookingDate: c.bookingDate,
            cancelDate: c.cancelDate,
            netBookingAmount: c.netBookingAmount,
            totalPaidAmount: c.totalPaidAmount,
            deductionAmount: c.deductionAmount,
            refundAmount: c.refundAmount,
            refundMode: c.refundMode,
            refundBankName: c.refundBankName,
            refundTransactionRef: c.refundTransactionRef,
            remark: c.remark,
          });
        }
      }
    } catch (err) {
      console.error("Cancellation error:", err);
      showToast("error", err.response?.data?.message || "Failed to process cancellation");
    } finally {
      setSubmittingCancel(false);
    }
  };

  // ── Table Filtering & Pagination ─────────────────────────────────────────
  const filteredCancelledRows = useMemo(() => {
    if (!tableSearch.trim()) return cancelledList;
    const q = tableSearch.toLowerCase().trim();
    return cancelledList.filter(
      (r) =>
        (r.bookingNo && r.bookingNo.toLowerCase().includes(q)) ||
        (r.customerName && r.customerName.toLowerCase().includes(q)) ||
        (r.associateName && r.associateName.toLowerCase().includes(q)) ||
        (r.plotDetails && r.plotDetails.toLowerCase().includes(q)) ||
        (r.cancellationNo && r.cancellationNo.toLowerCase().includes(q)) ||
        (r.remark && r.remark.toLowerCase().includes(q))
    );
  }, [cancelledList, tableSearch]);

  const totalPages = Math.ceil(totalCancelledCount / pageSize) || 1;

  // ── Export Utilities (Copy, CSV, Excel, Print) ───────────────────────────
  const handleCopy = () => {
    if (!filteredCancelledRows.length) {
      showToast("error", "No data to copy");
      return;
    }
    const headers = [
      "S NO.",
      "BOOKING NO",
      "CUSTOMER NAME",
      "ASSOCIATE NAME",
      "PLOT DETAILS",
      "BOOKING DATE",
      "CANCEL DATE",
      "REFUND AMOUNT",
      "REMARK",
    ];
    const rows = filteredCancelledRows.map((r, i) => [
      i + 1,
      r.bookingNo,
      r.customerName,
      r.associateName,
      r.plotDetails,
      fmtDate(r.bookingDate),
      fmtDate(r.cancelDate),
      r.refundAmount,
      r.remark || "—",
    ]);
    const tsv = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(tsv);
    showToast("success", "Table data copied to clipboard (TSV format)!");
  };

  const handleExportCSV = () => {
    if (!filteredCancelledRows.length) {
      showToast("error", "No data to export");
      return;
    }
    const headers = [
      "S NO.",
      "BOOKING NO",
      "CUSTOMER NAME",
      "ASSOCIATE NAME",
      "PLOT DETAILS",
      "BOOKING DATE",
      "CANCEL DATE",
      "REFUND AMOUNT",
      "REMARK",
    ];
    const csvRows = filteredCancelledRows.map((r, i) => [
      i + 1,
      `"${(r.bookingNo || "").replace(/"/g, '""')}"`,
      `"${(r.customerName || "").replace(/"/g, '""')}"`,
      `"${(r.associateName || "").replace(/"/g, '""')}"`,
      `"${(r.plotDetails || "").replace(/"/g, '""')}"`,
      `"${fmtDate(r.bookingDate)}"`,
      `"${fmtDate(r.cancelDate)}"`,
      r.refundAmount,
      `"${(r.remark || "").replace(/"/g, '""')}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...csvRows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `cancelled_bookings_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "CSV file downloaded successfully!");
  };

  const handleExportExcel = () => {
    if (!filteredCancelledRows.length) {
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
              <th>BOOKING NO</th>
              <th>CUSTOMER NAME</th>
              <th>ASSOCIATE NAME</th>
              <th>PLOT DETAILS</th>
              <th>BOOKING DATE</th>
              <th>CANCEL DATE</th>
              <th>REFUND AMOUNT</th>
              <th>REMARK</th>
            </tr>
          </thead>
          <tbody>
            ${filteredCancelledRows
              .map(
                (r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td>${r.bookingNo || ""}</td>
                <td>${r.customerName || ""}</td>
                <td>${r.associateName || ""}</td>
                <td>${r.plotDetails || ""}</td>
                <td>${fmtDate(r.bookingDate)}</td>
                <td>${fmtDate(r.cancelDate)}</td>
                <td>${r.refundAmount || 0}</td>
                <td>${r.remark || "—"}</td>
              </tr>`
              )
              .join("")}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="7" align="right"><b>Total Booking Amt:</b></td>
              <td colspan="2"><b>${fmtMoney(totalBookingAmt)}</b></td>
            </tr>
            <tr>
              <td colspan="7" align="right"><b>Total Refund Amt:</b></td>
              <td colspan="2"><b>${fmtMoney(totalRefundAmt)}</b></td>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>
    `;
    const blob = new Blob([tableHtml], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cancelled_bookings_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("success", "Excel file downloaded successfully!");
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
            Cancel Plot Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Search active plot bookings, process cancellation with refunds, and view cancellation audit registry.
          </p>
        </div>
      </div>

      {/* ── CARD 1: Search & Filter (Dark Red Banner #701a28) ────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        {/* Maroon Header */}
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

        {/* Filter Form Body */}
        <form onSubmit={handleSearchRecords} className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5">
            {/* Customer ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Customer ID
              </label>
              <input
                type="text"
                placeholder="Search ID"
                value={filters.customerId}
                onChange={(e) => handleFilterChange("customerId", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400"
              />
            </div>

            {/* Associate ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Associate ID
              </label>
              <input
                type="text"
                placeholder="Search ID"
                value={filters.associateId}
                onChange={(e) => handleFilterChange("associateId", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400"
              />
            </div>

            {/* From Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                From Date
              </label>
              <input
                type="date"
                placeholder="dd/mm/yyyy"
                value={filters.fromDate}
                onChange={(e) => handleFilterChange("fromDate", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                To Date
              </label>
              <input
                type="date"
                placeholder="dd/mm/yyyy"
                value={filters.toDate}
                onChange={(e) => handleFilterChange("toDate", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
              />
            </div>

            {/* Booking No */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Booking No
              </label>
              <input
                type="text"
                placeholder="Booking No"
                value={filters.bookingNo}
                onChange={(e) => handleFilterChange("bookingNo", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400"
              />
            </div>

            {/* Select Site */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                Select Site
              </label>
              <select
                value={filters.site}
                onChange={handleSiteChange}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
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
                value={filters.sector}
                onChange={handleSectorChange}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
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
                value={filters.block}
                onChange={(e) => handleFilterChange("block", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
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
                placeholder="Plot Number"
                value={filters.plotNumber}
                onChange={(e) => handleFilterChange("plotNumber", e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400"
              />
            </div>
          </div>

          {/* Search Button & Status line */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={searching}
              className="bg-[#701a28] hover:bg-[#5a1520] text-white font-medium text-xs sm:text-sm px-6 py-2.5 rounded-lg flex items-center gap-2 transition duration-200 shadow-sm active:scale-95 disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>Search Records</span>
            </button>

            {hasSearched && !searching && searchResults.length === 0 && (
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-100 px-3.5 py-2 rounded-lg border border-slate-200">
                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
                <span>No record found !</span>
              </div>
            )}
          </div>
        </form>

        {/* ── Active Bookings Search Results (To Initiate Cancellation) ───── */}
        {hasSearched && searchResults.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>Active Bookings Eligible for Cancellation ({searchResults.length})</span>
              </h2>
              <span className="text-xs text-slate-500">
                Select a booking below to process cancellation and refund
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100/90 text-slate-800 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Booking No</th>
                    <th className="px-4 py-3">Customer Details</th>
                    <th className="px-4 py-3">Associate Details</th>
                    <th className="px-4 py-3">Plot Location</th>
                    <th className="px-4 py-3">Booking Date</th>
                    <th className="px-4 py-3">Net Booking Amt</th>
                    <th className="px-4 py-3">Total Paid</th>
                    <th className="px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {searchResults.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3.5 font-bold text-[#701a28]">
                        {b.bookingNo}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{b.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {b.customerCode || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{b.associateName || "—"}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {b.associateCode}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">
                          {b.siteName} - Plot #{b.plotNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {b.sectorName ? `Sector: ${b.sectorName}` : ""}
                          {b.blockName ? ` | Block: ${b.blockName}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {fmtDate(b.bookingDate)}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-800">
                        {fmtMoney(b.netBookingAmount)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-emerald-700">
                        {fmtMoney(b.totalPaidAmount)}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {canPerform("cancelBooking") && (
                        <button
                          type="button"
                          onClick={() => handleOpenCancelModal(b)}
                          className="inline-flex items-center gap-1.5 bg-[#701a28] hover:bg-[#5a1520] text-white text-xs font-semibold px-3 py-1.5 rounded-md transition shadow-sm active:scale-95"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Cancel Plot</span>
                        </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── CARD 2: Cancelled Bookings Table Card (Gold/Mustard Banner #c59a3f) ── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        {/* Gold/Mustard Header Banner */}
        <div className="bg-[#c59a3f] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-white font-bold text-base sm:text-lg">
            <FileSpreadsheet className="w-5 h-5 text-white/95" />
            <span>Cancelled Bookings</span>
          </div>
          <button
            type="button"
            onClick={fetchCancelledBookings}
            disabled={cancelledLoading}
            className="text-xs text-white/90 hover:text-white px-2.5 py-1 rounded bg-black/10 hover:bg-black/20 flex items-center gap-1 transition"
          >
            {cancelledLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {/* Action Bar: Export Buttons & Search */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          {/* Left Export Buttons: Copy, CSV, Excel, Print */}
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

          {/* Right Search Input */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Search:</label>
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search in table..."
              className="text-xs px-3 py-1.5 rounded border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] w-48 sm:w-60"
            />
          </div>
        </div>

        {/* Horizontally Scrollable Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[950px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">BOOKING NO</th>
                <th className="px-4 py-3.5 whitespace-nowrap">CUSTOMER NAME</th>
                <th className="px-4 py-3.5 whitespace-nowrap">ASSOCIATE NAME</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PLOT DETAILS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">BOOKING DATE</th>
                <th className="px-4 py-3.5 whitespace-nowrap">CANCEL DATE</th>
                <th className="px-4 py-3.5 whitespace-nowrap">REFUND AMOUNT</th>
                <th className="px-4 py-3.5 whitespace-nowrap">REMARK</th>
                <th className="px-4 py-3.5 text-center whitespace-nowrap">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cancelledLoading ? (
                <tr>
                  <td colSpan="10" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#c59a3f]" />
                    <span>Loading cancelled bookings...</span>
                  </td>
                </tr>
              ) : filteredCancelledRows.length === 0 ? (
                <tr>
                  <td
                    colSpan="10"
                    className="px-4 py-8 text-center text-slate-500 font-medium"
                  >
                    No data available in table
                  </td>
                </tr>
              ) : (
                filteredCancelledRows.map((r, idx) => (
                  <tr key={r.id || idx} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3.5 text-slate-500 font-medium">{r.sNo || idx + 1}</td>
                    <td className="px-4 py-3.5 font-bold text-[#701a28]">
                      {r.bookingNo}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{r.customerName}</div>
                      {r.customerCode && (
                        <div className="text-[10px] text-slate-400 font-mono">{r.customerCode}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{r.associateName || "—"}</div>
                      {r.associateCode && (
                        <div className="text-[10px] text-slate-400 font-mono">{r.associateCode}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">
                      {r.plotDetails}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-slate-600">
                      {fmtDate(r.bookingDate)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-slate-600">
                      {fmtDate(r.cancelDate)}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-red-600">
                      {fmtMoney(r.refundAmount)}
                    </td>
                    <td className="px-4 py-3.5 max-w-[200px] truncate text-slate-600" title={r.remark}>
                      {r.remark || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setViewVoucher(r)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded border border-blue-200 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Voucher</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Table Summary Rows (Total Booking Amt & Total Refund Amt) ─────── */}
        <div className="border-t border-slate-200 px-6 py-4 bg-slate-50/50 flex flex-col items-end gap-1.5">
          <div className="text-xs sm:text-sm font-bold text-emerald-600 flex items-center gap-2">
            <span>Total Booking Amt:</span>
            <span>{fmtMoney(totalBookingAmt)}</span>
          </div>
          <div className="text-xs sm:text-sm font-bold text-red-600 flex items-center gap-2">
            <span>Total Refund Amt:</span>
            <span>{fmtMoney(totalRefundAmt)}</span>
          </div>
        </div>

        {/* ── Footer Pagination (Showing X to Y of Z entries, Prev / Next) ──── */}
        <div className="border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{" "}
            {totalCancelledCount === 0
              ? "0 to 0 of 0 entries"
              : `${(currentPage - 1) * pageSize + 1} to ${Math.min(
                  currentPage * pageSize,
                  totalCancelledCount
                )} of ${totalCancelledCount} entries`}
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
            <span className="px-2 py-1 font-semibold text-slate-800">
              {currentPage} / {totalPages}
            </span>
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

      {/* ── MODAL: Process Plot Cancellation ─────────────────────────────────── */}
      {showCancelModal && selectedBookingForCancel && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="bg-[#701a28] px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <Ban className="w-5 h-5 text-white/90" />
                <h3 className="font-bold text-base sm:text-lg">
                  Plot Cancellation & Refund Confirmation
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="text-white/80 hover:text-white rounded-lg p-1 hover:bg-white/10 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleConfirmCancellation} className="p-6 space-y-5">
              {/* Summary Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Booking No:</span>
                  <span className="font-bold text-[#701a28]">
                    {selectedBookingForCancel.bookingNo}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Customer:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedBookingForCancel.customerName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Plot Location:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedBookingForCancel.siteName} - #{selectedBookingForCancel.plotNumber}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Net Booking Amt:</span>
                  <span className="font-bold text-slate-800">
                    {fmtMoney(selectedBookingForCancel.netBookingAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Total Paid So Far:</span>
                  <span className="font-bold text-emerald-600">
                    {fmtMoney(selectedBookingForCancel.totalPaidAmount)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Associate:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedBookingForCancel.associateName || selectedBookingForCancel.associateCode}
                  </span>
                </div>
              </div>

              {/* Cancellation Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* Cancel Date */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Cancellation Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={cancelForm.cancelDate}
                    onChange={(e) =>
                      setCancelForm((p) => ({ ...p, cancelDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28]"
                  />
                </div>

                {/* Refund Payment Mode */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Refund Mode *
                  </label>
                  <select
                    value={cancelForm.refundMode}
                    onChange={(e) =>
                      setCancelForm((p) => ({ ...p, refundMode: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28]"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Online">Online / Net Banking</option>
                    <option value="NEFT/RTGS">NEFT / RTGS</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>

                {/* Total Paid (Readonly) */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Paid by Customer (₹)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={fmtMoney(selectedBookingForCancel.totalPaidAmount)}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-bold text-slate-700"
                  />
                </div>

                {/* Deduction / Charges */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Deduction / Cancellation Charge (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={selectedBookingForCancel.totalPaidAmount}
                    value={cancelForm.deductionAmount}
                    onChange={(e) => handleDeductionChange(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] font-semibold text-red-600"
                  />
                </div>

                {/* Calculated Refund Amount */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Net Refund Amount to Customer (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={selectedBookingForCancel.totalPaidAmount}
                    value={cancelForm.refundAmount}
                    onChange={(e) =>
                      setCancelForm((p) => ({
                        ...p,
                        refundAmount: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2.5 border-2 border-emerald-500 rounded-lg font-extrabold text-base text-emerald-700 bg-emerald-50/40 focus:ring-2 focus:ring-emerald-500/30"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Calculated as Total Paid (₹{selectedBookingForCancel.totalPaidAmount}) - Deduction (₹{cancelForm.deductionAmount || 0})
                  </span>
                </div>

                {/* Cheque / Txn details if not cash */}
                {cancelForm.refundMode !== "Cash" && (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Bank Name
                      </label>
                      <input
                        type="text"
                        placeholder="Refund Bank Name"
                        value={cancelForm.refundBankName}
                        onChange={(e) =>
                          setCancelForm((p) => ({ ...p, refundBankName: e.target.value }))
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Txn Ref / Cheque No
                      </label>
                      <input
                        type="text"
                        placeholder="Reference or Cheque No"
                        value={cancelForm.refundTransactionRef || cancelForm.refundChequeNo}
                        onChange={(e) =>
                          setCancelForm((p) => ({
                            ...p,
                            refundTransactionRef: e.target.value,
                            refundChequeNo: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </>
                )}

                {/* Reason / Remarks */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Cancellation Reason / Remark *
                  </label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Enter reason for plot cancellation..."
                    value={cancelForm.remark}
                    onChange={(e) =>
                      setCancelForm((p) => ({ ...p, remark: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28]"
                  ></textarea>
                </div>
              </div>

              {/* Modal Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submittingCancel}
                  className="bg-[#701a28] hover:bg-[#5a1520] text-white text-xs font-semibold px-5 py-2.5 rounded-lg flex items-center gap-2 transition shadow-md disabled:opacity-50"
                >
                  {submittingCancel ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Ban className="w-4 h-4" />
                  )}
                  <span>Confirm Cancellation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: View Cancellation Voucher / Receipt ───────────────────────── */}
      {viewVoucher && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-[#c59a3f] px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                <h3 className="font-bold text-base">Plot Cancellation Voucher</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewVoucher(null)}
                className="text-white/80 hover:text-white rounded-lg p-1 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-700">
              <div className="text-center pb-3 border-b border-slate-200">
                <div className="font-mono text-sm font-bold text-[#701a28]">
                  VOUCHER #{viewVoucher.cancellationNo || "CAN-RECORD"}
                </div>
                <div className="text-slate-400 mt-0.5">
                  Cancelled Date: {fmtDate(viewVoucher.cancelDate)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block">Booking No:</span>
                  <span className="font-bold text-slate-900">{viewVoucher.bookingNo}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Booking Date:</span>
                  <span className="font-medium text-slate-800">{fmtDate(viewVoucher.bookingDate)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Customer Name:</span>
                  <span className="font-semibold text-slate-900">{viewVoucher.customerName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Associate:</span>
                  <span className="font-semibold text-slate-900">
                    {viewVoucher.associateName || viewVoucher.associateCode || "—"}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 block">Plot Details:</span>
                  <span className="font-medium text-slate-800">{viewVoucher.plotDetails}</span>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 space-y-2 bg-white">
                <div className="flex justify-between">
                  <span className="text-slate-500">Net Booking Amount:</span>
                  <span className="font-semibold">{fmtMoney(viewVoucher.netBookingAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Paid by Customer:</span>
                  <span className="font-semibold text-emerald-600">
                    {fmtMoney(viewVoucher.totalPaidAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Deduction / Charges:</span>
                  <span className="font-semibold text-red-600">
                    {fmtMoney(viewVoucher.deductionAmount)}
                  </span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-slate-900">
                  <span>Refund Amount Paid:</span>
                  <span className="text-red-600 font-extrabold">{fmtMoney(viewVoucher.refundAmount)}</span>
                </div>
                <div className="flex justify-between pt-1 text-slate-500">
                  <span>Refund Mode:</span>
                  <span className="font-medium text-slate-800">{viewVoucher.refundMode || "Cash"}</span>
                </div>
                {viewVoucher.refundBankName && (
                  <div className="flex justify-between text-slate-500">
                    <span>Bank:</span>
                    <span className="font-medium text-slate-800">{viewVoucher.refundBankName}</span>
                  </div>
                )}
                {viewVoucher.refundTransactionRef && (
                  <div className="flex justify-between text-slate-500">
                    <span>Ref / Cheque No:</span>
                    <span className="font-mono text-slate-800">{viewVoucher.refundTransactionRef}</span>
                  </div>
                )}
                {viewVoucher.remark && (
                  <div className="border-t border-slate-100 pt-2 text-slate-600">
                    <span className="text-slate-400 block mb-0.5">Remark:</span>
                    <span>{viewVoucher.remark}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setViewVoucher(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#c59a3f] hover:bg-[#b08732] rounded-lg transition flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Voucher</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
