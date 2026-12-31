import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Printer,
  Edit,
  Trash2,
  Eye,
  RefreshCw,
  CreditCard,
  Building2,
  MapPin,
  User,
  DollarSign,
  Calendar,
  Hash,
  ShieldAlert,
  CalendarCheck,
  Clock,
  Check,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";

const PAYMENT_MODES = [
  "Cash",
  "Cheque",
  "Online",
  "NEFT/RTGS",
  "UPI",
  "Bank Transfer",
  "Demand Draft",
];

function fmt(val) {
  if (val == null || val === "") return "—";
  return val;
}

function fmtMoney(val) {
  if (val == null || val === "") return "₹ 0";
  const n = Number(val);
  if (isNaN(n)) return val;
  return "₹ " + n.toLocaleString("en-IN");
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
    return val;
  }
}

export default function PayEmi() {
  // ─── 1. Filter / Search Criteria (Top Card from Reference Image) ────────────
  const [searchParams, setSearchParams] = useState({
    bookingNo: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
  });

  // Master Dropdown Data from MongoDB
  const [sites, setSites] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [bankList, setBankList] = useState([]);

  // Loading states
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [loadingLedger, setLoadingLedger] = useState(false);

  // Search Results & Feedback
  const [searchStatus, setSearchStatus] = useState("idle"); // 'idle' | 'searching' | 'found' | 'not_found' | 'error'
  const [statusMessage, setStatusMessage] = useState("");
  const [plotData, setPlotData] = useState(null);
  const [bookingData, setBookingData] = useState(null);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [emiSchedule, setEmiSchedule] = useState([]);
  const [plotEmiPayments, setPlotEmiPayments] = useState([]);

  // All Saved EMI Payments from MongoDB
  const [allPayments, setAllPayments] = useState([]);
  const [tableSearch, setTableSearch] = useState("");
  const [filterMode, setFilterMode] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [activeTab, setActiveTab] = useState("schedule"); // 'schedule' | 'plot_history' | 'all_records'

  // Payment Form State
  const [paymentForm, setPaymentForm] = useState({
    installmentNo: 1,
    paymentDate: new Date().toISOString().slice(0, 10),
    amount: "",
    paymentMode: "Cash",
    bankId: "",
    bankName: "",
    transactionRef: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    remarks: "",
    sendSms: true,
  });

  // Action Modals State
  const [viewReceiptModal, setViewReceiptModal] = useState(null);
  const [editModalPayment, setEditModalPayment] = useState(null);
  const [editForm, setEditForm] = useState({
    paymentMode: "Cash",
    bankId: "",
    bankName: "",
    transactionRef: "",
    paymentDate: "",
    remarks: "",
    sendSms: false,
  });
  const [cancelModalPayment, setCancelModalPayment] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // ─── Initial Load of Sites & Banks from Backend ─────────────────────────────
  useEffect(() => {
    // Load Sites & filter options
    api
      .get("/plots/filters-meta")
      .then((res) => {
        if (res.data?.success) {
          const meta = res.data.filtersMeta || {};
          setSites(meta.sites || []);
          setSectors(meta.sectors || []);
          setBlocks(meta.blocks || []);
        }
      })
      .catch((err) => console.error("Failed to load initial plot filter meta:", err));

    // Load Banks for payment deposit selection
    api
      .get("/banks")
      .then((res) => {
        if (res.data?.success) {
          setBankList(res.data.banks || []);
        }
      })
      .catch((err) => console.error("Failed to load banks:", err));

    // Load initial all EMI payments
    loadAllPayments();
  }, []);

  // ─── Load All Saved EMI Payments from MongoDB ──────────────────────────────
  const loadAllPayments = useCallback(async () => {
    setLoadingLedger(true);
    try {
      const res = await api.get("/plot-payments?limit=200");
      if (res.data?.success) {
        // Filter payments with isEmi or Installment / EMI
        const list = (res.data.payments || []).filter(
          (p) => p.isEmi || p.paymentType === "Installment / EMI" || p.installmentNo != null
        );
        setAllPayments(list);
      }
    } catch (err) {
      console.error("Failed to load EMI payments ledger:", err);
    } finally {
      setLoadingLedger(false);
    }
  }, []);

  // ─── Cascading Dropdown Handlers ────────────────────────────────────────────
  const handleSiteChange = async (e) => {
    const siteVal = e.target.value;
    setSearchParams((prev) => ({
      ...prev,
      site: siteVal,
      sector: "",
      block: "",
      plotNumber: "",
    }));
    setSectors([]);
    setBlocks([]);
    resetPlotDetails();

    if (!siteVal) return;
    try {
      const res = await api.get(`/plots/filters-meta?site=${encodeURIComponent(siteVal)}`);
      if (res.data?.success) {
        setSectors(res.data.filtersMeta?.sectors || []);
        setBlocks(res.data.filtersMeta?.blocks || []);
      }
    } catch (err) {
      console.error("Failed to load sectors:", err);
    }
  };

  const handleSectorChange = async (e) => {
    const sectorVal = e.target.value;
    setSearchParams((prev) => ({
      ...prev,
      sector: sectorVal,
      block: "",
      plotNumber: "",
    }));
    setBlocks([]);
    resetPlotDetails();

    if (!sectorVal) return;
    try {
      const res = await api.get(
        `/plots/filters-meta?site=${encodeURIComponent(searchParams.site)}&sector=${encodeURIComponent(sectorVal)}`
      );
      if (res.data?.success) {
        setBlocks(res.data.filtersMeta?.blocks || []);
      }
    } catch (err) {
      console.error("Failed to load blocks:", err);
    }
  };

  const handleBlockChange = (e) => {
    setSearchParams((prev) => ({
      ...prev,
      block: e.target.value,
      plotNumber: "",
    }));
    resetPlotDetails();
  };

  const clearFetchedDataOnly = () => {
    setPlotData(null);
    setBookingData(null);
    setFinancialSummary(null);
    setEmiSchedule([]);
    setPlotEmiPayments([]);
  };

  const resetPlotDetails = () => {
    setSearchStatus("idle");
    setStatusMessage("");
    clearFetchedDataOnly();
  };

  // ─── Fetch Plot & EMI Details from Backend (Get Details Button) ─────────────
  const handleGetDetails = async (e) => {
    if (e) e.preventDefault();

    const cleanBookingNo = searchParams.bookingNo.trim().toUpperCase();
    if (!cleanBookingNo) {
      if (!searchParams.site.trim()) {
        clearFetchedDataOnly();
        setSearchStatus("not_found");
        setStatusMessage("Please enter a Booking Reference or select Site and Plot Number.");
        return;
      }
      if (!searchParams.plotNumber.trim()) {
        clearFetchedDataOnly();
        setSearchStatus("not_found");
        setStatusMessage("Please enter Plot Number");
        return;
      }
    }

    clearFetchedDataOnly();
    setFetchingDetails(true);
    setSearchStatus("searching");
    setStatusMessage("");

    try {
      const q = new URLSearchParams();
      if (cleanBookingNo) {
        q.append("bookingNo", cleanBookingNo);
      } else {
        q.append("site", searchParams.site.trim());
        q.append("plotNumber", searchParams.plotNumber.trim());
        if (searchParams.sector.trim()) q.append("sector", searchParams.sector.trim());
        if (searchParams.block.trim()) q.append("block", searchParams.block.trim());
      }

      const res = await api.get(`/plot-payments/emi-schedule?${q.toString()}`);

      if (res.data?.success) {
        const { plot, booking, summary, schedule, emiPayments } = res.data;
        setPlotData(plot);
        setBookingData(booking);
        setFinancialSummary(summary);
        setEmiSchedule(schedule || []);
        setPlotEmiPayments(emiPayments || []);
        setSearchStatus("found");
        setStatusMessage(
          res.data?.message ||
            `Booking ${booking?.bookingNo || ""} / Plot ${plot.plotNumber} retrieved successfully.`
        );

        // Pre-fill payment form with next due installment
        const nextInst = summary?.nextInstallmentNo || 1;
        const nextAmount = summary?.nextDueAmount || summary?.standardEmiAmount || 0;

        setPaymentForm((prev) => ({
          ...prev,
          installmentNo: nextInst,
          amount: nextAmount > 0 ? nextAmount : "",
        }));
      } else {
        clearFetchedDataOnly();
        setSearchStatus("not_found");
        setStatusMessage(res.data?.message || "No record found !");
      }
    } catch (err) {
      console.error("Get Details Error:", err);
      clearFetchedDataOnly();
      setSearchStatus("not_found");
      setStatusMessage(err?.response?.data?.message || "No record found !");
    } finally {
      setFetchingDetails(false);
    }
  };

  // ─── Quick Pay Selected Installment ─────────────────────────────────────────
  const handleSelectInstallmentToPay = (inst) => {
    setPaymentForm((prev) => ({
      ...prev,
      installmentNo: inst.installmentNo,
      amount: inst.balanceDue > 0 ? inst.balanceDue : inst.emiAmount,
    }));
    setActiveTab("schedule");
    // Scroll smoothly to payment form
    const elem = document.getElementById("pay-emi-form-card");
    if (elem) elem.scrollIntoView({ behavior: "smooth" });
  };

  // ─── Submit EMI Payment to Backend & MongoDB ────────────────────────────────
  const handleSubmitPayment = async (e) => {
    e.preventDefault();

    if (!plotData) {
      alert("Please select and fetch plot details first.");
      return;
    }

    const payAmt = Number(paymentForm.amount);
    if (!payAmt || isNaN(payAmt) || payAmt <= 0) {
      alert("Please enter a valid positive payment amount.");
      return;
    }

    setSubmittingPayment(true);
    try {
      const payload = {
        site: plotData.siteName,
        sector: plotData.sectorName,
        block: plotData.blockName,
        plotNumber: plotData.plotNumber,
        plotId: plotData.id,
        bookingId: bookingData?.id || null,
        bookingNo: bookingData?.bookingNo || "",
        idempotencyKey: `emi-${bookingData?.bookingNo || plotData.id}-${paymentForm.installmentNo}-${payAmt}-${paymentForm.paymentDate}`,
        customerId: bookingData?.customerId || null,
        customerCode: bookingData?.customerCode || "",
        customerName: bookingData?.customerName || "Customer",
        associateId: bookingData?.associateId || null,
        associateCode: bookingData?.associateCode || "",
        associateName: bookingData?.associateName || "",
        amount: payAmt,
        paymentType: "Installment / EMI",
        installmentNo: Number(paymentForm.installmentNo) || 1,
        totalEmis: financialSummary?.noOfEmi || 12,
        isEmi: true,
        paymentMode: paymentForm.paymentMode,
        bankId: paymentForm.bankId || null,
        bankName: paymentForm.bankName || "",
        transactionRef: paymentForm.transactionRef,
        transactionDate: paymentForm.transactionDate,
        paymentDate: paymentForm.paymentDate,
        remarks: paymentForm.remarks || `EMI #${paymentForm.installmentNo} Payment`,
        sendSms: paymentForm.sendSms,
      };

      const res = await api.post("/plot-payments", payload);

      if (res.data?.success) {
        alert(
          `EMI Payment Recorded Successfully!\nReceipt No: ${res.data.receiptNo}\nAmount: ₹ ${payAmt.toLocaleString(
            "en-IN"
          )}`
        );

        // Refresh plot EMI schedule & ledger
        handleGetDetails();
        loadAllPayments();

        // Reset payment form
        setPaymentForm((prev) => ({
          ...prev,
          amount: "",
          transactionRef: "",
          remarks: "",
        }));
      } else {
        alert(res.data?.message || "Failed to record EMI payment.");
      }
    } catch (err) {
      console.error("Submit EMI Payment Error:", err);
      alert(err?.response?.data?.message || "An error occurred while saving the EMI payment.");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // ─── Modal Action Handlers ──────────────────────────────────────────────────
  const openEditModal = (payment) => {
    setEditModalPayment(payment);
    setEditForm({
      paymentMode: payment.paymentMode || "Cash",
      bankId: payment.bankId || "",
      bankName: payment.bankName || "",
      transactionRef: payment.transactionRef || "",
      paymentDate: payment.paymentDate ? payment.paymentDate.slice(0, 10) : "",
      remarks: payment.remarks || "",
      sendSms: Boolean(payment.sendSms),
    });
  };

  const handleSaveEdit = async () => {
    if (!editModalPayment) return;
    setActionLoading(true);
    try {
      const res = await api.put(`/plot-payments/${editModalPayment._id}`, editForm);
      if (res.data?.success) {
        alert("Payment metadata updated successfully.");
        setEditModalPayment(null);
        handleGetDetails();
        loadAllPayments();
      } else {
        alert(res.data?.message || "Failed to update payment.");
      }
    } catch (err) {
      console.error("Update Error:", err);
      alert(err?.response?.data?.message || "Failed to update payment.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalPayment) return;
    if (!cancelReason.trim()) {
      alert("Please provide a reason for cancelling this payment.");
      return;
    }
    setActionLoading(true);
    try {
      const res = await api.patch(`/plot-payments/${cancelModalPayment._id}/cancel`, {
        reason: cancelReason.trim(),
      });
      if (res.data?.success) {
        alert("Payment successfully cancelled and booking balances safely reversed.");
        setCancelModalPayment(null);
        setCancelReason("");
        handleGetDetails();
        loadAllPayments();
      } else {
        alert(res.data?.message || "Failed to cancel payment.");
      }
    } catch (err) {
      console.error("Cancel Error:", err);
      alert(err?.response?.data?.message || "Failed to cancel payment.");
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Filtered Ledger Rows ───────────────────────────────────────────────────
  const filteredAllPayments = useMemo(() => {
    return allPayments.filter((p) => {
      const matchSearch =
        !tableSearch.trim() ||
        (p.receiptNo && p.receiptNo.toLowerCase().includes(tableSearch.toLowerCase())) ||
        (p.customerName && p.customerName.toLowerCase().includes(tableSearch.toLowerCase())) ||
        (p.plotNumber && p.plotNumber.toLowerCase().includes(tableSearch.toLowerCase())) ||
        (p.transactionRef && p.transactionRef.toLowerCase().includes(tableSearch.toLowerCase()));

      const matchMode = filterMode === "All" || p.paymentMode === filterMode;
      const matchStatus = filterStatus === "All" || p.status === filterStatus;

      return matchSearch && matchMode && matchStatus;
    });
  }, [allPayments, tableSearch, filterMode, filterStatus]);

  const handleRefreshData = async () => {
    try {
      const metaRes = await api.get("/plots/filters-meta");
      if (metaRes.data?.success) {
        setSites(metaRes.data.filtersMeta?.sites || []);
      }
      if (searchParams.site.trim()) {
        const secRes = await api.get(
          `/plots/filters-meta?site=${encodeURIComponent(searchParams.site.trim())}`
        );
        if (secRes.data?.success) {
          setSectors(secRes.data.filtersMeta?.sectors || []);
        }
      }
      if (searchParams.site.trim() && searchParams.sector.trim()) {
        const blkRes = await api.get(
          `/plots/filters-meta?site=${encodeURIComponent(searchParams.site.trim())}&sector=${encodeURIComponent(searchParams.sector.trim())}`
        );
        if (blkRes.data?.success) {
          setBlocks(blkRes.data.filtersMeta?.blocks || []);
        }
      }
    } catch {
      // ignore meta refresh errors
    }

    loadAllPayments();
    if (
      searchParams.site.trim() &&
      searchParams.sector.trim() &&
      searchParams.block.trim() &&
      searchParams.plotNumber.trim()
    ) {
      handleGetDetails();
    } else {
      resetPlotDetails();
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1550px] mx-auto space-y-6">
      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Pay EMI
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Admin Dashboard &bull; Plot Module &bull; Real-time EMI Schedule & Installment Payments
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRefreshData}
            type="button"
            className="px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"
          >
            <RefreshCw size={15} className={loadingLedger ? "animate-spin text-[#701a28]" : ""} />
            <span>Refresh Data</span>
          </button>
        </div>
      </div>

      {/* ── Section 1: Top Search Card (Exact Reference Image Layout) ────────── */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-5 sm:p-6 transition-all hover:shadow-md">
        <form onSubmit={handleGetDetails}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            {/* 0. Booking Reference (Direct Search) */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Booking Reference
              </label>
              <input
                type="text"
                value={searchParams.bookingNo}
                onChange={(e) => {
                  setSearchParams((prev) => ({ ...prev, bookingNo: e.target.value }));
                  resetPlotDetails();
                }}
                placeholder="e.g. BK-20261205-F99DFA"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all shadow-sm hover:border-slate-400"
              />
            </div>

            {/* 1. Select Site */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Select Site {!searchParams.bookingNo.trim() && <span className="text-red-500 font-bold">*</span>}
              </label>
              <select
                value={searchParams.site}
                onChange={handleSiteChange}
                required={!searchParams.bookingNo.trim()}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all cursor-pointer shadow-sm hover:border-slate-400"
              >
                <option value="">Select Site</option>
                {sites.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Select Sector */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Select Sector
              </label>
              <select
                value={searchParams.sector}
                onChange={handleSectorChange}
                disabled={!searchParams.site}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all cursor-pointer shadow-sm hover:border-slate-400 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <option value="">Select Sector</option>
                {sectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Select Block */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Select Block
              </label>
              <select
                value={searchParams.block}
                onChange={handleBlockChange}
                disabled={!searchParams.site || !searchParams.sector}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all cursor-pointer shadow-sm hover:border-slate-400 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed"
              >
                <option value="">Select Block</option>
                {blocks.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Plot Number */}
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Plot Number {!searchParams.bookingNo.trim() && <span className="text-red-500 font-bold">*</span>}
              </label>
              <input
                type="text"
                value={searchParams.plotNumber}
                onChange={(e) => {
                  setSearchParams((prev) => ({ ...prev, plotNumber: e.target.value }));
                  resetPlotDetails();
                }}
                placeholder="Plot Number"
                required={!searchParams.bookingNo.trim()}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all shadow-sm hover:border-slate-400"
              />
            </div>
          </div>

          {/* Action Row: Get Details Button & Feedback Status */}
          <div className="flex flex-wrap items-center gap-4 mt-5 pt-3">
            <button
              type="submit"
              disabled={fetchingDetails}
              className="bg-[#701a28] hover:bg-[#58141f] text-white font-medium px-7 py-2.5 rounded-lg text-sm transition-all shadow-sm hover:shadow active:scale-[0.99] flex items-center gap-2 cursor-pointer disabled:opacity-75 disabled:cursor-wait"
            >
              {fetchingDetails ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Fetching Details...</span>
                </>
              ) : (
                <span>Get Details</span>
              )}
            </button>

            {/* Status Feedback Indicator */}
            {searchStatus === "not_found" && (
              <div className="flex items-center gap-2 text-rose-600 font-medium text-sm animate-fadeIn">
                <AlertCircle size={18} className="shrink-0" />
                <span>{statusMessage || "No record found !"}</span>
              </div>
            )}

            {searchStatus === "found" && (
              <div className="flex items-center gap-2 text-emerald-700 font-medium text-sm animate-fadeIn">
                <CheckCircle2 size={18} className="shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>
        </form>
      </div>

      {/* ── Section 2: Plot, Customer & Financial Overview (Shown when Plot Found) */}
      {plotData && (
        <div className="space-y-6 animate-fadeIn">
          {/* Overview Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Plot Specification Card */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-5 relative overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <MapPin size={18} className="text-[#701a28]" />
                  <h3 className="font-bold text-slate-900 text-sm tracking-wide">
                    Plot Specifications
                  </h3>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold ${
                    plotData.status === "Booked"
                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                      : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                  }`}
                >
                  {plotData.status}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs sm:text-[13px] pt-3">
                <div>
                  <span className="text-slate-400 block text-[11px]">Site / Project</span>
                  <span className="font-semibold text-slate-800">{plotData.siteName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Sector & Block</span>
                  <span className="font-semibold text-slate-800">
                    {plotData.sectorName || "—"} / {plotData.blockName || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Plot Number</span>
                  <span className="font-bold text-slate-900 text-sm">{plotData.plotNumber}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Plot Size / Area</span>
                  <span className="font-semibold text-slate-800">
                    {plotData.plotSize || `${plotData.areaSqFt} Sq/Ft`}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Rate / Sq.Ft</span>
                  <span className="font-semibold text-slate-800">{fmtMoney(plotData.plotRate)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Basic Amount</span>
                  <span className="font-semibold text-slate-800">{fmtMoney(plotData.basicAmount)}</span>
                </div>
              </div>
            </div>

            {/* Customer & Booking Information Card */}
            <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm p-5 relative overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <User size={18} className="text-[#701a28]" />
                  <h3 className="font-bold text-slate-900 text-sm tracking-wide">
                    Customer & Booking
                  </h3>
                </div>
                {bookingData && (
                  <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                    {bookingData.bookingNo}
                  </span>
                )}
              </div>

              {bookingData ? (
                <div className="grid grid-cols-2 gap-3 text-xs sm:text-[13px] pt-3">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Customer Name</span>
                    <span className="font-bold text-slate-900">{bookingData.customerName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Customer Code</span>
                    <span className="font-mono text-slate-700">{bookingData.customerCode || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Associate Code</span>
                    <span className="font-semibold text-slate-800">{bookingData.associateCode || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Associate Name</span>
                    <span className="font-semibold text-slate-800">{bookingData.associateName || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Booking Date</span>
                    <span className="font-semibold text-slate-800">{fmtDate(bookingData.bookingDate)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Payment Plan</span>
                    <span className="font-semibold text-slate-800">{bookingData.paymentPlan || "EMI"}</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 text-center text-slate-500 text-xs">
                  <p>No confirmed booking record found for this plot.</p>
                  <p className="mt-1 text-slate-400">Installments can still be tracked by Plot Number.</p>
                </div>
              )}
            </div>

            {/* EMI & Financial Summary Card */}
            <div className="bg-gradient-to-br from-slate-900 via-[#400e16] to-[#701a28] rounded-xl shadow-md p-5 text-white flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="text-xs uppercase font-semibold text-slate-300">
                    EMI Summary
                  </span>
                  <div className="flex items-center gap-2">
                    {financialSummary?.isFullyPaid && (
                      <span className="text-[11px] bg-emerald-500 text-white px-2 py-0.5 rounded font-bold">
                        FULLY PAID
                      </span>
                    )}
                    <span className="text-xs bg-white/20 px-2 py-0.5 rounded text-white font-medium">
                      {financialSummary?.paidInstallmentsCount || 0} / {financialSummary?.noOfEmi || 0} Paid
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
                  <div>
                    <span className="text-[11px] text-slate-300 block">Total Plot Cost</span>
                    <span className="text-sm sm:text-base font-bold">
                      {fmtMoney(financialSummary?.totalPlotAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-300 block">Booking Paid</span>
                    <span className="text-sm sm:text-base font-bold text-slate-100">
                      {fmtMoney(financialSummary?.bookingDownPayment)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-300 block">Total EMI Amount</span>
                    <span className="text-sm sm:text-base font-bold text-sky-200">
                      {fmtMoney(financialSummary?.totalEmiAmount)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-300 block">Total EMI Paid</span>
                    <span className="text-sm sm:text-base font-bold text-emerald-300">
                      {fmtMoney(financialSummary?.totalEmiPaid)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-300 block">Remaining EMI</span>
                    <span className="text-sm sm:text-base font-bold text-amber-300">
                      {fmtMoney(financialSummary?.remainingEmiAmount ?? financialSummary?.balanceRemaining)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-300 block">Pending EMIs</span>
                    <span className="text-sm sm:text-base font-bold text-rose-200">
                      {financialSummary?.pendingInstallmentsCount ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* Next Due Highlight */}
              <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-300">Next Due:</span>{" "}
                  <span className="font-bold text-white">
                    EMI #{financialSummary?.nextInstallmentNo || 1}
                  </span>
                </div>
                <div>
                  <span className="text-slate-300">Due Amount:</span>{" "}
                  <span className="font-bold text-amber-200">
                    {fmtMoney(financialSummary?.nextDueAmount)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ── Section 3: Pay EMI Input Form Card ─────────────────────────────── */}
          <div
            id="pay-emi-form-card"
            className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden"
          >
            <div className="bg-[#701a28] px-5 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard size={18} />
                <h3 className="font-bold text-sm tracking-wide">
                  Record EMI Payment for Plot {plotData.plotNumber}
                </h3>
              </div>
              <span className="text-xs bg-white/20 px-2.5 py-1 rounded text-white font-medium">
                Installment #{paymentForm.installmentNo} of {financialSummary?.noOfEmi || 12}
              </span>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Installment Number */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Installment No <span className="text-red-500 font-bold">*</span>
                  </label>
                  <select
                    value={paymentForm.installmentNo}
                    onChange={(e) => {
                      const instNo = Number(e.target.value);
                      const matched = emiSchedule.find((s) => s.installmentNo === instNo);
                      setPaymentForm((prev) => ({
                        ...prev,
                        installmentNo: instNo,
                        amount: matched ? matched.balanceDue || matched.emiAmount : prev.amount,
                      }));
                    }}
                    required
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  >
                    {Array.from({ length: financialSummary?.noOfEmi || 12 }, (_, i) => i + 1).map(
                      (num) => {
                        const matched = emiSchedule.find((s) => s.installmentNo === num);
                        return (
                          <option key={num} value={num}>
                            EMI #{num} {matched ? `(${matched.status})` : ""}
                          </option>
                        );
                      }
                    )}
                  </select>
                </div>

                {/* Payment Date */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Payment Date <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="date"
                    value={paymentForm.paymentDate}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, paymentDate: e.target.value }))
                    }
                    required
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  />
                </div>

                {/* Amount to Pay */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Amount to Pay (₹) <span className="text-red-500 font-bold">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    max={financialSummary?.balanceRemaining || 99999999}
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    placeholder="Enter EMI Amount"
                    required
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  />
                </div>

                {/* Payment Mode */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Payment Mode <span className="text-red-500 font-bold">*</span>
                  </label>
                  <select
                    value={paymentForm.paymentMode}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, paymentMode: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Bank, Reference, Remarks */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                {/* Deposit To Bank */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Deposit To Bank
                  </label>
                  <select
                    value={paymentForm.bankId}
                    onChange={(e) => {
                      const bId = e.target.value;
                      const bObj = bankList.find((b) => b._id === bId || b.id === bId);
                      setPaymentForm((prev) => ({
                        ...prev,
                        bankId: bId,
                        bankName: bObj ? bObj.bankName || bObj.name : "",
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  >
                    <option value="">Select Bank (Optional)</option>
                    {bankList.map((b) => (
                      <option key={b._id || b.id} value={b._id || b.id}>
                        {b.bankName || b.name} ({b.accountNumber ? `A/C: ${b.accountNumber}` : ""})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Transaction / Cheque / UTR Ref */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Cheque / UTR / Reference No
                  </label>
                  <input
                    type="text"
                    value={paymentForm.transactionRef}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, transactionRef: e.target.value }))
                    }
                    placeholder="Enter reference / transaction ID"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  />
                </div>

                {/* Remarks */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Remarks / Note
                  </label>
                  <input
                    type="text"
                    value={paymentForm.remarks}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                    placeholder="e.g. Monthly installment received"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28]/25 focus:border-[#701a28] transition-all"
                  />
                </div>
              </div>

              {/* SMS Checkbox & Submit Button */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={paymentForm.sendSms}
                    onChange={(e) =>
                      setPaymentForm((prev) => ({ ...prev, sendSms: e.target.checked }))
                    }
                    className="h-4 w-4 rounded text-[#701a28] border-slate-300 focus:ring-[#701a28]"
                  />
                  <span>Send SMS payment receipt confirmation to customer</span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentForm({
                        installmentNo: financialSummary?.nextInstallmentNo || 1,
                        paymentDate: new Date().toISOString().slice(0, 10),
                        amount: financialSummary?.standardEmiAmount || "",
                        paymentMode: "Cash",
                        bankId: "",
                        bankName: "",
                        transactionRef: "",
                        transactionDate: new Date().toISOString().slice(0, 10),
                        remarks: "",
                        sendSms: true,
                      });
                    }}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-all cursor-pointer"
                  >
                    Reset
                  </button>
                  {canPerform("collectPayment") && (
                  <button
                    type="submit"
                    disabled={submittingPayment || financialSummary?.isFullyPaid}
                    className="bg-[#701a28] hover:bg-[#58141f] text-white font-semibold px-7 py-2.5 rounded-lg text-sm transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {submittingPayment ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Saving EMI Payment...</span>
                      </>
                    ) : financialSummary?.isFullyPaid ? (
                      <>
                        <Check size={16} />
                        <span>All EMIs Paid</span>
                      </>
                    ) : (
                      <>
                        <Check size={16} />
                        <span>Submit EMI Payment</span>
                      </>
                    )}
                  </button>
                  )}
                  {!(canPerform("collectPayment")) && (
                    <p className="text-xs font-semibold text-slate-500">You can view EMI payments but cannot collect them.</p>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Section 4: Interactive Tabs (Schedule vs History vs All Records) ─── */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-sm overflow-hidden">
        {/* Tab Headers */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-200 bg-slate-50/70 px-5 pt-3">
          <div className="flex items-center gap-2">
            {plotData && (
              <button
                type="button"
                onClick={() => setActiveTab("schedule")}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "schedule"
                    ? "bg-white text-[#701a28] border-[#701a28] shadow-sm"
                    : "text-slate-600 hover:text-slate-900 border-transparent"
                }`}
              >
                <CalendarCheck size={16} />
                <span>EMI Schedule ({emiSchedule.length})</span>
              </button>
            )}

            {plotData && (
              <button
                type="button"
                onClick={() => setActiveTab("plot_history")}
                className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "plot_history"
                    ? "bg-white text-[#701a28] border-[#701a28] shadow-sm"
                    : "text-slate-600 hover:text-slate-900 border-transparent"
                }`}
              >
                <Clock size={16} />
                <span>Plot EMI History ({plotEmiPayments.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("all_records")}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-lg transition-all border-b-2 flex items-center gap-2 ${
                activeTab === "all_records"
                  ? "bg-white text-[#701a28] border-[#701a28] shadow-sm"
                  : "text-slate-600 hover:text-slate-900 border-transparent"
              }`}
            >
              <FileText size={16} />
              <span>All EMI Records in MongoDB ({allPayments.length})</span>
            </button>
          </div>

          {/* Search bar inside tab bar */}
          <div className="pb-2.5 pt-1">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search receipt, customer, plot..."
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#701a28]"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: EMI Schedule Table */}
        {activeTab === "schedule" && plotData && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100/80 text-slate-700 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Installment #</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4">EMI Amount</th>
                  <th className="py-3 px-4">Paid Amount</th>
                  <th className="py-3 px-4">Balance Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Receipt / Date</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {emiSchedule.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No EMI schedule calculated.
                    </td>
                  </tr>
                ) : (
                  emiSchedule.map((inst) => {
                    const isPaid = inst.status === "Paid" || inst.rawStatus === "Paid";
                    const isLocked = Boolean(inst.isLocked) || inst.status === "Locked";
                    const isPartial = inst.status === "Partially Paid";
                    const isOverdue = inst.status === "Overdue";

                    return (
                      <tr
                        key={inst.installmentNo}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          inst.installmentNo === financialSummary?.nextInstallmentNo && !isPaid
                            ? "bg-amber-50/50"
                            : ""
                        }`}
                      >
                        <td className="py-3 px-4 font-bold text-slate-800">
                          EMI #{inst.installmentNo}
                          {inst.installmentNo === financialSummary?.nextInstallmentNo && !isPaid && (
                            <span className="ml-2 text-[10px] bg-amber-500 text-white font-bold px-1.5 py-0.5 rounded">
                              NEXT DUE
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">
                          {fmtDate(inst.dueDate)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800">
                          {fmtMoney(inst.emiAmount)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-emerald-700">
                          {fmtMoney(inst.paidAmount)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-rose-700">
                          {fmtMoney(inst.balanceDue)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                              isPaid
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : isPartial
                                ? "bg-sky-100 text-sky-800 border border-sky-200"
                                : isOverdue
                                ? "bg-rose-100 text-rose-800 border border-rose-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {inst.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600">
                          {inst.receiptNo ? (
                            <div>
                              <span className="font-bold text-[#701a28]">{inst.receiptNo}</span>
                              <span className="block text-[11px] text-slate-400">
                                {fmtDate(inst.paymentDate)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {isPaid ? (
                            <span className="text-emerald-600 font-semibold text-xs flex items-center justify-center gap-1">
                              <CheckCircle2 size={15} /> Paid
                            </span>
                          ) : isLocked ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-slate-100 text-slate-500 text-xs font-semibold border border-slate-200">
                              Locked
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSelectInstallmentToPay(inst)}
                              className="px-3 py-1 bg-[#701a28] hover:bg-[#58141f] text-white text-xs font-semibold rounded shadow-sm hover:shadow transition-all cursor-pointer"
                            >
                              Pay Now
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Specific Plot EMI History Table */}
        {activeTab === "plot_history" && plotData && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100/80 text-slate-700 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Payment Date</th>
                  <th className="py-3 px-4">Installment #</th>
                  <th className="py-3 px-4">Payment Mode</th>
                  <th className="py-3 px-4">Bank / Ref</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Balance Remaining</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plotEmiPayments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No EMI payment records found for this plot yet.
                    </td>
                  </tr>
                ) : (
                  plotEmiPayments.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#701a28]">
                        {p.receiptNo}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        {fmtDate(p.paymentDate)}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        EMI #{p.installmentNo || "—"}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                          {p.paymentMode}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold text-slate-800 block">
                          {p.bankName || "—"}
                        </span>
                        <span className="font-mono text-slate-400 text-[11px]">
                          {p.transactionRef || "—"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">
                        {fmtMoney(p.amount)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-700">
                        {fmtMoney(p.balanceRemaining)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            p.status === "Cancelled"
                              ? "bg-rose-100 text-rose-800 border border-rose-200"
                              : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            title="View Receipt"
                            onClick={() => setViewReceiptModal(p)}
                            className="p-1.5 text-slate-600 hover:text-[#701a28] hover:bg-slate-100 rounded transition-all cursor-pointer"
                          >
                            <Eye size={16} />
                          </button>
                          {p.status !== "Cancelled" && canPerform("editPayment") && (
                            <>
                              <button
                                type="button"
                                title="Edit Metadata"
                                onClick={() => openEditModal(p)}
                                className="p-1.5 text-slate-600 hover:text-sky-600 hover:bg-slate-100 rounded transition-all cursor-pointer"
                              >
                                <Edit size={16} />
                              </button>
                              {p.status !== "Rejected" && (
                              <button
                                type="button"
                                title="Cancel / Void Payment"
                                onClick={() => {
                                  setCancelModalPayment(p);
                                  setCancelReason("");
                                }}
                                className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded transition-all cursor-pointer"
                              >
                                <Trash2 size={16} />
                              </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: All EMI Records in MongoDB Table */}
        {activeTab === "all_records" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-100/80 text-slate-700 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Receipt No</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Site / Plot</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Installment #</th>
                  <th className="py-3 px-4">Mode / Ref</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAllPayments.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      No EMI payment records found in MongoDB matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredAllPayments.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#701a28]">
                        {p.receiptNo}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">
                        {fmtDate(p.paymentDate)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900 block">{p.plotNumber}</span>
                        <span className="text-[11px] text-slate-400">
                          {p.siteName} {p.sectorName ? `(${p.sectorName})` : ""}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800 block">
                          {p.customerName}
                        </span>
                        <span className="font-mono text-slate-400 text-[11px]">
                          {p.customerCode || "—"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {p.installmentNo ? `EMI #${p.installmentNo}` : p.paymentType || "EMI"}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold text-slate-800 block">{p.paymentMode}</span>
                        <span className="font-mono text-slate-400 text-[11px]">
                          {p.transactionRef || "—"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">
                        {fmtMoney(p.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            p.status === "Cancelled"
                              ? "bg-rose-100 text-rose-800 border border-rose-200"
                              : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            title="View Receipt"
                            onClick={() => setViewReceiptModal(p)}
                            className="p-1.5 text-slate-600 hover:text-[#701a28] hover:bg-slate-100 rounded transition-all cursor-pointer"
                          >
                            <Eye size={16} />
                          </button>
                          {p.status !== "Cancelled" && canPerform("editPayment") && (
                            <>
                              <button
                                type="button"
                                title="Edit Metadata"
                                onClick={() => openEditModal(p)}
                                className="p-1.5 text-slate-600 hover:text-sky-600 hover:bg-slate-100 rounded transition-all cursor-pointer"
                              >
                                <Edit size={16} />
                              </button>
                              {p.status !== "Rejected" && (
                              <button
                                type="button"
                                title="Cancel / Void Payment"
                                onClick={() => {
                                  setCancelModalPayment(p);
                                  setCancelReason("");
                                }}
                                className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded transition-all cursor-pointer"
                              >
                                <Trash2 size={16} />
                              </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal 1: View Printable Receipt ─────────────────────────────────── */}
      {viewReceiptModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full shadow-2xl overflow-hidden border border-slate-200 animate-scaleUp">
            {/* Modal Header */}
            <div className="bg-[#701a28] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText size={18} />
                <h3 className="font-bold text-base">EMI Payment Receipt</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewReceiptModal(null)}
                className="text-white/80 hover:text-white p-1 rounded hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            {/* Printable Receipt Body */}
            <div id="printable-emi-receipt" className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="border-b border-slate-200 pb-3 text-center">
                <h2 className="text-xl font-black text-[#701a28] uppercase tracking-wide">
                  AucTech Real Estate
                </h2>
                <p className="text-xs text-slate-500">Official EMI Payment Acknowledgement</p>
              </div>

              <div className="flex justify-between items-center text-xs text-slate-500 pt-1">
                <span>Receipt No: <strong className="text-slate-800">{viewReceiptModal.receiptNo}</strong></span>
                <span>Date: <strong className="text-slate-800">{fmtDate(viewReceiptModal.paymentDate)}</strong></span>
              </div>

              <div className="bg-slate-50 rounded-lg p-3.5 space-y-2 border border-slate-200/80">
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Name:</span>
                  <span className="font-bold text-slate-900">{viewReceiptModal.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Code:</span>
                  <span className="font-mono text-slate-700">{viewReceiptModal.customerCode || "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Site / Sector / Block:</span>
                  <span className="font-semibold text-slate-800">
                    {viewReceiptModal.siteName} &bull; {viewReceiptModal.sectorName || "—"} &bull; {viewReceiptModal.blockName || "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Plot Number:</span>
                  <span className="font-bold text-slate-900 text-sm">{viewReceiptModal.plotNumber}</span>
                </div>
                {viewReceiptModal.bookingNo && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Booking No:</span>
                    <span className="font-mono text-slate-700">{viewReceiptModal.bookingNo}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Installment Details:</span>
                  <span className="font-bold text-[#701a28]">
                    {viewReceiptModal.installmentNo ? `EMI #${viewReceiptModal.installmentNo}` : viewReceiptModal.paymentType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-semibold text-slate-800">{viewReceiptModal.paymentMode}</span>
                </div>
                {viewReceiptModal.bankName && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bank Name:</span>
                    <span className="font-semibold text-slate-800">{viewReceiptModal.bankName}</span>
                  </div>
                )}
                {viewReceiptModal.transactionRef && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transaction / Cheque Ref:</span>
                    <span className="font-mono text-slate-800">{viewReceiptModal.transactionRef}</span>
                  </div>
                )}
              </div>

              {/* Total Paid Highlighting */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 flex justify-between items-center">
                <span className="font-bold text-emerald-900 text-sm">Amount Paid:</span>
                <span className="font-extrabold text-emerald-700 text-lg">
                  {fmtMoney(viewReceiptModal.amount)}
                </span>
              </div>

              <div className="flex justify-between text-xs text-slate-500 px-1">
                <span>Total Paid So Far: {fmtMoney(viewReceiptModal.previouslyPaid + viewReceiptModal.amount)}</span>
                <span>Balance Remaining: {fmtMoney(viewReceiptModal.balanceRemaining)}</span>
              </div>

              {viewReceiptModal.remarks && (
                <div className="text-xs text-slate-500 italic pt-1">
                  Note: "{viewReceiptModal.remarks}"
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setViewReceiptModal(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#701a28] hover:bg-[#58141f] rounded-lg shadow-sm flex items-center gap-1.5"
              >
                <Printer size={15} />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal 2: Edit Payment Metadata ──────────────────────────────────── */}
      {editModalPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-200 animate-scaleUp">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                Edit Payment Metadata ({editModalPayment.receiptNo})
              </h3>
              <button
                type="button"
                onClick={() => setEditModalPayment(null)}
                className="text-white/80 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={editForm.paymentMode}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, paymentMode: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bank</label>
                <select
                  value={editForm.bankId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    const bObj = bankList.find((b) => b._id === bId || b.id === bId);
                    setEditForm((prev) => ({
                      ...prev,
                      bankId: bId,
                      bankName: bObj ? bObj.bankName || bObj.name : "",
                    }));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value="">Select Bank (Optional)</option>
                  {bankList.map((b) => (
                    <option key={b._id || b.id} value={b._id || b.id}>
                      {b.bankName || b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reference / Cheque No
                </label>
                <input
                  type="text"
                  value={editForm.transactionRef}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, transactionRef: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={editForm.remarks}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, remarks: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditModalPayment(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSaveEdit}
                className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                {actionLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal 3: Cancel / Void Payment ──────────────────────────────────── */}
      {cancelModalPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200 animate-scaleUp">
            <div className="bg-rose-700 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} />
                <h3 className="font-bold text-sm">Void EMI Payment</h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalPayment(null)}
                className="text-white/80 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <p className="text-slate-600">
                Are you sure you want to cancel payment receipt{" "}
                <strong className="text-slate-900">{cancelModalPayment.receiptNo}</strong> (₹{" "}
                {Number(cancelModalPayment.amount || 0).toLocaleString("en-IN")})?
              </p>
              <p className="text-xs text-rose-600 font-semibold bg-rose-50 p-2.5 rounded border border-rose-200">
                Cancelling this payment will safely reverse the paid balance on the booking.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Cancellation Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Explain why this payment is being voided..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
            </div>

            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelModalPayment(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg"
              >
                Keep Active
              </button>
              <button
                type="button"
                disabled={actionLoading || !cancelReason.trim()}
                onClick={handleConfirmCancel}
                className="px-5 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg disabled:opacity-50"
              >
                {actionLoading ? "Cancelling..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
