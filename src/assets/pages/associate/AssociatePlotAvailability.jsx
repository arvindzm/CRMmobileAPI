import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  LayoutGrid,
  RefreshCw,
  RotateCcw,
  MapPin,
  X,
  Clock,
  CheckCircle,
  XCircle,
  HelpCircle,
  Send,
  AlertTriangle,
  Timer,
  User,
  Phone,
  MessageSquare,
} from "lucide-react";
import api from "../../../services/api";

const STATUS_STYLE_MAP = {
  Available: {
    tile: "bg-emerald-50 border-emerald-400 text-emerald-900 hover:bg-emerald-100",
    dot: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    card: "border-emerald-200 bg-emerald-50/70 text-emerald-800",
    countText: "text-emerald-700",
  },
  Booked: {
    tile: "bg-rose-50 border-rose-400 text-rose-900 hover:bg-rose-100",
    dot: "bg-rose-500",
    badge: "bg-rose-100 text-rose-800 border-rose-300",
    card: "border-rose-200 bg-rose-50/70 text-rose-800",
    countText: "text-rose-700",
  },
  "On Hold": {
    tile: "bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100",
    dot: "bg-amber-500",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    card: "border-amber-200 bg-amber-50/70 text-amber-800",
    countText: "text-amber-700",
  },
  Registered: {
    tile: "bg-sky-50 border-sky-400 text-sky-900 hover:bg-sky-100",
    dot: "bg-sky-500",
    badge: "bg-sky-100 text-sky-800 border-sky-300",
    card: "border-sky-200 bg-sky-50/70 text-sky-800",
    countText: "text-sky-700",
  },
  Cancelled: {
    tile: "bg-slate-100 border-slate-400 text-slate-800 hover:bg-slate-200",
    dot: "bg-slate-600",
    badge: "bg-slate-200 text-slate-800 border-slate-300",
    card: "border-slate-200 bg-slate-100/80 text-slate-800",
    countText: "text-slate-700",
  },
};

const LEGEND_ITEMS = ["Available", "On Hold", "Booked", "Registered"];

// Helper to format remaining hold duration
function formatRemainingHoldTime(expiresAtStr) {
  if (!expiresAtStr) return null;
  const expiry = new Date(expiresAtStr);
  const now = new Date();
  const diffMs = expiry.getTime() - now.getTime();

  if (diffMs <= 0) {
    return { isExpired: true, text: "Hold Expired (Releasing...)" };
  }

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 0) {
    return { isExpired: false, text: `Expires in ${hours}h ${minutes}m` };
  }
  return { isExpired: false, text: `Expires in ${minutes}m` };
}

export default function AssociatePlotAvailability() {
  const [activeTab, setActiveTab] = useState("matrix"); // "matrix" | "requests"

  // Get current logged-in associate identity from storage
  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      return {};
    }
  }, []);

  const associateCode =
    storedUser.employeeCode || storedUser.loginId || "ASSOCIATE";
  const associateName = storedUser.name || "Associate";

  const [filters, setFilters] = useState({
    site: "",
    sector: "",
    block: "",
    status: "",
  });

  const [filtersMeta, setFiltersMeta] = useState({
    sites: [],
    sectors: [],
    blocks: [],
  });

  const [summary, setSummary] = useState({
    total: 0,
    available: 0,
    booked: 0,
    onHold: 0,
    registered: 0,
    cancelled: 0,
  });

  const [plots, setPlots] = useState([]);
  const [selectedPlot, setSelectedPlot] = useState(null);
  const [loading, setLoading] = useState(false);

  // My submitted plot approval requests state
  const [myRequests, setMyRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Modal State (Hold or Inquiry)
  // action can be: "Hold" | "Inquiry"
  const [modalData, setModalData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message }

  const fetchInventory = useCallback(async (activeFilters) => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      Object.entries(activeFilters).forEach(([key, value]) => {
        if (String(value || "").trim()) {
          query.append(key, String(value).trim());
        }
      });

      const res = await api.get(`/plots/inventory?${query.toString()}`);
      if (res.data?.success) {
        setPlots(Array.isArray(res.data.plots) ? res.data.plots : []);
        if (res.data.summary) {
          setSummary(res.data.summary);
        }
        if (res.data.filtersMeta) {
          setFiltersMeta({
            sites: res.data.filtersMeta.sites || [],
            sectors: res.data.filtersMeta.sectors || [],
            blocks: res.data.filtersMeta.blocks || [],
          });
        }
      } else {
        setPlots([]);
      }
    } catch (err) {
      console.error("Failed to fetch plot inventory:", err);
      setPlots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMyRequests = useCallback(async () => {
    try {
      setLoadingRequests(true);
      const res = await api.get("/plot-requests/my");
      if (res.data?.success && Array.isArray(res.data.requests)) {
        setMyRequests(res.data.requests);
      } else {
        setMyRequests([]);
      }
    } catch (err) {
      console.error("Failed to fetch my plot requests:", err);
      setMyRequests([]);
    } finally {
      setLoadingRequests(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory(filters);
  }, [filters, fetchInventory]);

  useEffect(() => {
    fetchMyRequests();
  }, [fetchMyRequests]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setSelectedPlot(null);
    setFilters((prev) => {
      if (name === "site") {
        return { ...prev, site: value, sector: "", block: "" };
      }
      if (name === "sector") {
        return { ...prev, sector: value, block: "" };
      }
      return { ...prev, [name]: value };
    });
  };

  const handleReset = () => {
    setSelectedPlot(null);
    setFilters({ site: "", sector: "", block: "", status: "" });
  };

  const toggleStatusFilter = (statusValue) => {
    setSelectedPlot(null);
    setFilters((prev) => ({
      ...prev,
      status: prev.status === statusValue ? "" : statusValue,
    }));
  };

  // Open either "Hold" or "Inquiry" modal
  const openActionModal = (actionType) => {
    if (!selectedPlot) return;
    if (actionType === "Hold" && selectedPlot.status !== "Available") return;

    setFeedback(null);
    setModalData({
      plot: selectedPlot,
      action: actionType, // "Hold" or "Inquiry"
      customerName: "",
      customerMobile: "",
      customerEmail: "",
      customerAddress: "",
      remarks: "",
    });
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!modalData) return;

    const trimmedName = modalData.customerName.trim();
    const cleanMobile = modalData.customerMobile.replace(/\D/g, "");

    if (!trimmedName) {
      setFeedback({ type: "error", message: "Client Name is required." });
      return;
    }
    if (cleanMobile.length < 10) {
      setFeedback({
        type: "error",
        message: "Please enter a valid 10-digit mobile number.",
      });
      return;
    }

    try {
      setSubmitting(true);
      setFeedback(null);

      const payload = {
        plotId: modalData.plot.id,
        requestedAction: modalData.action, // "Hold" or "Inquiry"
        customerName: trimmedName,
        customerMobile: cleanMobile,
        customerEmail: modalData.customerEmail.trim(),
        customerAddress: modalData.customerAddress.trim(),
        remarks: modalData.remarks.trim(),
      };

      const res = await api.post("/plot-requests", payload);

      if (res.data?.success) {
        const successMsg =
          modalData.action === "Hold"
            ? `Hold request for Plot #${modalData.plot.plotNumber} submitted for Admin approval! Plot remains Available until approved.`
            : `Inquiry for Plot #${modalData.plot.plotNumber} has been recorded successfully.`;

        setFeedback({
          type: "success",
          message: res.data.message || successMsg,
        });

        setTimeout(() => {
          setModalData(null);
          setFeedback(null);
        }, 1800);

        fetchInventory(filters);
        fetchMyRequests();
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to submit request.",
        });
      }
    } catch (err) {
      console.error("Submit request error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Network error while submitting plot request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const summaryCards = [
    {
      label: "Total",
      count: summary.total,
      statusFilter: "",
      style: "border-[#580816]/20 bg-[#580816]/5 text-[#580816]",
      countClass: "text-[#580816]",
    },
    {
      label: "Available",
      count: summary.available,
      statusFilter: "Available",
      style: STATUS_STYLE_MAP.Available.card,
      countClass: STATUS_STYLE_MAP.Available.countText,
    },
    {
      label: "Booked",
      count: summary.booked,
      statusFilter: "Booked",
      style: STATUS_STYLE_MAP.Booked.card,
      countClass: STATUS_STYLE_MAP.Booked.countText,
    },
    {
      label: "On Hold",
      count: summary.onHold,
      statusFilter: "On Hold",
      style: STATUS_STYLE_MAP["On Hold"].card,
      countClass: STATUS_STYLE_MAP["On Hold"].countText,
    },
    {
      label: "Registered",
      count: summary.registered,
      statusFilter: "Registered",
      style: STATUS_STYLE_MAP.Registered.card,
      countClass: STATUS_STYLE_MAP.Registered.countText,
    },
    {
      label: "Cancelled",
      count: summary.cancelled,
      statusFilter: "Cancelled",
      style: STATUS_STYLE_MAP.Cancelled.card,
      countClass: STATUS_STYLE_MAP.Cancelled.countText,
    },
  ];

  const pendingRequestsCount = myRequests.filter(
    (r) => r.status === "Pending" && r.requestedAction === "Hold"
  ).length;

  return (
    <div className="space-y-5">
      {/* Top Tab Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("matrix")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              activeTab === "matrix"
                ? "bg-[#580816] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Plot Inventory Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("requests");
              fetchMyRequests();
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer relative ${
              activeTab === "requests"
                ? "bg-[#580816] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>My Holds &amp; Inquiries</span>
            {pendingRequestsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-black bg-amber-400 text-amber-950">
                {pendingRequestsCount} Pending
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "matrix" ? (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
              <button
                type="button"
                onClick={() => fetchInventory(filters)}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#b88a38] hover:bg-[#a3782e] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Refresh Plots</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={fetchMyRequests}
              disabled={loadingRequests}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#b88a38] hover:bg-[#a3782e] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  loadingRequests ? "animate-spin" : ""
                }`}
              />
              <span>Refresh History</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === "matrix" && (
        <>
          {/* Header Card with Filters & Counters */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#580816] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 border-2 border-white/80 flex items-center justify-center shadow-xs shrink-0">
                  <span className="text-sm font-black tracking-tight text-white">
                    Ādi
                  </span>
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
                    <LayoutGrid className="w-5 h-5 text-amber-300 shrink-0" />
                    <span>Plot Inventory Matrix</span>
                  </h2>
                  <p className="text-sm text-white/85 mt-0.5 truncate">
                    Live plot availability, 48-hour hold reservations &amp; inquiries
                  </p>
                </div>
              </div>
            </div>

            {/* Filter Controls */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Select Site */}
                <div>
                  <label
                    htmlFor="plot-filter-site"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Select Site
                  </label>
                  <select
                    id="plot-filter-site"
                    name="site"
                    value={filters.site}
                    onChange={handleFilterChange}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  >
                    <option value="">Select Site</option>
                    {filtersMeta.sites.map((site) => (
                      <option key={site} value={site}>
                        {site}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Sector */}
                <div>
                  <label
                    htmlFor="plot-filter-sector"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Select Sector
                  </label>
                  <select
                    id="plot-filter-sector"
                    name="sector"
                    value={filters.sector}
                    onChange={handleFilterChange}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  >
                    <option value="">Select Sector</option>
                    {filtersMeta.sectors.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Block */}
                <div>
                  <label
                    htmlFor="plot-filter-block"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Select Block
                  </label>
                  <select
                    id="plot-filter-block"
                    name="block"
                    value={filters.block}
                    onChange={handleFilterChange}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  >
                    <option value="">Select Block</option>
                    {filtersMeta.blocks.map((blk) => (
                      <option key={blk} value={blk}>
                        {blk}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Plot Status */}
                <div>
                  <label
                    htmlFor="plot-filter-status"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Plot Status
                  </label>
                  <select
                    id="plot-filter-status"
                    name="status"
                    value={filters.status}
                    onChange={handleFilterChange}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  >
                    <option value="">All Plots</option>
                    <option value="Available">Available</option>
                    <option value="Booked">Booked</option>
                    <option value="On Hold">On Hold</option>
                    <option value="Registered">Registered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {/* 6 Summary Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {summaryCards.map((item) => {
                  const isSelected =
                    (item.statusFilter === "" && filters.status === "") ||
                    (item.statusFilter !== "" &&
                      filters.status === item.statusFilter);
                  return (
                    <button
                      key={item.label}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        item.statusFilter === ""
                          ? setFilters((prev) => ({ ...prev, status: "" }))
                          : toggleStatusFilter(item.statusFilter)
                      }
                      className={`rounded-xl border px-3 py-3 text-center transition-all cursor-pointer ${
                        item.style
                      } ${
                        isSelected
                          ? "ring-2 ring-offset-1 ring-[#580816]/40 shadow-xs"
                          : "hover:opacity-90"
                      }`}
                    >
                      <div
                        className={`text-2xl sm:text-3xl font-black leading-tight ${item.countClass}`}
                      >
                        {item.count}
                      </div>
                      <div className="text-xs sm:text-[13px] font-bold uppercase tracking-wider mt-1">
                        {item.label}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Color Legend Strip */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="plot-legend-row items-center">
                  {LEGEND_ITEMS.map((statusLabel) => {
                    const styleObj = STATUS_STYLE_MAP[statusLabel];
                    const isActive = filters.status === statusLabel;
                    return (
                      <button
                        key={statusLabel}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => toggleStatusFilter(statusLabel)}
                        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-sm font-bold transition-colors cursor-pointer ${
                          isActive
                            ? `${styleObj.badge} ring-2 ring-[#580816]/30`
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${styleObj.dot}`}
                        />
                        <span>{statusLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedPlot && (
                  <span className="text-sm font-semibold text-slate-600">
                    Selected: Plot #{selectedPlot.plotNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Selected Plot Detail & Action Banner */}
          {selectedPlot && (
            <div className="bg-white rounded-2xl border-2 border-[#b88a38]/60 shadow-md p-5 transition-all">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="p-3 rounded-xl bg-[#580816]/10 text-[#580816] shrink-0 mt-0.5">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                        Plot No. {selectedPlot.plotNumber}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-xs sm:text-sm font-black ${
                          (
                            STATUS_STYLE_MAP[selectedPlot.status] ||
                            STATUS_STYLE_MAP.Available
                          ).badge
                        }`}
                      >
                        {selectedPlot.status}
                      </span>

                      {/* If plot is On Hold, show 48-Hour timer badge */}
                      {selectedPlot.status === "On Hold" && selectedPlot.holdExpiresAt && (
                        (() => {
                          const timerInfo = formatRemainingHoldTime(selectedPlot.holdExpiresAt);
                          if (!timerInfo) return null;
                          return (
                            <span
                              className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-bold ${
                                timerInfo.isExpired
                                  ? "bg-slate-200 text-slate-800"
                                  : "bg-amber-100 text-amber-900 border border-amber-300"
                              }`}
                            >
                              <Timer className="w-3.5 h-3.5 text-amber-700 animate-spin" />
                              <span>{timerInfo.text}</span>
                            </span>
                          );
                        })()
                      )}
                    </div>

                    <p className="text-sm sm:text-base text-slate-700">
                      <span className="font-bold text-slate-900">Site:</span>{" "}
                      {selectedPlot.siteName}
                      {selectedPlot.sectorName
                        ? ` • Sector ${selectedPlot.sectorName}`
                        : ""}
                      {selectedPlot.blockName
                        ? ` • Block ${selectedPlot.blockName}`
                        : ""}
                      {selectedPlot.plotSize
                        ? ` • Size: ${selectedPlot.plotSize}`
                        : ""}
                      {selectedPlot.areaSqFt > 0
                        ? ` (${selectedPlot.areaSqFt} ${
                            selectedPlot.unit ||
                            selectedPlot.measurementUnit ||
                            "Sq/Ft"
                          })`
                        : ""}
                      {selectedPlot.facing
                        ? ` • Facing: ${selectedPlot.facing}`
                        : ""}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-600 pt-1">
                      {selectedPlot.plotRate > 0 && (
                        <span>
                          <strong className="text-slate-800">Rate:</strong> ₹
                          {Number(selectedPlot.plotRate).toLocaleString(
                            "en-IN"
                          )}
                          /
                          {selectedPlot.unit ||
                            selectedPlot.measurementUnit ||
                            "Sq/Ft"}
                        </span>
                      )}
                      {selectedPlot.totalAmount > 0 && (
                        <span>
                          <strong className="text-slate-800">
                            Total Value:
                          </strong>{" "}
                          <span className="font-black text-[#580816]">
                            ₹
                            {Number(selectedPlot.totalAmount).toLocaleString(
                              "en-IN"
                            )}
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Hold details if On Hold */}
                    {selectedPlot.status === "On Hold" && (
                      <div className="text-xs sm:text-sm text-slate-700 pt-1 space-y-0.5 bg-amber-50/60 p-2.5 rounded-lg border border-amber-200/60">
                        {selectedPlot.customerName && (
                          <div>
                            <strong className="text-slate-900">Client:</strong>{" "}
                            {selectedPlot.customerName}
                          </div>
                        )}
                        {selectedPlot.associateCode && (
                          <div>
                            <strong className="text-slate-900">Hold requested by Associate:</strong>{" "}
                            <span className="font-mono font-bold text-amber-900">
                              {selectedPlot.associateCode}
                            </span>
                          </div>
                        )}
                        {selectedPlot.holdExpiresAt && (
                          <div>
                            <strong className="text-slate-900">Hold Expiry (48h):</strong>{" "}
                            {new Date(selectedPlot.holdExpiresAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Booking details if Booked */}
                    {selectedPlot.status === "Booked" && (
                      <p className="text-sm text-slate-600 pt-1">
                        {selectedPlot.bookingNo && (
                          <>
                            <span className="font-bold text-slate-800">
                              Booking No:
                            </span>{" "}
                            <span className="font-mono font-bold text-rose-700">
                              {selectedPlot.bookingNo}
                            </span>{" "}
                          </>
                        )}
                        {selectedPlot.customerName && (
                          <>
                            <span className="font-bold text-slate-800">
                              Customer:
                            </span>{" "}
                            {selectedPlot.customerName}
                          </>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPlot(null)}
                  aria-label="Close plot details"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Associate Action Bar: ONLY 2 Actions (Hold & Inquiry) */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 p-3 rounded-xl">
                <div className="text-xs sm:text-sm text-slate-600 flex items-center gap-2">
                  {selectedPlot.status === "Available" ? (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-semibold text-slate-800">
                        Plot is Available.
                      </span>
                      <span className="text-slate-500 hidden sm:inline">
                        You can request a 48-Hour Hold (subject to Admin approval) or record an Inquiry.
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-slate-700">
                        Plot Status: {selectedPlot.status}.
                      </span>
                      <span className="text-slate-500 hidden sm:inline">
                        Hold request is disabled. You may still submit a client Inquiry.
                      </span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Action 1: Hold (only for Available plots) */}
                  {selectedPlot.status === "Available" && (
                    <button
                      type="button"
                      onClick={() => openActionModal("Hold")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer hover:shadow"
                      title="Request a 48-Hour Hold (Pending Admin Approval)"
                    >
                      <Clock className="w-4 h-4 text-amber-200" />
                      <span>Hold</span>
                    </button>
                  )}

                  {/* Action 2: Inquiry (available for any plot) */}
                  <button
                    type="button"
                    onClick={() => openActionModal("Inquiry")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#580816] hover:bg-[#430611] text-white text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer hover:shadow"
                    title="Record an Inquiry for this plot"
                  >
                    <HelpCircle className="w-4 h-4 text-amber-300" />
                    <span>Inquiry</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Plot Matrix Grid */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
            {loading ? (
              <div className="py-12 text-center text-sm sm:text-base text-slate-400">
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#580816]" />
                  Loading live plot inventory from database...
                </span>
              </div>
            ) : plots.length === 0 ? (
              <div className="py-12 text-center text-sm sm:text-base text-slate-400">
                No plots found matching the selected filters.
              </div>
            ) : (
              <div className="w-full grid grid-cols-[repeat(auto-fill,minmax(94px,1fr))] gap-2.5">
                {plots.map((plot) => {
                  const palette =
                    STATUS_STYLE_MAP[plot.status] || STATUS_STYLE_MAP.Available;
                  const isSelected = selectedPlot?.id === plot.id;

                  return (
                    <button
                      key={plot.id}
                      type="button"
                      onClick={() =>
                        setSelectedPlot((prev) =>
                          prev?.id === plot.id ? null : plot
                        )
                      }
                      title={`${plot.siteName} — Plot ${plot.plotNumber} (${plot.status})`}
                      className={`relative rounded-xl border-2 p-2.5 flex flex-col items-center justify-center min-h-[76px] transition-all cursor-pointer ${
                        palette.tile
                      } ${
                        isSelected
                          ? "ring-2 ring-offset-1 ring-[#580816] scale-[1.03]"
                          : ""
                      }`}
                    >
                      <span
                        className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${palette.dot}`}
                      />
                      <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                        Plot
                      </span>
                      <span className="text-base sm:text-lg font-black leading-tight mt-0.5">
                        {plot.plotNumber}
                      </span>
                      {plot.plotSize && (
                        <span className="text-xs font-semibold opacity-80 mt-0.5 truncate max-w-full">
                          {plot.plotSize}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Tab: My Holds & Inquiries */}
      {activeTab === "requests" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-[#580816] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-300" />
                <span>My Plot Holds &amp; Inquiries</span>
              </h2>
              <p className="text-sm text-white/85 mt-0.5">
                Track status of your 48-Hour Hold requests and client inquiries
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-white/10 text-white font-bold text-xs">
              Total Records: {myRequests.length}
            </span>
          </div>

          <div className="p-5 sm:p-6">
            {loadingRequests ? (
              <div className="py-12 text-center text-sm sm:text-base text-slate-400">
                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#580816]" />
                  Loading your records...
                </span>
              </div>
            ) : myRequests.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                You haven&apos;t submitted any hold requests or inquiries yet. Select a plot from the matrix to get started.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-700">
                  <thead className="bg-slate-50 text-slate-800 text-xs font-extrabold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Plot Details</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Client Information</th>
                      <th className="py-3 px-4">Submission Date</th>
                      <th className="py-3 px-4">Status &amp; 48-Hour Expiry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {myRequests.map((req) => {
                      const isHold = req.requestedAction === "Hold";
                      const isInquiry = req.requestedAction === "Inquiry";
                      const isPending = req.status === "Pending";
                      const isApproved = req.status === "Approved";
                      const isExpired = req.status === "Expired";
                      const isConverted = req.status === "ConvertedToBooking";
                      const isRejected = req.status === "Rejected";

                      const remaining = req.holdExpiresAt
                        ? formatRemainingHoldTime(req.holdExpiresAt)
                        : null;

                      return (
                        <tr key={req._id} className="hover:bg-slate-50/60">
                          <td className="py-3 px-4">
                            <div className="font-extrabold text-slate-900">
                              Plot #{req.plotNumber}
                            </div>
                            <div className="text-xs text-slate-500">
                              {req.siteName}
                              {req.sectorName ? ` • Sec ${req.sectorName}` : ""}
                              {req.blockName ? ` • Blk ${req.blockName}` : ""}
                            </div>
                            {req.plotSize && (
                              <div className="text-xs text-slate-500">
                                {req.plotSize} ({req.areaSqFt} {req.unit})
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            {isHold ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                <Clock className="w-3 h-3 text-amber-700" />
                                Hold Request
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
                                <HelpCircle className="w-3 h-3 text-sky-700" />
                                Inquiry
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-800">
                              {req.customerName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {req.customerMobile}
                            </div>
                            {req.remarks && (
                              <div className="text-xs text-slate-400 italic max-w-xs truncate" title={req.remarks}>
                                &quot;{req.remarks}&quot;
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 text-xs text-slate-600">
                            {new Date(req.createdAt).toLocaleString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>

                          <td className="py-3 px-4">
                            {isInquiry && (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                                <CheckCircle className="w-3.5 h-3.5 text-sky-600" />
                                Inquiry Recorded
                              </span>
                            )}

                            {isHold && isPending && (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                                <Clock className="w-3.5 h-3.5 text-amber-600 animate-spin" />
                                Pending Admin Approval
                              </span>
                            )}

                            {isHold && isApproved && (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                  Hold Active (48 Hours)
                                </span>
                                {remaining && !remaining.isExpired && (
                                  <div className="text-xs font-bold text-amber-800">
                                    {remaining.text}
                                  </div>
                                )}
                              </div>
                            )}

                            {isHold && isConverted && (
                              <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold">
                                  <CheckCircle className="w-3.5 h-3.5 text-purple-600" />
                                  Converted to Booking
                                </span>
                                {req.bookingNo && (
                                  <div className="text-xs font-mono font-bold text-slate-700 mt-1">
                                    Booking: {req.bookingNo}
                                  </div>
                                )}
                              </div>
                            )}

                            {isHold && isExpired && (
                              <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold">
                                  <Timer className="w-3.5 h-3.5 text-slate-500" />
                                  Expired (48h Passed)
                                </span>
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  Plot auto-released to Available
                                </div>
                              </div>
                            )}

                            {isHold && isRejected && (
                              <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold">
                                  <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                  Rejected
                                </span>
                                {req.rejectionReason && (
                                  <div className="text-xs text-rose-700 mt-1 max-w-xs">
                                    Reason: {req.rejectionReason}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Action Modal Dialog (Hold Request or Inquiry) */}
      {modalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="bg-[#580816] px-5 py-4 text-white flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                {modalData.action === "Hold" ? (
                  <Clock className="w-5 h-5 text-amber-300" />
                ) : (
                  <HelpCircle className="w-5 h-5 text-amber-300" />
                )}
                <h3 className="text-lg font-extrabold tracking-tight">
                  {modalData.action === "Hold"
                    ? `Request 48-Hour Hold: Plot #${modalData.plot.plotNumber}`
                    : `Plot Inquiry: Plot #${modalData.plot.plotNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalData(null)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
              {/* Plot & Associate Auto-Filled Read-Only Card */}
              <div className="bg-amber-50/70 border border-amber-200/90 rounded-xl p-3.5 text-xs sm:text-sm text-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-base text-[#580816]">
                    Plot No. {modalData.plot.plotNumber}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs">
                    {modalData.action === "Hold" ? "48-Hour Hold Request" : "Inquiry"}
                  </span>
                </div>
                <div className="text-slate-600">
                  Site: <strong className="text-slate-800">{modalData.plot.siteName}</strong>
                  {modalData.plot.sectorName ? ` • Sector: ${modalData.plot.sectorName}` : ""}
                  {modalData.plot.blockName ? ` • Block: ${modalData.plot.blockName}` : ""}
                </div>

                {/* Read-Only Associate ID field */}
                <div className="pt-1 border-t border-amber-200/60 text-slate-700 flex items-center justify-between">
                  <span>
                    Associate ID:{" "}
                    <strong className="font-mono text-[#580816]">
                      {associateCode}
                    </strong>{" "}
                    ({associateName})
                  </span>
                  <span className="text-[11px] text-slate-500 font-semibold">(Verified Authenticated User)</span>
                </div>
              </div>

              {/* Informative Guidance Notice */}
              {modalData.action === "Hold" ? (
                <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-950">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Hold Rules:</strong> Plot will remain Available until Admin approves your request. Once approved, the plot will be placed <strong>On Hold for 48 hours</strong>. If booking payment is not completed within 48 hours, the hold will automatically expire and release the plot.
                  </span>
                </div>
              ) : (
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl flex items-start gap-2.5 text-xs text-sky-950">
                  <HelpCircle className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Inquiry Rules:</strong> Submitting an inquiry saves client interest in MongoDB without altering the plot status. The plot remains Available for other transactions.
                  </span>
                </div>
              )}

              {/* Feedback Alert */}
              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                    feedback.type === "success"
                      ? "bg-emerald-50 text-emerald-900 border border-emerald-300"
                      : "bg-rose-50 text-rose-900 border border-rose-300"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {/* Input Fields */}
              <div className="space-y-3">
                {/* Associate ID (Read Only display input) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Associate ID (Read Only)
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      readOnly
                      value={`${associateCode} - ${associateName}`}
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-100 border border-slate-300 text-sm font-semibold text-slate-700 cursor-not-allowed select-none"
                    />
                  </div>
                </div>

                {/* Client Name (Required) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Client Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter full name of client"
                    value={modalData.customerName}
                    onChange={(e) =>
                      setModalData({
                        ...modalData,
                        customerName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  />
                </div>

                {/* Client Mobile Number (Required) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Client Mobile Number <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={modalData.customerMobile}
                      onChange={(e) =>
                        setModalData({
                          ...modalData,
                          customerMobile: e.target.value.replace(/\D/g, "").slice(0, 10),
                        })
                      }
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                    />
                  </div>
                </div>

                {/* Remark (Optional) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Remark (Optional)
                  </label>
                  <div className="relative">
                    <textarea
                      rows={2}
                      placeholder={
                        modalData.action === "Hold"
                          ? "Reason or client requirement for holding plot..."
                          : "Inquiry questions or notes..."
                      }
                      value={modalData.remarks}
                      onChange={(e) =>
                        setModalData({ ...modalData, remarks: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                    />
                  </div>
                </div>
              </div>

              {/* Modal Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalData(null)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-lg text-white text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60 ${
                    modalData.action === "Hold"
                      ? "bg-amber-600 hover:bg-amber-700"
                      : "bg-[#580816] hover:bg-[#430611]"
                  }`}
                >
                  {submitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>
                        {modalData.action === "Hold"
                          ? "Submit Hold Request"
                          : "Save Inquiry"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
