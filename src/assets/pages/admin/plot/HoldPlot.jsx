import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Clock,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  BookmarkCheck,
  X,
  XCircle,
  Timer,
  Building2,
  FileText,
  Printer,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";

function getTodayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

function getPlus48hDateStr(fromStr) {
  const base = fromStr ? new Date(fromStr) : new Date();
  if (isNaN(base.getTime())) return getTodayDateStr();
  return new Date(base.getTime() + 48 * 60 * 60 * 1000).toISOString().slice(0, 10);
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

  if (days > 0) {
    return { isExpired: false, text: `${days}d ${hours}h left` };
  }
  if (hours > 0) {
    return { isExpired: false, text: `${hours}h ${minutes}m left` };
  }
  return { isExpired: false, text: `${minutes}m left` };
}

export default function HoldPlot({ listOnly = false }) {
  // ── Location Selection State (Card 1) ─────────────────────────────────────
  const [site, setSite] = useState("");
  const [sector, setSector] = useState("");
  const [block, setBlock] = useState("");
  const [plotNumber, setPlotNumber] = useState("");

  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);

  // Live plot lookup feedback
  const [plotLookupLoading, setPlotLookupLoading] = useState(false);
  const [lookedUpPlot, setLookedUpPlot] = useState(null);
  const [plotLookupError, setPlotLookupError] = useState("");

  // ── Hold Duration & Customer Info State (Card 2) ──────────────────────────
  const [holdAmount, setHoldAmount] = useState("");
  const [holdFromDate, setHoldFromDate] = useState(getTodayDateStr());
  const [holdToDate, setHoldToDate] = useState(getPlus48hDateStr(getTodayDateStr()));
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [internalRemark, setInternalRemark] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // ── Hold Records List State (Card 3) ──────────────────────────────────────
  const [holdRecords, setHoldRecords] = useState([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [actionBusyId, setActionBusyId] = useState(null);

  // Convert-to-Booking modal state
  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState({
    netAmount: "",
    totalPaid: "",
    paymentMode: "Cash",
    transactionRef: "",
    remarks: "",
  });

  // View Receipt / Details modal
  const [viewHold, setViewHold] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Fetch Filter Metadata (Sites / Sectors / Blocks) ──────────────────────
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

  // ── Fetch Existing Hold Records ───────────────────────────────────────────
  const fetchHoldRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const params = {};
      if (statusFilter && statusFilter !== "all") {
        params.status = statusFilter;
      }
      if (searchTerm.trim()) {
        params.search = searchTerm.trim();
      }
      const res = await api.get("/plot-requests", { params });
      if (res.data?.success) {
        setHoldRecords(Array.isArray(res.data.requests) ? res.data.requests : []);
      } else {
        setHoldRecords([]);
      }
    } catch (err) {
      console.error("Failed to fetch hold records:", err);
      showToast("error", err.response?.data?.message || "Failed to load hold records");
    } finally {
      setRecordsLoading(false);
    }
  }, [statusFilter, searchTerm, showToast]);

  useEffect(() => {
    if (!listOnly) {
      fetchLocationMeta();
    }
    fetchHoldRecords();
  }, [listOnly, fetchLocationMeta, fetchHoldRecords]);

  // ── Live Plot Lookup when Site + Plot Number are entered ──────────────────
  useEffect(() => {
    if (listOnly) return;
    if (!site.trim() || !plotNumber.trim()) {
      setLookedUpPlot(null);
      setPlotLookupError("");
      return;
    }

    const timer = setTimeout(async () => {
      setPlotLookupLoading(true);
      setPlotLookupError("");
      try {
        const res = await api.get("/plot-requests/lookup-plot", {
          params: {
            site: site.trim(),
            sector: sector.trim(),
            block: block.trim(),
            plotNumber: plotNumber.trim(),
          },
        });
        if (res.data?.success && res.data.plot) {
          setLookedUpPlot({
            ...res.data.plot,
            activeHold: res.data.activeHold || null,
            pendingHolds: res.data.pendingHolds || 0,
          });
          setPlotLookupError("");
        } else {
          setLookedUpPlot(null);
          setPlotLookupError("Plot not found in inventory.");
        }
      } catch (err) {
        setLookedUpPlot(null);
        setPlotLookupError(err.response?.data?.message || "Plot not found in inventory.");
      } finally {
        setPlotLookupLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [listOnly, site, sector, block, plotNumber]);

  const handleSiteChange = (e) => {
    const val = e.target.value;
    setSite(val);
    setSector("");
    setBlock("");
    setLookedUpPlot(null);
    setPlotLookupError("");
    fetchLocationMeta(val, "");
  };

  const handleSectorChange = (e) => {
    const val = e.target.value;
    setSector(val);
    setBlock("");
    setLookedUpPlot(null);
    setPlotLookupError("");
    fetchLocationMeta(site, val);
  };

  const handleBlockChange = (e) => {
    setBlock(e.target.value);
    setLookedUpPlot(null);
    setPlotLookupError("");
  };

  const handleFromDateChange = (e) => {
    const newFrom = e.target.value;
    setHoldFromDate(newFrom);
    if (!holdToDate || holdToDate < newFrom) {
      setHoldToDate(getPlus48hDateStr(newFrom));
    }
  };

  const handleResetForm = () => {
    setSite("");
    setSector("");
    setBlock("");
    setPlotNumber("");
    setLookedUpPlot(null);
    setPlotLookupError("");
    setHoldAmount("");
    const today = getTodayDateStr();
    setHoldFromDate(today);
    setHoldToDate(getPlus48hDateStr(today));
    setCustomerName("");
    setCustomerMobile("");
    setInternalRemark("");
    fetchLocationMeta("", "");
  };

  // ── Submit Direct Hold Plot ───────────────────────────────────────────────
  const handleConfirmHold = async (e) => {
    e.preventDefault();

    if (!site.trim()) {
      showToast("error", "Please select a Site.");
      return;
    }
    if (sectorOptions.length > 0 && !sector.trim()) {
      showToast("error", "Please select a Sector.");
      return;
    }
    if (blockOptions.length > 0 && !block.trim()) {
      showToast("error", "Please select a Block.");
      return;
    }
    if (!plotNumber.trim()) {
      showToast("error", "Please enter Plot Number.");
      return;
    }
    if (holdAmount === "" || Number(holdAmount) < 0 || isNaN(Number(holdAmount))) {
      showToast("error", "Please enter a valid Hold Amount (0 or greater).");
      return;
    }
    if (!holdFromDate || !holdToDate) {
      showToast("error", "Please enter Hold From Date and Hold To Date.");
      return;
    }
    if (holdToDate < holdFromDate) {
      showToast("error", "Hold To Date cannot be earlier than Hold From Date.");
      return;
    }
    if (!customerName.trim()) {
      showToast("error", "Please enter Customer Name.");
      return;
    }
    const cleanMob = customerMobile.replace(/\D/g, "");
    if (cleanMob.length !== 10) {
      showToast("error", "Please enter a valid 10-digit Mobile Number.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        site: site.trim(),
        sector: sector.trim(),
        block: block.trim(),
        plotNumber: plotNumber.trim(),
        holdAmount: Number(holdAmount),
        holdFromDate,
        holdToDate,
        customerName: customerName.trim(),
        customerMobile: cleanMob,
        remarks: internalRemark.trim(),
      };

      const res = await api.post("/plot-requests/admin-hold", payload);
      if (res.data?.success) {
        showToast("success", res.data.message || "Plot placed On Hold successfully.");
        handleResetForm();
        fetchHoldRecords();
      } else {
        showToast("error", res.data?.message || "Failed to place plot on hold.");
      }
    } catch (err) {
      console.error("Confirm Hold Error:", err);
      showToast("error", err.response?.data?.message || "Failed to confirm hold plot.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Hold Actions (Release / Approve / Reject / Convert to Booking) ────────
  const handleReleaseHold = async (rec) => {
    setActionBusyId(rec._id);
    try {
      const res = await api.put(`/plot-requests/${rec._id}/release`, {
        reason: "Released manually from Hold Plot Management",
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold released; plot is now Available.");
        fetchHoldRecords();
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
        showToast("success", res.data.message || "Plot approved and booked.");
        fetchHoldRecords();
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
        rejectionReason: "Declined by Admin in Hold Plot Management.",
      });
      if (res.data?.success) {
        showToast("success", res.data.message || "Hold request rejected.");
        fetchHoldRecords();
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
        fetchHoldRecords();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to convert hold to booking.");
    } finally {
      setActionBusyId(null);
    }
  };

  // Summary counts
  const summaryCounts = useMemo(() => {
    const active = holdRecords.filter((r) => r.status === "Approved").length;
    const pending = holdRecords.filter((r) => r.status === "Pending").length;
    const expiredOrReleased = holdRecords.filter(
      (r) => r.status === "Expired" || r.status === "Released"
    ).length;
    return { total: holdRecords.length, active, pending, expiredOrReleased };
  }, [holdRecords]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
            {listOnly ? "Plot Hold List" : "Hold Plot Management"}
          </h1>
        </div>
        {!listOnly && (
          <button
            type="button"
            onClick={handleResetForm}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 px-3.5 py-2 rounded-lg shadow-sm hover:bg-slate-50 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>
        )}
      </div>

      {/* ── FORM SECTION (Hidden when rendered strictly as PlotHoldList) ────── */}
      {!listOnly && (
        <form onSubmit={handleConfirmHold} className="space-y-6">
          {/* ── CARD 1: Select Plot to Hold (Dark Red Banner #701a28) ────────── */}
          <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
            <div className="bg-[#701a28] px-6 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-white font-semibold text-base sm:text-lg">
                <Search className="w-5 h-5 text-white/90" />
                <span>Select Plot to Hold</span>
              </div>
              {plotLookupLoading && (
                <div className="flex items-center gap-1.5 text-xs text-white/80">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Checking availability...</span>
                </div>
              )}
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Select Site * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Select Site <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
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

                {/* Select Sector * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Select Sector <span className="text-red-500">*</span>
                  </label>
                  <select
                    required={sectorOptions.length > 0}
                    value={sector}
                    onChange={handleSectorChange}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
                  >
                    <option value="">
                      {sectorOptions.length === 0 && site ? "No Sector" : "Select Sector"}
                    </option>
                    {sectorOptions.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Block * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Select Block <span className="text-red-500">*</span>
                  </label>
                  <select
                    required={blockOptions.length > 0}
                    value={block}
                    onChange={handleBlockChange}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white text-slate-700"
                  >
                    <option value="">
                      {blockOptions.length === 0 && site ? "No Block" : "Select Block"}
                    </option>
                    {blockOptions.map((blk) => (
                      <option key={blk} value={blk}>
                        {blk}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Plot Number * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Plot Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ENTER PLOT NO"
                    value={plotNumber}
                    onChange={(e) => setPlotNumber(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] transition bg-white placeholder-slate-400 uppercase"
                  />
                </div>
              </div>

              {/* Live Plot Availability Strip */}
              {(lookedUpPlot || plotLookupError) && (
                <div className="mt-4 pt-3 border-t border-slate-100">
                  {plotLookupError ? (
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 px-3.5 py-2 rounded-lg">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{plotLookupError}</span>
                    </div>
                  ) : (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs ${
                        lookedUpPlot.status === "Available"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold">
                          Plot #{lookedUpPlot.plotNumber} ({lookedUpPlot.siteName}
                          {lookedUpPlot.sectorName ? ` / ${lookedUpPlot.sectorName}` : ""}
                          {lookedUpPlot.blockName ? ` / ${lookedUpPlot.blockName}` : ""})
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${
                            lookedUpPlot.status === "Available"
                              ? "bg-emerald-600 text-white"
                              : "bg-amber-600 text-white"
                          }`}
                        >
                          {lookedUpPlot.status}
                        </span>
                        {lookedUpPlot.plotSize && (
                          <span className="text-slate-600">Size: {lookedUpPlot.plotSize}</span>
                        )}
                        {lookedUpPlot.totalAmount > 0 && (
                          <span className="font-semibold">
                            Plot Value: {fmtMoney(lookedUpPlot.totalAmount)}
                          </span>
                        )}
                      </div>
                      {lookedUpPlot.status !== "Available" && (
                        <span className="font-semibold text-red-700">
                          {lookedUpPlot.activeHold
                            ? `Already held for ${lookedUpPlot.activeHold.customerName} until ${fmtDate(
                                lookedUpPlot.activeHold.holdExpiresAt
                              )}`
                            : `Cannot hold plot with status "${lookedUpPlot.status}"`}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── CARD 2: Hold Duration & Customer Information (Gold Banner) ───── */}
          <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
            <div className="bg-[#c59a3f] px-6 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-white font-bold text-base sm:text-lg">
                <Clock className="w-5 h-5 text-white/95" />
                <span>Hold Duration & Customer Information</span>
              </div>
              <span className="text-[11px] font-medium text-white/90 bg-black/15 px-2.5 py-1 rounded">
                Standard 48-hour auto-expiry rule active
              </span>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Hold Amount * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Hold Amount <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={holdAmount}
                    onChange={(e) => setHoldAmount(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white placeholder-slate-400"
                  />
                </div>

                {/* Hold From Date * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Hold From Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={holdFromDate}
                    onChange={handleFromDateChange}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white text-slate-700"
                  />
                </div>

                {/* Hold To Date * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Hold To Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={holdFromDate}
                    value={holdToDate}
                    onChange={(e) => setHoldToDate(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white text-slate-700"
                  />
                </div>

                {/* Customer Name * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Customer Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter Full Name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white placeholder-slate-400"
                  />
                </div>

                {/* Mobile Number * */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="10 Digit Mobile"
                    value={customerMobile}
                    onChange={(e) =>
                      setCustomerMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white placeholder-slate-400"
                  />
                </div>

                {/* Internal Remark (spans 2 columns on desktop) */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 tracking-wide mb-1.5">
                    Internal Remark
                  </label>
                  <input
                    type="text"
                    placeholder="Enter any notes..."
                    value={internalRemark}
                    onChange={(e) => setInternalRemark(e.target.value)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] transition bg-white placeholder-slate-400"
                  />
                </div>

                {/* Confirm Hold Plot Button */}
                <div className="flex items-end">
                  {canPerform("createHold") && (
                  <button
                    type="submit"
                    disabled={submitting || (lookedUpPlot && lookedUpPlot.status !== "Available")}
                    className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg flex items-center justify-center gap-2 transition duration-200 shadow-md active:scale-95 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    <span>Confirm Hold Plot</span>
                  </button>
                  )}
                  {!(canPerform("createHold")) && (
                    <p className="text-xs font-semibold text-slate-500">You can view holds but cannot create one. The System Administrator can grant the Create Hold permission.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ── CARD 3: Live Hold Records & Associate Requests Registry ────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 bg-slate-800 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookmarkCheck className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-bold text-base">Hold Plot Records & Requests</h2>
              <p className="text-[11px] text-slate-300">
                Active: {summaryCounts.active} | Pending Requests: {summaryCounts.pending} |
                Expired/Released: {summaryCounts.expiredOrReleased}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchHoldRecords}
            disabled={recordsLoading}
            className="self-start sm:self-auto text-xs bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition"
          >
            {recordsLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {/* Search & Status Filter Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-slate-50/50">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "all", label: "All Holds" },
              { key: "Approved", label: "Active On Hold" },
              { key: "Pending", label: "Pending Approval" },
              { key: "Inquiry", label: "Inquiries" },
              { key: "ConvertedToBooking", label: "Booked" },
              { key: "Released", label: "Released" },
              { key: "Expired", label: "Expired" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  statusFilter === tab.key
                    ? "bg-[#701a28] text-white shadow-sm"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search plot, customer, mobile..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 bg-white"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[950px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Plot Details</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Hold Amount</th>
                <th className="px-4 py-3">Hold Duration / Expiry</th>
                <th className="px-4 py-3">Source / By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recordsLoading ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#701a28]" />
                    <span>Loading hold records from MongoDB...</span>
                  </td>
                </tr>
              ) : holdRecords.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No hold plot records found.
                  </td>
                </tr>
              ) : (
                holdRecords.map((rec, index) => {
                  const timer =
                    rec.status === "Approved" && rec.holdExpiresAt
                      ? formatRemainingHoldTime(rec.holdExpiresAt)
                      : null;
                  const amt = rec.holdAmount || rec.bookingAmount || 0;
                  const isBusy = actionBusyId === rec._id;

                  return (
                    <tr key={rec._id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{index + 1}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[#701a28]">
                          {rec.siteName} — Plot #{rec.plotNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rec.sectorName ? `Sec: ${rec.sectorName}` : "No Sector"}
                          {rec.blockName ? ` | Blk: ${rec.blockName}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{rec.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {rec.customerMobile}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-slate-800">
                        {fmtMoney(amt)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-[11px] text-slate-600">
                          {rec.holdFromDate || rec.holdStartAt
                            ? `${fmtDate(rec.holdFromDate || rec.holdStartAt)} → ${fmtDate(
                                rec.holdToDate || rec.holdExpiresAt
                              )}`
                            : `Requested: ${fmtDate(rec.createdAt)}`}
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
                        <div className="font-medium text-slate-800">
                          {rec.holdSource === "AdminDirect" ? "Admin Direct" : rec.associateName}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {rec.associateCode}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                            rec.status === "Approved"
                              ? "bg-amber-100 text-amber-800 border border-amber-300"
                              : rec.status === "Pending"
                              ? "bg-blue-100 text-blue-800 border border-blue-200"
                              : rec.status === "ConvertedToBooking"
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              : rec.status === "Released"
                              ? "bg-slate-100 text-slate-700 border border-slate-300"
                              : "bg-red-100 text-red-700 border border-red-200"
                          }`}
                        >
                          {rec.status === "Approved"
                            ? "On Hold"
                            : rec.status === "ConvertedToBooking"
                            ? "Booked"
                            : rec.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {(rec.status === "Pending" || rec.status === "Inquiry") && (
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
                                Convert to Book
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
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[11px] font-semibold transition"
                          >
                            View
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
                  <span className="text-slate-400 block">Hold Window</span>
                  <span>
                    {fmtDate(viewHold.holdFromDate || viewHold.holdStartAt)} →{" "}
                    {fmtDate(viewHold.holdToDate || viewHold.holdExpiresAt)}
                  </span>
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
