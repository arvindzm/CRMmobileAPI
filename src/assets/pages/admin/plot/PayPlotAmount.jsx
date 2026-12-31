import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  FileText,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Printer,
  Edit2,
  X,
  CreditCard,
  Building2,
  User,
  Calendar,
  Save,
  RotateCcw,
  Ban,
  Eye,
  Info,
  DollarSign,
  Landmark,
  FileSpreadsheet,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";

// ── Helpers ──────────────────────────────────────────────────────────────────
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

const PAYMENT_MODES = [
  "Cash",
  "Cheque",
  "Online",
  "NEFT/RTGS",
  "UPI",
  "Bank Transfer",
  "Demand Draft",
];

const PAYMENT_TYPES = [
  "Plot Allotment Amount",
  "Part Payment",
  "Installment / EMI",
  "Full Settlement",
  "Booking Amount",
  "Other",
];

export default function PayPlotAmount() {
  // ── 1. Cascading Search State (Matches the Reference Image) ─────────────────
  const [selectedSite, setSelectedSite] = useState("");
  const [selectedSector, setSelectedSector] = useState("");
  const [selectedBlock, setSelectedBlock] = useState("");
  const [plotNumber, setPlotNumber] = useState("");

  // Master Dropdown Options
  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);
  const [bankList, setBankList] = useState([]);
  const [customerList, setCustomerList] = useState([]);
  const [associateList, setAssociateList] = useState([]);

  // Fetch Status State
  const [fetchingPlot, setFetchingPlot] = useState(false);
  const [fetchStatus, setFetchStatus] = useState(null); // { type: 'not_found' | 'error' | 'success', message: '' }

  // ── 2. Fetched Plot & Booking Data from DB ──────────────────────────────────
  const [plotData, setPlotData] = useState(null);
  const [bookingData, setBookingData] = useState(null);
  const [financialSummary, setFinancialSummary] = useState(null);
  const [plotHistory, setPlotHistory] = useState([]);

  // ── 3. Payment Submission Form State ────────────────────────────────────────
  const [paymentForm, setPaymentForm] = useState({
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentType: "Plot Allotment Amount",
    amount: "",
    paymentMode: "Cash",
    bankId: "",
    bankName: "",
    transactionRef: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    customerName: "",
    customerCode: "",
    associateName: "",
    associateCode: "",
    remarks: "",
    sendSms: false,
  });

  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [submitFeedback, setSubmitFeedback] = useState(null);

  // ── 4. Global Database Payments Table & Tabs ────────────────────────────────
  const [activeTab, setActiveTab] = useState("all_payments"); // 'all_payments' | 'current_plot'
  const [allPayments, setAllPayments] = useState([]);
  const [loadingAllPayments, setLoadingAllPayments] = useState(false);
  const [paymentSearch, setPaymentSearch] = useState("");
  const [filterMode, setFilterMode] = useState("All");

  // ── 5. Modal States (View Receipt, Edit, Cancel) ────────────────────────────
  const [viewingPayment, setViewingPayment] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [cancellingPayment, setCancellingPayment] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  // ── Load Dropdown Masters on Component Mount ────────────────────────────────
  useEffect(() => {
    // 1. Load Locations (Sites, Sectors, Blocks)
    api
      .get("/plots/filters-meta")
      .then((res) => {
        if (res.data?.success) {
          const meta = res.data.filtersMeta || {};
          setSiteOptions(meta.sites || []);
          setSectorOptions(meta.sectors || []);
          setBlockOptions(meta.blocks || []);
        }
      })
      .catch((err) => console.error("Error loading plot filter meta:", err));

    // 2. Load Bank accounts
    api
      .get("/banks")
      .then((res) => {
        if (res.data?.success) {
          setBankList(res.data.banks || []);
        }
      })
      .catch((err) => console.error("Error loading banks:", err));

    // 3. Load Customers for fallback/lookup
    api
      .get("/customers")
      .then((res) => {
        if (res.data?.success) {
          setCustomerList(res.data.customers || []);
        }
      })
      .catch((err) => console.error("Error loading customers:", err));

    // 4. Load Associates
    api
      .get("/associates")
      .then((res) => {
        if (res.data?.success) {
          setAssociateList(res.data.associates || []);
        }
      })
      .catch((err) => console.error("Error loading associates:", err));

    // 5. Load All Plot Payments from MongoDB
    fetchAllPlotPayments();
  }, []);

  // ── Cascading Site Selection ────────────────────────────────────────────────
  const handleSiteChange = async (e) => {
    const siteVal = e.target.value;
    setSelectedSite(siteVal);
    setSelectedSector("");
    setSelectedBlock("");
    setPlotNumber("");
    setPlotData(null);
    setBookingData(null);
    setFinancialSummary(null);
    setFetchStatus(null);

    if (!siteVal) {
      setSectorOptions([]);
      setBlockOptions([]);
      return;
    }

    try {
      const res = await api.get(
        `/plots/filters-meta?site=${encodeURIComponent(siteVal)}`
      );
      if (res.data?.success) {
        setSectorOptions(res.data.filtersMeta?.sectors || []);
        setBlockOptions(res.data.filtersMeta?.blocks || []);
      }
    } catch (err) {
      console.error("Error fetching sectors for site:", err);
    }
  };

  // ── Cascading Sector Selection ──────────────────────────────────────────────
  const handleSectorChange = async (e) => {
    const sectorVal = e.target.value;
    setSelectedSector(sectorVal);
    setSelectedBlock("");
    setPlotData(null);
    setBookingData(null);
    setFinancialSummary(null);
    setFetchStatus(null);

    if (!sectorVal) return;

    try {
      let url = `/plots/filters-meta?site=${encodeURIComponent(selectedSite)}&sector=${encodeURIComponent(sectorVal)}`;
      const res = await api.get(url);
      if (res.data?.success) {
        setBlockOptions(res.data.filtersMeta?.blocks || []);
      }
    } catch (err) {
      console.error("Error fetching blocks for sector:", err);
    }
  };

  // ── Fetch Plot Details (Button Click) ───────────────────────────────────────
  const handleFetchPlotDetails = async (e) => {
    if (e) e.preventDefault();

    if (!selectedSite || !plotNumber.trim()) {
      setFetchStatus({
        type: "error",
        message: "Please select Site and enter Plot Number.",
      });
      return;
    }

    setFetchingPlot(true);
    setFetchStatus(null);
    setSubmitFeedback(null);

    try {
      let url = `/plot-payments/lookup?site=${encodeURIComponent(selectedSite)}&plotNumber=${encodeURIComponent(plotNumber.trim())}`;
      if (selectedSector) url += `&sector=${encodeURIComponent(selectedSector)}`;
      if (selectedBlock) url += `&block=${encodeURIComponent(selectedBlock)}`;

      const res = await api.get(url);

      if (res.data?.success) {
        const { plot, booking, summary, payments } = res.data;
        setPlotData(plot);
        setBookingData(booking);
        setFinancialSummary(summary);
        setPlotHistory(payments || []);
        setFetchStatus({
          type: "success",
          message: `Plot ${plot.plotNumber} found successfully!`,
        });

        // Pre-fill payment form with plot/booking customer and recommended allotment amount
        const defaultAmount =
          summary.allotmentAmount > 0
            ? summary.allotmentAmount
            : summary.balanceRemaining > 0
            ? summary.balanceRemaining
            : "";

        setPaymentForm((prev) => ({
          ...prev,
          amount: defaultAmount,
          customerName: booking?.customerName || prev.customerName || "",
          customerCode: booking?.customerCode || prev.customerCode || "",
          associateName: booking?.associateName || prev.associateName || "",
          associateCode: booking?.associateCode || prev.associateCode || "",
          paymentType:
            summary.totalPaidSoFar === 0
              ? "Plot Allotment Amount"
              : "Part Payment",
        }));
      }
    } catch (err) {
      setPlotData(null);
      setBookingData(null);
      setFinancialSummary(null);
      setPlotHistory([]);

      if (err?.response?.status === 404) {
        // Matches the exact text in reference image: "No record found !"
        setFetchStatus({
          type: "not_found",
          message: "No record found !",
        });
      } else {
        setFetchStatus({
          type: "error",
          message:
            err?.response?.data?.message ||
            "Unable to fetch plot details from database.",
        });
      }
    } finally {
      setFetchingPlot(false);
    }
  };

  // ── Fetch All Plot Payments from MongoDB ────────────────────────────────────
  const fetchAllPlotPayments = useCallback(async () => {
    setLoadingAllPayments(true);
    try {
      const res = await api.get("/plot-payments?limit=200");
      if (res.data?.success) {
        setAllPayments(res.data.payments || []);
      }
    } catch (err) {
      console.error("Error fetching all payments:", err);
    } finally {
      setLoadingAllPayments(false);
    }
  }, []);

  // ── Submit Payment Handler ──────────────────────────────────────────────────
  const handleSubmitPayment = async (e) => {
    e.preventDefault();

    if (!plotData) {
      setSubmitFeedback({
        type: "error",
        message: "Please fetch and verify a valid Plot before submitting payment.",
      });
      return;
    }

    const numAmount = Number(paymentForm.amount);
    if (!numAmount || isNaN(numAmount) || numAmount <= 0) {
      setSubmitFeedback({
        type: "error",
        message: "Please enter a valid payment amount greater than 0.",
      });
      return;
    }

    if (!paymentForm.customerName.trim()) {
      setSubmitFeedback({
        type: "error",
        message: "Customer Name is required.",
      });
      return;
    }

    setSubmittingPayment(true);
    setSubmitFeedback(null);

    try {
      const payload = {
        site: plotData.siteName,
        sector: plotData.sectorName,
        block: plotData.blockName,
        plotNumber: plotData.plotNumber,
        plotId: plotData.id,
        bookingId: bookingData?.id || null,
        customerCode: paymentForm.customerCode.trim(),
        customerName: paymentForm.customerName.trim(),
        associateCode: paymentForm.associateCode.trim(),
        associateName: paymentForm.associateName.trim(),
        amount: numAmount,
        paymentType: paymentForm.paymentType,
        paymentMode: paymentForm.paymentMode,
        bankId: paymentForm.bankId || null,
        bankName: paymentForm.bankName,
        transactionRef: paymentForm.transactionRef.trim(),
        transactionDate: paymentForm.transactionDate,
        paymentDate: paymentForm.paymentDate,
        remarks: paymentForm.remarks.trim(),
        sendSms: paymentForm.sendSms,
      };

      const res = await api.post("/plot-payments", payload);

      if (res.data?.success) {
        setSubmitFeedback({
          type: "success",
          message: `Payment of ${fmtMoney(numAmount)} recorded successfully! Receipt No: ${res.data.receiptNo}`,
        });

        // Automatically re-fetch plot details to refresh balance and payment ledger
        handleFetchPlotDetails();
        // Refresh all payments table
        fetchAllPlotPayments();
      }
    } catch (err) {
      setSubmitFeedback({
        type: "error",
        message:
          err?.response?.data?.message ||
          "Failed to record payment into database. Please try again.",
      });
    } finally {
      setSubmittingPayment(false);
    }
  };

  // ── Handle Edit Payment Submission ──────────────────────────────────────────
  const handleSaveEditPayment = async (e) => {
    e.preventDefault();
    if (!editingPayment) return;

    setActionLoading(true);
    try {
      const res = await api.put(`/plot-payments/${editingPayment._id}`, {
        paymentMode: editingPayment.paymentMode,
        bankName: editingPayment.bankName,
        bankId: editingPayment.bankId,
        transactionRef: editingPayment.transactionRef,
        transactionDate: editingPayment.transactionDate,
        paymentDate: editingPayment.paymentDate,
        remarks: editingPayment.remarks,
        sendSms: editingPayment.sendSms,
      });

      if (res.data?.success) {
        setEditingPayment(null);
        handleFetchPlotDetails();
        fetchAllPlotPayments();
      }
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to update payment details.");
    } finally {
      setActionLoading(false);
    }
  };

  // ── Handle Safe Cancel / Void Payment ───────────────────────────────────────
  const handleCancelPayment = async () => {
    if (!cancellingPayment) return;
    if (!cancelReason.trim()) {
      alert("Please enter a mandatory cancellation reason.");
      return;
    }

    setActionLoading(true);
    try {
      const res = await api.patch(
        `/plot-payments/${cancellingPayment._id}/cancel`,
        { reason: cancelReason.trim() }
      );

      if (res.data?.success) {
        setCancellingPayment(null);
        setCancelReason("");
        handleFetchPlotDetails();
        fetchAllPlotPayments();
      }
    } catch (err) {
      alert(err?.response?.data?.message || "Failed to cancel payment.");
    } finally {
      setActionLoading(false);
    }
  };

  // ── Filtered All Payments List ──────────────────────────────────────────────
  const displayedAllPayments = useMemo(() => {
    return allPayments.filter((p) => {
      const matchMode = filterMode === "All" || p.paymentMode === filterMode;
      if (!matchMode) return false;

      if (!paymentSearch.trim()) return true;
      const term = paymentSearch.toLowerCase();
      return (
        p.receiptNo?.toLowerCase().includes(term) ||
        p.plotNumber?.toLowerCase().includes(term) ||
        p.siteName?.toLowerCase().includes(term) ||
        p.customerName?.toLowerCase().includes(term) ||
        p.customerCode?.toLowerCase().includes(term) ||
        p.associateCode?.toLowerCase().includes(term) ||
        p.transactionRef?.toLowerCase().includes(term)
      );
    });
  }, [allPayments, paymentSearch, filterMode]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Plot Allotment
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Admin Dashboard → Plot Module → Pay Plot Amount / Allotment
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              fetchAllPlotPayments();
              if (selectedSite && plotNumber) handleFetchPlotDetails();
            }}
            className="px-3.5 py-2 text-sm font-medium bg-white text-slate-700 border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Refresh Data
          </button>
        </div>
      </div>

      {/* ── Section 1: Find Plot for Allotment (Matches Reference Image Exactly) ── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Maroon Header Banner */}
        <div className="bg-[#701a28] px-5 py-3.5 text-white flex items-center gap-2.5">
          <Search className="w-5 h-5 text-white/90" />
          <h2 className="text-base sm:text-lg font-semibold tracking-wide">
            Find Plot for Allotment
          </h2>
        </div>

        {/* Search Form Fields */}
        <form onSubmit={handleFetchPlotDetails} className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* 1. Select Site * */}
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Select Site <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedSite}
                onChange={handleSiteChange}
                required
                className="w-full h-11 px-3.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28] focus:border-transparent transition"
              >
                <option value="">Select Site</option>
                {siteOptions.map((site, i) => (
                  <option key={i} value={site}>
                    {site}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Select Sector * */}
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Select Sector <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedSector}
                onChange={handleSectorChange}
                className="w-full h-11 px-3.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28] focus:border-transparent transition"
              >
                <option value="">Select Sector</option>
                {sectorOptions.map((sector, i) => (
                  <option key={i} value={sector}>
                    {sector}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Select Block * */}
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Select Block <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedBlock}
                onChange={(e) => setSelectedBlock(e.target.value)}
                className="w-full h-11 px-3.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#701a28] focus:border-transparent transition"
              >
                <option value="">Select Block</option>
                {blockOptions.map((block, i) => (
                  <option key={i} value={block}>
                    {block}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Plot Number * */}
            <div>
              <label className="block text-sm font-medium text-slate-800 mb-1.5">
                Plot Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter Plot No"
                value={plotNumber}
                onChange={(e) => setPlotNumber(e.target.value)}
                required
                className="w-full h-11 px-3.5 text-sm rounded-lg border border-slate-300 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#701a28] focus:border-transparent transition"
              />
            </div>
          </div>

          {/* Button & Feedback Row */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={fetchingPlot}
              className="h-11 px-5 rounded-lg bg-[#701a28] hover:bg-[#5b1520] active:scale-[0.98] text-white font-medium text-sm flex items-center gap-2 shadow transition-all disabled:opacity-60"
            >
              {fetchingPlot ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Fetching...
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  Fetch Plot Details
                </>
              )}
            </button>

            {/* Feedback Message next to button */}
            {fetchStatus && (
              <div className="flex items-center gap-2 text-sm font-medium animate-fadeIn">
                {fetchStatus.type === "not_found" && (
                  <>
                    <Info className="w-4 h-4 text-sky-600 flex-shrink-0" />
                    <span className="text-slate-700">{fetchStatus.message}</span>
                  </>
                )}
                {fetchStatus.type === "error" && (
                  <>
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                    <span className="text-red-600">{fetchStatus.message}</span>
                  </>
                )}
                {fetchStatus.type === "success" && (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span className="text-emerald-700">{fetchStatus.message}</span>
                  </>
                )}
              </div>
            )}
          </div>
        </form>
      </div>

      {/* ── Section 2: Plot Specifications & Financial Overview (Shown when plot is fetched) ── */}
      {plotData && financialSummary && (
        <div className="space-y-6 animate-fadeIn">
          {/* KPI Financial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Plot Amount
              </span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {fmtMoney(financialSummary.totalPlotAmount)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                Basic + PLC Charges
              </span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Allotment Amount Required
              </span>
              <p className="text-2xl font-bold text-[#701a28] mt-1">
                {fmtMoney(financialSummary.allotmentAmount)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                {plotData.allotmentPercent}% of Plot Value
              </span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Paid So Far
              </span>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {fmtMoney(financialSummary.totalPaidSoFar)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                Booking + Previous payments
              </span>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Remaining Balance
              </span>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {fmtMoney(financialSummary.balanceRemaining)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                Outstanding dues
              </span>
            </div>
          </div>

          {/* Plot & Customer Detail Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Plot Details Card */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[#701a28]" />
                  <h3 className="font-semibold text-slate-900 text-base">
                    Plot Specifications
                  </h3>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    plotData.status === "Available"
                      ? "bg-emerald-100 text-emerald-800"
                      : plotData.status === "Booked"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {plotData.status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-sm">
                <div>
                  <span className="text-xs text-slate-400 block">Site / Project</span>
                  <span className="font-medium text-slate-800">{plotData.siteName}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Sector</span>
                  <span className="font-medium text-slate-800">{plotData.sectorName || "—"}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Block</span>
                  <span className="font-medium text-slate-800">{plotData.blockName || "—"}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Plot Number</span>
                  <span className="font-bold text-[#701a28]">{plotData.plotNumber}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Plot Size</span>
                  <span className="font-medium text-slate-800">{plotData.plotSize || "—"}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Area (Sq.Ft)</span>
                  <span className="font-medium text-slate-800">{plotData.areaSqFt} Sq.Ft</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Rate / Sq.Ft</span>
                  <span className="font-medium text-slate-800">{fmtMoney(plotData.plotRate)}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Basic Amount</span>
                  <span className="font-medium text-slate-800">{fmtMoney(plotData.basicAmount)}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">PLC Charges</span>
                  <span className="font-medium text-slate-800">{fmtMoney(plotData.totalPlcAmount)}</span>
                </div>
              </div>
            </div>

            {/* Customer & Booking Details Card */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5 text-[#701a28]" />
                  <h3 className="font-semibold text-slate-900 text-base">
                    Allotment / Customer Information
                  </h3>
                </div>
                {bookingData?.bookingNo && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800">
                    Booking: {bookingData.bookingNo}
                  </span>
                )}
              </div>

              {bookingData ? (
                <div className="grid grid-cols-2 gap-3.5 text-sm">
                  <div>
                    <span className="text-xs text-slate-400 block">Customer Name</span>
                    <span className="font-semibold text-slate-900">{bookingData.customerName}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Customer Code</span>
                    <span className="font-medium text-slate-800">{bookingData.customerCode || "—"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Associate Name</span>
                    <span className="font-medium text-slate-800">{bookingData.associateName || "—"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Associate Code</span>
                    <span className="font-medium text-slate-800">{bookingData.associateCode || "—"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Booking Date</span>
                    <span className="font-medium text-slate-800">{fmtDate(bookingData.bookingDate)}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Initial Mode</span>
                    <span className="font-medium text-slate-800">{bookingData.paymentMode}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                    This plot is currently <strong>Available</strong>. Enter or select customer details below to record an allotment payment directly.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Select Existing Customer
                      </label>
                      <select
                        onChange={(e) => {
                          const cust = customerList.find(
                            (c) => c.customerCode === e.target.value
                          );
                          if (cust) {
                            setPaymentForm((prev) => ({
                              ...prev,
                              customerCode: cust.customerCode,
                              customerName: `${cust.firstName || ""} ${cust.lastName || ""}`.trim(),
                              associateCode: cust.associateCode || prev.associateCode,
                              associateName: cust.associateName || prev.associateName,
                            }));
                          }
                        }}
                        className="w-full h-10 px-3 text-xs rounded-lg border border-slate-300"
                      >
                        <option value="">-- Choose Customer --</option>
                        {customerList.map((c) => (
                          <option key={c._id} value={c.customerCode}>
                            {c.customerCode} - {c.firstName} {c.lastName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Associate Code
                      </label>
                      <select
                        onChange={(e) => {
                          const asc = associateList.find(
                            (a) => a.associateCode === e.target.value
                          );
                          if (asc) {
                            setPaymentForm((prev) => ({
                              ...prev,
                              associateCode: asc.associateCode,
                              associateName: asc.fullName || asc.associateName || "",
                            }));
                          }
                        }}
                        className="w-full h-10 px-3 text-xs rounded-lg border border-slate-300"
                      >
                        <option value="">-- Choose Associate --</option>
                        {associateList.map((a) => (
                          <option key={a._id} value={a.associateCode}>
                            {a.associateCode} - {a.fullName || a.associateName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Section 3: Pay Plot Amount Form ── */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                <h3 className="font-semibold text-base tracking-wide">
                  Submit Plot Payment / Allotment Amount
                </h3>
              </div>
              <span className="text-xs text-slate-300">
                Plot: <strong>{plotData.plotNumber}</strong> ({plotData.siteName})
              </span>
            </div>

            <form onSubmit={handleSubmitPayment} className="p-5 sm:p-6 space-y-5">
              {submitFeedback && (
                <div
                  className={`p-4 rounded-lg flex items-center gap-3 text-sm ${
                    submitFeedback.type === "success"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-red-50 text-red-800 border border-red-200"
                  }`}
                >
                  {submitFeedback.type === "success" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  )}
                  <span>{submitFeedback.message}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Payment Date */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Payment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentForm.paymentDate}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, paymentDate: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>

                {/* 2. Payment Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Payment Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={paymentForm.paymentType}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, paymentType: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  >
                    {PAYMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3. Amount to Pay */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Amount to Pay (₹) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="Enter amount"
                    value={paymentForm.amount}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, amount: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm font-semibold text-slate-900 rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>

                {/* 4. Payment Mode */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Payment Mode <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={paymentForm.paymentMode}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, paymentMode: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5. Deposit To Bank */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Deposit To Bank
                  </label>
                  <select
                    value={paymentForm.bankId}
                    onChange={(e) => {
                      const b = bankList.find((x) => x._id === e.target.value);
                      setPaymentForm({
                        ...paymentForm,
                        bankId: e.target.value,
                        bankName: b?.bankName || b?.name || "",
                      });
                    }}
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  >
                    <option value="">-- Select Bank Account --</option>
                    {bankList.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.bankName || b.name} ({b.accountNumber ? `A/C: ...${String(b.accountNumber).slice(-4)}` : b.branch})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 6. Transaction Reference / Cheque No */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Ref / Cheque / UTR No
                  </label>
                  <input
                    type="text"
                    placeholder="Enter Ref / UTR / Cheque No"
                    value={paymentForm.transactionRef}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        transactionRef: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>

                {/* 7. Customer Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Customer Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Customer Name"
                    value={paymentForm.customerName}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        customerName: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>

                {/* 8. Customer Code */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Customer Code
                  </label>
                  <input
                    type="text"
                    placeholder="Customer ID / Code"
                    value={paymentForm.customerCode}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        customerCode: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>
              </div>

              {/* Remarks & SMS Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                    Remarks / Payment Notes
                  </label>
                  <input
                    type="text"
                    placeholder="Enter any payment remarks or notes..."
                    value={paymentForm.remarks}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, remarks: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-[#701a28] focus:border-transparent"
                  />
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="sendSms"
                    checked={paymentForm.sendSms}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, sendSms: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-[#701a28] focus:ring-[#701a28] border-slate-300"
                  />
                  <label htmlFor="sendSms" className="text-sm font-medium text-slate-700">
                    Send SMS / Receipt Notification
                  </label>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center gap-3 pt-3 border-t border-slate-100">
                {canPerform("collectPayment") && (
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="h-11 px-6 rounded-lg bg-[#701a28] hover:bg-[#5b1520] active:scale-[0.98] text-white font-medium text-sm flex items-center gap-2 shadow transition-all disabled:opacity-60"
                >
                  {submittingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving to Database...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Save Plot Payment
                    </>
                  )}
                </button>
                )}
                {!(canPerform("collectPayment")) && (
                  <p className="text-xs font-semibold text-slate-500">You can view payments but cannot collect them. The System Administrator can grant the Collect Payment permission.</p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPaymentForm({
                      paymentDate: new Date().toISOString().slice(0, 10),
                      paymentType: "Plot Allotment Amount",
                      amount: financialSummary?.allotmentAmount || "",
                      paymentMode: "Cash",
                      bankId: "",
                      bankName: "",
                      transactionRef: "",
                      transactionDate: new Date().toISOString().slice(0, 10),
                      customerName: bookingData?.customerName || "",
                      customerCode: bookingData?.customerCode || "",
                      associateName: bookingData?.associateName || "",
                      associateCode: bookingData?.associateCode || "",
                      remarks: "",
                      sendSms: false,
                    });
                    setSubmitFeedback(null);
                  }}
                  className="h-11 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition flex items-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Form
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Section 4: Payment Records Table from MongoDB ── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Table Tab Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-4 border-b md:border-b-0 border-slate-200 pb-2 md:pb-0">
            <button
              onClick={() => setActiveTab("all_payments")}
              className={`pb-2 px-1 text-sm font-semibold border-b-2 transition-colors ${
                activeTab === "all_payments"
                  ? "border-[#701a28] text-[#701a28]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              All Database Payments ({allPayments.length})
            </button>
            {plotData && (
              <button
                onClick={() => setActiveTab("current_plot")}
                className={`pb-2 px-1 text-sm font-semibold border-b-2 transition-colors ${
                  activeTab === "current_plot"
                    ? "border-[#701a28] text-[#701a28]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Current Plot History ({plotHistory.length})
              </button>
            )}
          </div>

          {/* Search & Mode Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search receipt, customer, plot..."
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-xs sm:text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#701a28]"
              />
            </div>

            <select
              value={filterMode}
              onChange={(e) => setFilterMode(e.target.value)}
              className="h-9 px-2.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white"
            >
              <option value="All">All Modes</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[11px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Receipt No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Site / Plot</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Type / Mode</th>
                <th className="px-4 py-3 text-right">Amount (₹)</th>
                <th className="px-4 py-3 text-right">Balance (₹)</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingAllPayments ? (
                <tr>
                  <td colSpan="9" className="text-center py-10 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#701a28]" />
                    Fetching payment records from MongoDB...
                  </td>
                </tr>
              ) : (activeTab === "all_payments" ? displayedAllPayments : plotHistory)
                  .length === 0 ? (
                <tr>
                  <td colSpan="9" className="text-center py-10 text-slate-500">
                    No payment records found in the database.
                  </td>
                </tr>
              ) : (
                (activeTab === "all_payments" ? displayedAllPayments : plotHistory).map(
                  (pay) => (
                    <tr
                      key={pay._id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {pay.receiptNo}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {fmtDate(pay.paymentDate)}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-[#701a28]">
                          {pay.plotNumber}
                        </span>
                        <span className="text-xs text-slate-500 block truncate max-w-[150px]">
                          {pay.siteName}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900 block">
                          {pay.customerName}
                        </span>
                        {pay.customerCode && (
                          <span className="text-xs text-slate-400">
                            {pay.customerCode}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium bg-slate-100 px-2 py-0.5 rounded text-slate-700 block w-max">
                          {pay.paymentType}
                        </span>
                        <span className="text-xs text-slate-500 mt-0.5 block">
                          {pay.paymentMode} {pay.bankName ? `(${pay.bankName})` : ""}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700 whitespace-nowrap">
                        {fmtMoney(pay.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700 whitespace-nowrap">
                        {fmtMoney(pay.balanceRemaining)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            pay.status === "Cancelled"
                              ? "bg-red-100 text-red-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {pay.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* View Receipt Button */}
                          <button
                            title="View Receipt"
                            onClick={() => setViewingPayment(pay)}
                            className="p-1.5 rounded-md hover:bg-slate-100 text-slate-600 transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Edit Button */}
                          {pay.status !== "Cancelled" && canPerform("editPayment") && (
                            <button
                              title="Edit Details"
                              onClick={() =>
                                setEditingPayment({
                                  ...pay,
                                  transactionDate: pay.transactionDate
                                    ? new Date(pay.transactionDate)
                                        .toISOString()
                                        .slice(0, 10)
                                    : "",
                                  paymentDate: pay.paymentDate
                                    ? new Date(pay.paymentDate)
                                        .toISOString()
                                        .slice(0, 10)
                                    : "",
                                })
                              }
                              className="p-1.5 rounded-md hover:bg-blue-50 text-blue-600 transition"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}

                          {/* Cancel Button (a rejected payment is already reversed) */}
                          {pay.status !== "Cancelled" && pay.status !== "Rejected" && canPerform("editPayment") && (
                            <button
                              title="Cancel / Void Payment"
                              onClick={() => {
                                setCancellingPayment(pay);
                                setCancelReason("");
                              }}
                              className="p-1.5 rounded-md hover:bg-red-50 text-red-600 transition"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal: View & Print Receipt ── */}
      {viewingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-6 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Payment Receipt
                </h3>
                <span className="text-xs font-mono text-slate-500">
                  Receipt No: {viewingPayment.receiptNo}
                </span>
              </div>
              <button
                onClick={() => setViewingPayment(null)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Receipt Paper Card */}
            <div
              id="printable-receipt"
              className="border border-slate-200 rounded-xl p-5 space-y-4 bg-slate-50/50 text-sm"
            >
              <div className="text-center pb-3 border-b border-dashed border-slate-300">
                <h4 className="text-lg font-bold text-[#701a28]">
                  AUCTECH INFRAPROJECTS PVT. LTD.
                </h4>
                <p className="text-xs text-slate-500">
                  Plot Allotment & Financial Payment Slip
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">Receipt No:</span>
                  <strong className="text-slate-800">{viewingPayment.receiptNo}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Date:</span>
                  <strong className="text-slate-800">{fmtDate(viewingPayment.paymentDate)}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Customer Name:</span>
                  <strong className="text-slate-900">{viewingPayment.customerName}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Customer Code:</span>
                  <strong className="text-slate-800">{viewingPayment.customerCode || "—"}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Plot Location:</span>
                  <strong className="text-slate-800">
                    Plot {viewingPayment.plotNumber}, {viewingPayment.siteName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Sector / Block:</span>
                  <strong className="text-slate-800">
                    {viewingPayment.sectorName || "—"} / {viewingPayment.blockName || "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment Type:</span>
                  <strong className="text-slate-800">{viewingPayment.paymentType}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment Mode:</span>
                  <strong className="text-slate-800">
                    {viewingPayment.paymentMode} {viewingPayment.bankName ? `(${viewingPayment.bankName})` : ""}
                  </strong>
                </div>
                {viewingPayment.transactionRef && (
                  <div className="col-span-2">
                    <span className="text-slate-400 block">Ref / Cheque / UTR:</span>
                    <strong className="text-slate-800">{viewingPayment.transactionRef}</strong>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-slate-300 pt-3 flex items-center justify-between">
                <span className="font-semibold text-slate-700">Amount Paid:</span>
                <span className="text-xl font-extrabold text-[#701a28]">
                  {fmtMoney(viewingPayment.amount)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Remaining Balance Due:</span>
                <span className="font-semibold text-slate-800">
                  {fmtMoney(viewingPayment.balanceRemaining)}
                </span>
              </div>

              {viewingPayment.remarks && (
                <div className="text-xs text-slate-500 pt-2 border-t border-slate-200">
                  <em>Remarks: {viewingPayment.remarks}</em>
                </div>
              )}
            </div>

            {/* Print & Close Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-[#701a28] hover:bg-[#5b1520] text-white rounded-lg text-sm font-medium flex items-center gap-2 shadow"
              >
                <Printer className="w-4 h-4" />
                Print Receipt
              </button>
              <button
                onClick={() => setViewingPayment(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: Edit Payment Details ── */}
      {editingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Edit Payment Metadata
              </h3>
              <button
                onClick={() => setEditingPayment(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPayment} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Receipt No (Locked)
                </label>
                <input
                  type="text"
                  disabled
                  value={editingPayment.receiptNo}
                  className="w-full h-10 px-3 bg-slate-100 text-slate-500 rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Amount Paid (₹) (Locked for Financial Audit)
                </label>
                <input
                  type="text"
                  disabled
                  value={fmtMoney(editingPayment.amount)}
                  className="w-full h-10 px-3 bg-slate-100 font-semibold text-slate-700 rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={editingPayment.paymentMode}
                    onChange={(e) =>
                      setEditingPayment({
                        ...editingPayment,
                        paymentMode: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={editingPayment.paymentDate}
                    onChange={(e) =>
                      setEditingPayment({
                        ...editingPayment,
                        paymentDate: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Deposit Bank
                </label>
                <select
                  value={editingPayment.bankId || ""}
                  onChange={(e) => {
                    const b = bankList.find((x) => x._id === e.target.value);
                    setEditingPayment({
                      ...editingPayment,
                      bankId: e.target.value,
                      bankName: b?.bankName || b?.name || "",
                    });
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                >
                  <option value="">-- No Bank Selected --</option>
                  {bankList.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.bankName || b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Transaction Ref / UTR
                </label>
                <input
                  type="text"
                  value={editingPayment.transactionRef || ""}
                  onChange={(e) =>
                    setEditingPayment({
                      ...editingPayment,
                      transactionRef: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Remarks / Notes
                </label>
                <textarea
                  rows="2"
                  value={editingPayment.remarks || ""}
                  onChange={(e) =>
                    setEditingPayment({
                      ...editingPayment,
                      remarks: e.target.value,
                    })
                  }
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingPayment(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 bg-[#701a28] hover:bg-[#5b1520] text-white rounded-lg font-medium shadow flex items-center gap-1.5"
                >
                  {actionLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Cancel Payment with Financial Audit Reversal ── */}
      {cancellingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Void / Cancel Payment
                </h3>
                <span className="text-xs text-slate-500">
                  Receipt: {cancellingPayment.receiptNo} ({fmtMoney(cancellingPayment.amount)})
                </span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              This action will mark the receipt as <strong>Cancelled</strong> and safely reverse the amount from the booking's paid total in MongoDB. Please provide a mandatory reason.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for Cancellation <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows="3"
                placeholder="E.g., Cheque bounced, entered duplicate entry by mistake, etc."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full p-2.5 text-xs sm:text-sm rounded-lg border border-slate-300 focus:ring-2 focus:ring-red-500 focus:border-transparent"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCancellingPayment(null);
                  setCancelReason("");
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs sm:text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                disabled={actionLoading || !cancelReason.trim()}
                onClick={handleCancelPayment}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs sm:text-sm font-medium shadow disabled:opacity-50 flex items-center gap-1.5"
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
