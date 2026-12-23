import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  MapPin,
  CreditCard,
  FileText,
  Grid3X3,
  Headphones,
  LogOut,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Menu,
  X,
  Search,
  ChevronRight,
  Maximize2,
  Tag,
  Compass,
  Send,
  Lock,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Layers,
  Grid2X2,
  Phone,
  Mail,
  MessageCircle,
  UserCheck,
} from "lucide-react";
import adiShaktiLogo from "../../adi-shakti-logo.png";
import api, { API_ORIGIN } from "../../../services/api";
import CustomerLetterPreviewModal from "./CustomerLetterPreviewModal";

const NAV_ITEMS = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "my_plot", label: "My Plot", icon: MapPin },
  { key: "payments", label: "Payment Centre", icon: CreditCard },
  { key: "documents", label: "Documents", icon: FileText },
  { key: "inventory", label: "Explore Inventory", icon: Grid3X3 },
  { key: "support", label: "Concierge", icon: Headphones },
];

const SUPPORT_CATEGORIES = [
  "Payment / EMI",
  "Documents / Letters",
  "Registry / Possession",
  "Site Visit",
  "General Inquiry",
  "Other",
];

const SUPPORT_INQUIRY_TYPES = [
  "General Inquiry",
  "Plot / Inventory Inquiry",
  "New Plot Booking Inquiry",
  "Payment / EMI Inquiry",
  "Documents / Letters Inquiry",
  "Registry / Possession Inquiry",
  "Site Visit Inquiry",
  "Account / Profile Inquiry",
  "Other Inquiry",
];

const formatCurrency = (val) =>
  `₹ ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(val) || 0)}`;

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const resolvePhotoUrl = (raw) => {
  const val = String(raw || "").trim();
  if (!val) return "";
  if (/^https?:\/\//i.test(val) || val.startsWith("data:")) return val;
  return `${API_ORIGIN}${val.startsWith("/") ? "" : "/"}${val}`;
};

const formatWhatsappDigits = (raw) => {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return "";
};

const getGreeting = () => {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
};

const getPlotTheme = (statusStr) => {
  const s = String(statusStr || "").trim().toLowerCase();
  if (s === "available") {
    return {
      label: "Available",
      card: "bg-emerald-50 border-emerald-200 hover:bg-emerald-100/80 text-slate-900",
      selected: "ring-2 ring-emerald-600 border-emerald-600 bg-emerald-100",
      dot: "bg-emerald-600",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    };
  }
  if (s === "booked") {
    return {
      label: "Booked",
      card: "bg-rose-50 border-rose-200 hover:bg-rose-100/80 text-slate-900",
      selected: "ring-2 ring-rose-600 border-rose-600 bg-rose-100",
      dot: "bg-rose-600",
      badge: "bg-rose-100 text-rose-800 border-rose-200",
    };
  }
  if (s === "on hold" || s === "hold") {
    return {
      label: "On Hold",
      card: "bg-amber-50 border-amber-200 hover:bg-amber-100/80 text-slate-900",
      selected: "ring-2 ring-amber-500 border-amber-500 bg-amber-100",
      dot: "bg-amber-500",
      badge: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  if (s === "registered") {
    return {
      label: "Registered",
      card: "bg-blue-50 border-blue-200 hover:bg-blue-100/80 text-slate-900",
      selected: "ring-2 ring-blue-600 border-blue-600 bg-blue-100",
      dot: "bg-blue-600",
      badge: "bg-blue-100 text-blue-800 border-blue-200",
    };
  }
  return {
    label: statusStr || "Other",
    card: "bg-slate-100 border-slate-300 text-slate-800",
    selected: "ring-2 ring-slate-600 border-slate-600 bg-slate-200",
    dot: "bg-slate-500",
    badge: "bg-slate-100 text-slate-700 border-slate-300",
  };
};

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const storedUser = JSON.parse(localStorage.getItem("currentUser") || "{}");

  const [activeTab, setActiveTab] = useState("dashboard");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Inventory Explorer state (sanitized customer-safe APIs)
  const [inventoryProjects, setInventoryProjects] = useState([]);
  const [invLoading, setInvLoading] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [showAvailableOnly, setShowAvailableOnly] = useState(false);
  const [plotSearch, setPlotSearch] = useState("");
  const [selectedInvPlot, setSelectedInvPlot] = useState(null);
  const [invPlotDetail, setInvPlotDetail] = useState(null);
  const [invDetailLoading, setInvDetailLoading] = useState(false);

  // Interactive Project Map state (reuses Admin PlotDetailMap coordinates read-only)
  const [invMapData, setInvMapData] = useState(null);
  const [invMapLoading, setInvMapLoading] = useState(false);
  const [mapZoom, setMapZoom] = useState(1);
  const [mapPan, setMapPan] = useState({ x: 0, y: 0 });
  const panStartRef = useRef(null);

  // Next Plot Inquiries state
  const [nextPlotInquiries, setNextPlotInquiries] = useState([]);
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState(null);

  // Letter Modal state
  const [letterModal, setLetterModal] = useState(null); // { booking, letterType }

  // Support Request state
  const [supportForm, setSupportForm] = useState({
    category: "General Inquiry",
    bookingNo: "",
    inquiryType: "",
    subject: "",
    description: "",
  });
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState(null);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/customers/me/dashboard");
      setData(res.data || null);
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        navigate("/login");
        return;
      }
      setError(err.response?.data?.message || "Failed to load customer dashboard.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  const fetchInventory = useCallback(async () => {
    setInvLoading(true);
    try {
      const res = await api.get("/customers/me/inventory");
      const projects = res.data?.data?.projects || [];
      setInventoryProjects(projects);
      if (projects.length > 0) {
        setSelectedProjectId((prev) => prev || projects[0]._id);
      }
    } catch {
      // Keep non-blocking if inventory fails
    } finally {
      setInvLoading(false);
    }
  }, []);

  const fetchNextPlotInquiries = useCallback(async () => {
    try {
      const res = await api.get("/customers/me/next-plot-inquiries");
      setNextPlotInquiries(res.data?.inquiries || []);
    } catch {
      // Keep non-blocking
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    fetchInventory();
    fetchNextPlotInquiries();
  }, [fetchDashboard, fetchInventory, fetchNextPlotInquiries]);

  useEffect(() => {
    if (!selectedProjectId) {
      setInvMapData(null);
      return;
    }
    let cancelled = false;
    setInvMapLoading(true);
    setMapZoom(1);
    setMapPan({ x: 0, y: 0 });
    api
      .get(`/customers/me/inventory/${encodeURIComponent(selectedProjectId)}/map`)
      .then((res) => {
        if (!cancelled) setInvMapData(res.data?.data || null);
      })
      .catch(() => {
        if (!cancelled) setInvMapData(null);
      })
      .finally(() => {
        if (!cancelled) setInvMapLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProjectId]);

  const pinLabelSlots = useMemo(() => {
    const slots = new Map();
    const pins = invMapData?.plotPins || [];
    const z = Math.max(1, mapZoom * 0.9);
    const placed = [];
    const sorted = [...pins].sort((a, b) => a.x - b.x || a.y - b.y);
    for (const pp of sorted) {
      const label = String(pp.linkedPlot?.plotNumber || pp.label || "");
      const halfW = Math.max(1.6, (label.length * 0.48 + 0.7) / z);
      const halfH = 1.45 / z;
      const candidates = [
        { key: "above", cy: pp.y - 2.4 / z },
        { key: "below", cy: pp.y + 1.7 / z },
        { key: "above-high", cy: pp.y - 4.9 / z },
        { key: "below-low", cy: pp.y + 4.2 / z },
      ];
      let chosen = candidates[0];
      for (const cand of candidates) {
        const overlaps = placed.some(
          (b) =>
            Math.abs(pp.x - b.cx) < halfW + b.halfW &&
            Math.abs(cand.cy - b.cy) < halfH + b.halfH
        );
        if (!overlaps) {
          chosen = cand;
          break;
        }
      }
      placed.push({ cx: pp.x, cy: chosen.cy, halfW, halfH });
      slots.set(pp.id, chosen.key);
    }
    return slots;
  }, [invMapData?.plotPins, mapZoom]);

  const loadInvPlotDetails = useCallback(async (plot) => {
    if (!plot?._id) return;
    setSelectedInvPlot(plot);
    setInvDetailLoading(true);
    try {
      const res = await api.get(`/customers/me/inventory/${encodeURIComponent(plot._id)}`);
      setInvPlotDetail(res.data?.data || null);
    } catch {
      setInvPlotDetail(null);
    } finally {
      setInvDetailLoading(false);
    }
  }, []);

  const customer = data?.customer || null;
  const assignedAssociate = data?.assignedAssociate || null;
  const summary = data?.summary || {
    totalBookings: 0,
    totalNetAmount: 0,
    totalPaid: 0,
    balanceAmount: 0,
    paidPercentage: 0,
    registryCount: 0,
    supportOpenCount: 0,
  };
  const bookings = data?.bookings || [];
  const payments = data?.payments || [];
  const registries = data?.registries || [];
  const supportRequests = data?.supportRequests || [];

  const primaryBooking =
    bookings.find((b) => String(b.status || "").toLowerCase() !== "cancelled") ||
    bookings[0] ||
    null;

  const displayCode = customer?.customerCode || storedUser.loginId?.toUpperCase() || "—";
  const displayName = customer?.fullName || storedUser.name || "Customer";

  const primaryRegistry = primaryBooking
    ? registries.find((r) => r.bookingNo === primaryBooking.bookingNo) || registries[0]
    : registries[0];

  // Ownership Journey Steps strictly derived from real DB records
  const journeySteps = useMemo(() => {
    if (!primaryBooking) {
      return [
        { label: "Booking Confirmed", done: false, sub: "No booking yet" },
        { label: "30% Allotment", done: false, sub: "Pending" },
        { label: "50% Agreement", done: false, sub: "Pending" },
        { label: "100% Payment", done: false, sub: "Pending" },
        { label: "Registration", done: false, sub: "Pending" },
        { label: "Possession", done: false, sub: "Pending" },
      ];
    }
    const isCancelled = String(primaryBooking.status || "").toLowerCase() === "cancelled";
    const fullPaid =
      !isCancelled &&
      Number(primaryBooking.netAmount || 0) > 0 &&
      Number(primaryBooking.remainingBalance || 0) <= 0;
    const isRegistered =
      !isCancelled &&
      (String(primaryBooking.status || "").toLowerCase() === "registered" ||
        String(primaryRegistry?.status || "").toLowerCase() === "registered");

    return [
      {
        label: "Booking Confirmed",
        done: !isCancelled,
        sub: formatDate(primaryBooking.bookingDate),
      },
      {
        label: "30% Allotment",
        done: Boolean(primaryBooking.allotmentEligible),
        sub: primaryBooking.allotmentEligible ? "Eligible" : "Pending 30%",
      },
      {
        label: "50% Agreement",
        done: Boolean(primaryBooking.agreementEligible),
        sub: primaryBooking.agreementEligible ? "Eligible" : "Pending 50%",
      },
      {
        label: "100% Payment",
        done: fullPaid,
        sub: fullPaid ? "Cleared" : `${primaryBooking.paidPercentage || 0}% Paid`,
      },
      {
        label: "Registration",
        done: isRegistered,
        sub: primaryRegistry?.registryDate
          ? formatDate(primaryRegistry.registryDate)
          : isRegistered
          ? "Completed"
          : "Pending",
      },
      {
        label: "Possession",
        done: false,
        sub: "Pending Handover",
      },
    ];
  }, [primaryBooking, primaryRegistry]);

  // Inventory computed view
  const activeInvProject = useMemo(() => {
    return (
      inventoryProjects.find((p) => String(p._id) === String(selectedProjectId)) ||
      inventoryProjects[0] ||
      null
    );
  }, [inventoryProjects, selectedProjectId]);

  const filteredInvPlots = useMemo(() => {
    const plots = activeInvProject?.plots || [];
    const q = plotSearch.trim().toLowerCase();
    return plots.filter((pl) => {
      if (showAvailableOnly && String(pl.status || "").toLowerCase() !== "available") {
        return false;
      }
      if (!q) return true;
      return (
        String(pl.plotNumber || "").toLowerCase().includes(q) ||
        String(pl.sectorName || "").toLowerCase().includes(q) ||
        String(pl.blockName || "").toLowerCase().includes(q)
      );
    });
  }, [activeInvProject, showAvailableOnly, plotSearch]);

  useEffect(() => {
    if (filteredInvPlots.length === 0) {
      setSelectedInvPlot(null);
      setInvPlotDetail(null);
      return;
    }
    const stillExists =
      selectedInvPlot &&
      filteredInvPlots.some((p) => String(p._id) === String(selectedInvPlot._id));
    if (!stillExists) {
      loadInvPlotDetails(filteredInvPlots[0]);
    }
  }, [filteredInvPlots, selectedInvPlot, loadInvPlotDetails]);

  const handleSubmitNextPlotInquiry = async (plot) => {
    if (!plot?._id) return;
    setInquirySubmitting(true);
    setInquiryFeedback(null);
    try {
      const res = await api.post("/customers/me/next-plot-inquiries", {
        plotId: plot._id,
      });
      setInquiryFeedback({
        type: "success",
        message: res.data?.message || "Next plot hold inquiry submitted.",
      });
      fetchNextPlotInquiries();
    } catch (err) {
      setInquiryFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Failed to submit next plot hold inquiry.",
      });
    } finally {
      setInquirySubmitting(false);
    }
  };

  const handleSubmitSupport = async (e) => {
    e.preventDefault();
    setSupportFeedback(null);
    if (!supportForm.subject.trim() || !supportForm.description.trim()) {
      setSupportFeedback({
        type: "error",
        message: "Subject and description are required.",
      });
      return;
    }
    setSupportSubmitting(true);
    try {
      const res = await api.post("/customers/me/support-requests", supportForm);
      if (res.data?.success) {
        setSupportFeedback({
          type: "success",
          message: `Support request ${res.data.request?.requestNo || ""} submitted.`,
        });
        setSupportForm({
          category: "General Inquiry",
          bookingNo: "",
          inquiryType: "",
          subject: "",
          description: "",
        });
        fetchDashboard();
      }
    } catch (err) {
      setSupportFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to submit support request.",
      });
    } finally {
      setSupportSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="p-5 border-b border-slate-100 flex items-center gap-3">
          <img
            src={adiShaktiLogo}
            alt="Adi Shakti"
            className="h-10 w-auto object-contain shrink-0"
          />
          <div>
            <div className="text-sm font-extrabold text-[#1e3a8a] leading-tight">
              Adi Shakti
            </div>
            <div className="text-[11px] text-slate-500">
              Ownership Journey Workspace
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-blue-50 text-[#1d4ed8]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="font-bold text-slate-800 truncate">{displayName}</div>
            <div className="font-mono text-[11px] text-emerald-700 font-semibold">
              {displayCode}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-64 bg-white h-full p-4 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <img src={adiShaktiLogo} alt="Adi Shakti" className="h-8 w-auto object-contain" />
                  <span className="font-bold text-sm text-[#1e3a8a]">Adi Shakti</span>
                </div>
                <button type="button" onClick={() => setMobileNavOpen(false)}>
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        active ? "bg-blue-50 text-[#1d4ed8]" : "text-slate-600"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 border border-rose-200"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
          {/* Welcome Header */}
          <header className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white border border-slate-200 text-slate-700"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {getGreeting()}, {displayName}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className="h-1 w-10 rounded-full bg-emerald-500 inline-block" />
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    ID: {displayCode}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={fetchDashboard}
                disabled={loading}
                className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                title="Refresh Data"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("support")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Headphones className="w-4 h-4" />
                <span>Need help?</span>
              </button>
            </div>
          </header>

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !data ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#1d4ed8]" />
              <span>Loading your ownership records...</span>
            </div>
          ) : (
            <>
              {/* 1. DASHBOARD OVERVIEW */}
              {activeTab === "dashboard" && (
                <div className="space-y-6">
                  {/* Ownership Journey Horizontal Timeline (Matches Reference) */}
                  <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-bold text-slate-900">Ownership journey</h2>
                      {primaryBooking && (
                        <span className="text-xs font-mono font-semibold text-slate-500">
                          {primaryBooking.bookingNo}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      {/* Horizontal connecting track on desktop */}
                      <div className="hidden lg:block absolute top-4 left-[8%] right-[8%] h-0.5 bg-slate-200 z-0" />
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 relative z-10">
                        {journeySteps.map((step, idx) => (
                          <div key={step.label} className="flex flex-col items-center text-center">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                                step.done
                                  ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                                  : "bg-white border-slate-300 text-slate-500"
                              }`}
                            >
                              {step.done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                            </div>
                            <div className="text-xs font-bold text-slate-900 mt-2">{step.label}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{step.sub}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* My Plot + Account at a Glance */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {/* My Plot Card */}
                    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold text-slate-900">My Plot</h2>
                        {primaryBooking && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            {primaryBooking.status}
                          </span>
                        )}
                      </div>

                      {primaryBooking ? (
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-4 items-center">
                          <div className="space-y-2">
                            <div className="text-lg font-extrabold text-[#1e3a8a]">
                              {primaryBooking.siteName || primaryBooking.projectName || "—"}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-slate-500">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>
                                {primaryBooking.projectLocation || "Project Site"}
                                {primaryBooking.sectorName ? ` • ${primaryBooking.sectorName}` : ""}
                                {primaryBooking.blockName ? ` • ${primaryBooking.blockName}` : ""}
                              </span>
                            </div>
                            <div className="pt-1">
                              <span className="inline-block px-3 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-sm font-extrabold">
                                Plot {primaryBooking.plotNumber}
                              </span>
                            </div>
                            <div className="text-xs text-slate-600 font-medium">
                              Plot size:{" "}
                              <strong className="text-slate-900">
                                {primaryBooking.areaSqFt || 0} {primaryBooking.plotUnit || "Sq/Ft"}
                              </strong>{" "}
                              • {formatCurrency(primaryBooking.netAmount)}
                            </div>
                          </div>

                          {/* Clean Mini Site-Plan Highlight Graphic */}
                          <div className="rounded-xl bg-[#e7e2d8] border-2 border-[#d9e5c6] p-2.5 hidden sm:block">
                            <div className="grid grid-cols-3 gap-1.5">
                              {["", "", "", "", primaryBooking.plotNumber, ""].map((lbl, i) => (
                                <div
                                  key={i}
                                  className={`h-8 rounded border flex items-center justify-center text-[10px] font-extrabold ${
                                    i === 4
                                      ? "bg-emerald-600 border-emerald-700 text-white shadow-xs"
                                      : "bg-white/85 border-stone-300 text-transparent"
                                  }`}
                                >
                                  {lbl || "."}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 py-4">
                          No plot booking is linked to your account yet.
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setActiveTab("documents")}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-bold cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View documents</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("support")}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                          <span>Raise a request</span>
                        </button>
                      </div>
                    </section>

                    {/* Account at a Glance */}
                    <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                      <h2 className="text-sm font-bold text-slate-900">Account at a glance</h2>

                      <div className="grid grid-cols-3 gap-2.5 text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <div className="text-slate-500">Purchase Value</div>
                          <div className="font-extrabold text-slate-900 mt-0.5">
                            {formatCurrency(summary.totalNetAmount)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                          <div className="text-emerald-700">Verified Paid</div>
                          <div className="font-extrabold text-emerald-800 mt-0.5">
                            {formatCurrency(summary.totalPaid)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                          <div className="text-amber-700">Balance Due</div>
                          <div className="font-extrabold text-amber-800 mt-0.5">
                            {formatCurrency(summary.balanceAmount)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab("payments")}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">
                              {summary.balanceAmount <= 0 && summary.totalPaid > 0
                                ? "Payments up to date"
                                : primaryBooking?.nextEmi
                                ? `Next EMI #${primaryBooking.nextEmi.installmentNo}: ${formatCurrency(
                                    primaryBooking.nextEmi.balanceDue
                                  )}`
                                : `${summary.paidPercentage}% Paid`}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {primaryBooking?.nextEmi?.dueDate
                                ? `Due on ${formatDate(primaryBooking.nextEmi.dueDate)}`
                                : "View receipts and EMI schedule"}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab("documents")}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">Document vault</div>
                            <div className="text-[11px] text-slate-500">
                              Access Welcome, Allotment, Agreement &amp; Registry records
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setActiveTab("support")}
                        className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900">Service state</div>
                            <div className="text-[11px] text-slate-500">
                              {summary.supportOpenCount > 0
                                ? `${summary.supportOpenCount} open support request(s)`
                                : "Need site support or assistance?"}
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                          {summary.supportOpenCount > 0 ? "Active" : "Ready"}
                        </span>
                      </button>
                    </section>
                  </div>

                  {/* My Associate Card */}
                  <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div>
                        <h2 className="text-base font-bold text-slate-900">My Associate</h2>
                        <p className="text-xs text-slate-500">
                          Your assigned original relationship associate
                        </p>
                      </div>
                      {assignedAssociate?.associateCode && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          ID: {assignedAssociate.associateCode}
                        </span>
                      )}
                    </div>

                    {!assignedAssociate ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 flex items-center gap-2.5">
                        <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
                        <span>Your associate details are not available yet.</span>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                        <div className="flex items-start sm:items-center gap-4 min-w-0">
                          {resolvePhotoUrl(assignedAssociate.profilePhoto) ? (
                            <img
                              src={resolvePhotoUrl(assignedAssociate.profilePhoto)}
                              alt={assignedAssociate.fullName || "Assigned Associate"}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                if (e.currentTarget.nextSibling) {
                                  e.currentTarget.nextSibling.style.display = "flex";
                                }
                              }}
                              className="w-14 h-14 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                            />
                          ) : null}
                          <div
                            style={{
                              display: resolvePhotoUrl(assignedAssociate.profilePhoto)
                                ? "none"
                                : "flex",
                            }}
                            className="w-14 h-14 rounded-full bg-blue-100 text-[#1e3a8a] font-extrabold text-base items-center justify-center border border-blue-200 shrink-0"
                          >
                            {(assignedAssociate.fullName || assignedAssociate.associateCode || "A")
                              .trim()
                              .charAt(0)
                              .toUpperCase()}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="text-sm font-extrabold text-slate-900 truncate">
                              {assignedAssociate.fullName || "Assigned Associate"}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-1 text-xs text-slate-600">
                              <div>
                                <span className="text-slate-400">Mobile: </span>
                                <span className="font-semibold text-slate-800">
                                  {assignedAssociate.mobileNo || "Not available"}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-400">WhatsApp: </span>
                                <span className="font-semibold text-slate-800">
                                  {assignedAssociate.whatsappNo || "Not available"}
                                </span>
                              </div>
                              <div className="truncate">
                                <span className="text-slate-400">Email: </span>
                                {assignedAssociate.email ? (
                                  <a
                                    href={`mailto:${assignedAssociate.email}`}
                                    className="font-semibold text-[#1d4ed8] hover:underline"
                                  >
                                    {assignedAssociate.email}
                                  </a>
                                ) : (
                                  <span className="font-semibold text-slate-500">Not available</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {assignedAssociate.mobileNo &&
                            assignedAssociate.mobileNo.replace(/\D/g, "").length >= 10 && (
                              <a
                                href={`tel:${assignedAssociate.mobileNo.replace(/[^\d+]/g, "")}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold"
                              >
                                <Phone className="w-3.5 h-3.5 text-blue-700" />
                                <span>Call</span>
                              </a>
                            )}
                          {formatWhatsappDigits(assignedAssociate.whatsappNo) && (
                            <a
                              href={`https://wa.me/${formatWhatsappDigits(assignedAssociate.whatsappNo)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          {assignedAssociate.email && (
                            <a
                              href={`mailto:${assignedAssociate.email}`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold"
                            >
                              <Mail className="w-3.5 h-3.5 text-slate-600" />
                              <span>Email</span>
                            </a>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {/* 2. MY PLOT DETAILS */}
              {activeTab === "my_plot" && (
                <section className="space-y-4">
                  <h2 className="text-lg font-extrabold text-slate-900">My Booked Plots</h2>
                  {bookings.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
                      No plot bookings found for your account.
                    </div>
                  ) : (
                    bookings.map((b) => (
                      <div
                        key={b._id}
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                          <div>
                            <div className="text-base font-extrabold text-[#1e3a8a]">
                              {b.siteName || b.projectName} — Plot {b.plotNumber}
                            </div>
                            <div className="text-xs text-slate-500">
                              Booking {b.bookingNo} • {formatDate(b.bookingDate)}
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            {b.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div><span className="text-slate-400 block">Location</span><strong>{b.projectLocation || "—"}</strong></div>
                          <div><span className="text-slate-400 block">Sector / Block</span><strong>{[b.sectorName, b.blockName].filter(Boolean).join(" / ") || "—"}</strong></div>
                          <div><span className="text-slate-400 block">Plot Area</span><strong>{b.areaSqFt || 0} {b.plotUnit || "Sq/Ft"}</strong></div>
                          <div><span className="text-slate-400 block">Dimensions</span><strong>{b.dimension || b.plotSize || "—"}</strong></div>
                          <div><span className="text-slate-400 block">Plot Rate</span><strong>{formatCurrency(b.plotRate)}</strong></div>
                          <div><span className="text-slate-400 block">Net Purchase Price</span><strong>{formatCurrency(b.netAmount)}</strong></div>
                          <div><span className="text-slate-400 block">Verified Paid</span><strong className="text-emerald-700">{formatCurrency(b.netPaid)}</strong></div>
                          <div><span className="text-slate-400 block">Outstanding</span><strong className="text-amber-700">{formatCurrency(b.remainingBalance)}</strong></div>
                        </div>
                      </div>
                    ))
                  )}
                </section>
              )}

              {/* 3. PAYMENTS & EMI */}
              {activeTab === "payments" && (
                <div className="space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">Payment History &amp; Receipts</h3>
                        <p className="text-xs text-slate-500">Official payment records for {displayCode}</p>
                      </div>
                      <span className="text-xs font-semibold text-slate-500">{payments.length} record(s)</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-700">
                        <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">Receipt No</th>
                            <th className="py-3 px-4">Booking / Plot</th>
                            <th className="py-3 px-4">Payment Date</th>
                            <th className="py-3 px-4">Mode</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {payments.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-slate-400">
                                No payment records found.
                              </td>
                            </tr>
                          ) : (
                            payments.map((p) => (
                              <tr key={p._id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-4 font-mono font-bold text-slate-900">{p.receiptNo || "—"}</td>
                                <td className="py-3 px-4">
                                  <div className="font-semibold">{p.paymentType || "Payment"}</div>
                                  <div className="text-slate-400">{p.bookingNo} • Plot {p.plotNumber}</div>
                                </td>
                                <td className="py-3 px-4">{formatDate(p.paymentDate || p.transactionDate)}</td>
                                <td className="py-3 px-4">{p.paymentMode || "—"}</td>
                                <td className="py-3 px-4 text-right font-bold">{formatCurrency(p.amount)}</td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                      ["Success", "Verified"].includes(p.status)
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-amber-50 text-amber-700"
                                    }`}
                                  >
                                    {p.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* EMI Schedules */}
                  {bookings
                    .filter((b) => Array.isArray(b.emiSchedule) && b.emiSchedule.length > 0)
                    .map((b) => (
                      <div key={b._id} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">
                              EMI Schedule — {b.bookingNo} (Plot {b.plotNumber})
                            </h3>
                            <p className="text-xs text-slate-500">
                              {b.emiSchedule.filter((i) => String(i.status).toLowerCase() === "paid").length} Paid /{" "}
                              {b.emiSchedule.filter((i) => String(i.status).toLowerCase() !== "paid").length} Pending
                            </p>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs text-slate-700">
                            <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
                              <tr>
                                <th className="py-2.5 px-4">EMI #</th>
                                <th className="py-2.5 px-4">Due Date</th>
                                <th className="py-2.5 px-4 text-right">EMI Amount</th>
                                <th className="py-2.5 px-4 text-right">Paid</th>
                                <th className="py-2.5 px-4 text-right">Balance</th>
                                <th className="py-2.5 px-4">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {b.emiSchedule.map((item) => (
                                <tr key={item.installmentId || item.installmentNo}>
                                  <td className="py-2.5 px-4 font-bold">EMI #{item.installmentNo}</td>
                                  <td className="py-2.5 px-4">{formatDate(item.dueDate)}</td>
                                  <td className="py-2.5 px-4 text-right font-semibold">{formatCurrency(item.emiAmount)}</td>
                                  <td className="py-2.5 px-4 text-right text-emerald-700">{formatCurrency(item.paidAmount)}</td>
                                  <td className="py-2.5 px-4 text-right text-amber-700">{formatCurrency(item.balanceDue)}</td>
                                  <td className="py-2.5 px-4">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                        item.status === "Paid"
                                          ? "bg-emerald-50 text-emerald-700"
                                          : "bg-amber-50 text-amber-700"
                                      }`}
                                    >
                                      {item.status}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* 4. DOCUMENT VAULT */}
              {activeTab === "documents" && (
                <div className="space-y-6">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Official Customer Letters</h3>
                      <p className="text-xs text-slate-500">
                        View and print your eligible Welcome, Allotment, and Agreement letters (read-only).
                      </p>
                    </div>
                    {bookings.length === 0 ? (
                      <p className="text-xs text-slate-400">No bookings found for documents.</p>
                    ) : (
                      <div className="space-y-3">
                        {bookings.map((b) => (
                          <div
                            key={b._id}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div>
                              <div className="font-bold text-sm text-slate-900">
                                {b.bookingNo} — {b.siteName} (Plot {b.plotNumber})
                              </div>
                              <div className="text-xs text-slate-500">
                                Verified Paid: {formatCurrency(b.netPaid)} / {formatCurrency(b.netAmount)} ({b.paidPercentage}%)
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {[
                                ["welcome", "Welcome Letter", b.welcomeEligible],
                                ["allotment", "Allotment Letter", b.allotmentEligible],
                                ["agreement", "Agreement Letter", b.agreementEligible],
                              ].map(([type, label, isElig]) => (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => setLetterModal({ booking: b, letterType: type })}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                                    isElig
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                      : "bg-white text-slate-500 border-slate-200 hover:bg-slate-100"
                                  }`}
                                >
                                  {isElig ? <Eye className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                  <span>{label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Registry Status */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                    <h3 className="text-base font-bold text-slate-900">Plot Registry Records</h3>
                    {registries.length === 0 ? (
                      <p className="text-xs text-slate-400">No registry records available yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {registries.map((reg) => (
                          <div key={reg._id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                            <div className="flex items-center justify-between font-bold text-slate-900">
                              <span>Plot {reg.plotNumber} ({reg.bookingNo})</span>
                              <span className="text-emerald-700">{reg.status}</span>
                            </div>
                            <div className="text-slate-500">Registry No: {reg.registryNo || "—"}</div>
                            <div className="text-slate-400">Date: {formatDate(reg.registryDate)}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 5. EXPLORE COMPLETE INVENTORY (Visible on Dashboard & Inventory tab) */}
              {(activeTab === "dashboard" || activeTab === "inventory") && (
                <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Explore complete inventory</h2>
                    <p className="text-xs text-slate-500">
                      Browse live project plot availability and pricing.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white min-w-[200px]"
                    >
                      {inventoryProjects.map((pr) => (
                        <option key={pr._id} value={pr._id}>
                          {pr.name} ({pr.counts?.total || 0})
                        </option>
                      ))}
                    </select>

                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAvailableOnly}
                        onChange={(e) => setShowAvailableOnly(e.target.checked)}
                        className="rounded text-emerald-600"
                      />
                      <span>Show available only</span>
                    </label>

                    <div className="relative flex-1 min-w-[180px] max-w-xs">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={plotSearch}
                        onChange={(e) => setPlotSearch(e.target.value)}
                        placeholder="Search plot (e.g. A-8)"
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300"
                      />
                    </div>
                  </div>

                  {activeInvProject && (
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Available ({activeInvProject.counts?.available || 0})
                      </span>
                      <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                        Booked ({activeInvProject.counts?.booked || 0})
                      </span>
                      <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        On Hold ({activeInvProject.counts?.hold || 0})
                      </span>
                      <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                        Registered ({activeInvProject.counts?.registered || 0})
                      </span>
                    </div>
                  )}

                  {invLoading || invMapLoading ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      Loading project inventory &amp; map...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
                      {/* Interactive PlotDetailMap when available, else fallback Grid */}
                      {invMapData?.mapImage && (invMapData?.plotPins || []).length > 0 ? (
                        <div className="rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden">
                          {/* Map Toolbar */}
                          <div className="px-3 py-2 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-700">
                              Interactive Project Map (Click any plot pin)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setMapZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                                title="Zoom Out"
                              >
                                <ZoomOut className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2 font-mono font-semibold text-slate-600">
                                {Math.round(mapZoom * 100)}%
                              </span>
                              <button
                                type="button"
                                onClick={() => setMapZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                                title="Zoom In"
                              >
                                <ZoomIn className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMapZoom(1);
                                  setMapPan({ x: 0, y: 0 });
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
                                title="Reset View"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Pan & Zoom Canvas */}
                          <div
                            className="relative overflow-auto max-h-[460px] bg-slate-200/70 select-none cursor-grab active:cursor-grabbing p-3 flex justify-center"
                            onMouseDown={(e) => {
                              if (e.target.closest("[data-map-pin='true']")) return;
                              panStartRef.current = {
                                x: e.clientX - mapPan.x,
                                y: e.clientY - mapPan.y,
                              };
                            }}
                            onMouseMove={(e) => {
                              if (!panStartRef.current) return;
                              setMapPan({
                                x: e.clientX - panStartRef.current.x,
                                y: e.clientY - panStartRef.current.y,
                              });
                            }}
                            onMouseUp={() => {
                              panStartRef.current = null;
                            }}
                            onMouseLeave={() => {
                              panStartRef.current = null;
                            }}
                          >
                            <div
                              style={{
                                transform: `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapZoom})`,
                                transformOrigin: "center top",
                              }}
                              className="relative inline-block transition-transform duration-75"
                            >
                              <img
                                src={
                                  invMapData.mapImage.startsWith("http")
                                    ? invMapData.mapImage
                                    : `${API_ORIGIN}${invMapData.mapImage}`
                                }
                                alt={activeInvProject?.name || "Project Map"}
                                draggable={false}
                                className="max-h-[420px] w-auto block pointer-events-none rounded-lg shadow-sm"
                              />

                              {/* Sector Pins */}
                              {(invMapData.sectorPins || []).map((sp) => (
                                <div
                                  key={sp.id}
                                  data-map-pin="true"
                                  style={{ left: `${sp.x}%`, top: `${sp.y}%`, transform: "translate(-50%, -100%)" }}
                                  className="absolute z-10 flex flex-col items-center pointer-events-none"
                                >
                                  <span className="mb-0.5 px-1.5 py-0.5 rounded bg-purple-700 text-white text-[9px] font-bold whitespace-nowrap shadow-xs">
                                    {sp.label}
                                  </span>
                                  <Layers className="w-4 h-4 text-purple-700 fill-purple-200" />
                                </div>
                              ))}

                              {/* Block Pins */}
                              {(invMapData.blockPins || []).map((bp) => (
                                <div
                                  key={bp.id}
                                  data-map-pin="true"
                                  style={{ left: `${bp.x}%`, top: `${bp.y}%`, transform: "translate(-50%, -100%)" }}
                                  className="absolute z-10 flex flex-col items-center pointer-events-none"
                                >
                                  <span className="mb-0.5 px-1.5 py-0.5 rounded bg-sky-700 text-white text-[9px] font-bold whitespace-nowrap shadow-xs">
                                    {bp.label}
                                  </span>
                                  <Grid2X2 className="w-3.5 h-3.5 text-sky-700 fill-sky-200" />
                                </div>
                              ))}

                              {/* Plot Pins */}
                              {(invMapData.plotPins || []).map((pp) => {
                                const pl = pp.linkedPlot;
                                if (!pl) return null;
                                const norm = String(pl.status || "").trim().toLowerCase();
                                const pinBg =
                                  norm === "available"
                                    ? "#16a34a"
                                    : norm === "booked"
                                    ? "#dc2626"
                                    : norm === "on hold" || norm === "hold"
                                    ? "#d97706"
                                    : norm === "registered"
                                    ? "#2563eb"
                                    : "#6b7280";

                                const q = plotSearch.trim().toLowerCase();
                                const matchesSearch =
                                  !q ||
                                  String(pl.plotNumber || "").toLowerCase().includes(q) ||
                                  String(pl.sectorName || "").toLowerCase().includes(q) ||
                                  String(pl.blockName || "").toLowerCase().includes(q);
                                const matchesAvail = !showAvailableOnly || norm === "available";
                                const isVisibleMatch = matchesSearch && matchesAvail;
                                const isSel =
                                  selectedInvPlot && String(selectedInvPlot._id) === String(pl._id);
                                const slot = pinLabelSlots.get(pp.id) || "above";
                                const labelPos =
                                  slot === "below"
                                    ? "top-full mt-0.5"
                                    : slot === "above-high"
                                    ? "bottom-full mb-3.5"
                                    : slot === "below-low"
                                    ? "top-full mt-3.5"
                                    : "bottom-full mb-0.5";

                                return (
                                  <button
                                    key={pp.id}
                                    type="button"
                                    data-map-pin="true"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      loadInvPlotDetails(pl);
                                    }}
                                    style={{
                                      left: `${pp.x}%`,
                                      top: `${pp.y}%`,
                                      transform: `translate(-50%, -100%) scale(${
                                        1 / Math.max(0.85, Math.min(2, mapZoom * 0.9))
                                      })`,
                                      transformOrigin: "bottom center",
                                    }}
                                    className={`absolute z-20 flex flex-col items-center cursor-pointer transition-opacity ${
                                      isVisibleMatch ? "opacity-100" : "opacity-25"
                                    } ${isSel ? "z-40" : ""}`}
                                    title={`${pl.plotNumber} (${pl.status})`}
                                  >
                                    <span
                                      style={{ backgroundColor: pinBg }}
                                      className={`absolute ${labelPos} px-1.5 py-0.5 rounded text-[9px] font-extrabold text-white whitespace-nowrap shadow-xs ${
                                        isSel ? "ring-2 ring-slate-900" : ""
                                      }`}
                                    >
                                      {pl.plotNumber}
                                    </span>
                                    <span
                                      style={{ backgroundColor: pinBg }}
                                      className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm block ${
                                        isSel ? "ring-2 ring-slate-900 scale-125" : ""
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Fallback Plot Grid when project has no uploaded PlotDetailMap */
                        <div className="rounded-2xl bg-[#e7e2d8] border-4 border-[#d9e5c6] p-3 sm:p-4">
                          {filteredInvPlots.length === 0 ? (
                            <div className="bg-white/90 rounded-xl p-8 text-center text-xs text-slate-500">
                              No plots match your filter.
                            </div>
                          ) : (
                            <div className="bg-white/95 rounded-xl p-3 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-80 overflow-y-auto">
                              {filteredInvPlots.slice(0, 120).map((pl) => {
                                const theme = getPlotTheme(pl.status);
                                const isSel =
                                  selectedInvPlot && String(selectedInvPlot._id) === String(pl._id);
                                return (
                                  <button
                                    key={pl._id}
                                    type="button"
                                    onClick={() => loadInvPlotDetails(pl)}
                                    className={`px-2 py-2.5 rounded-xl border text-center text-xs font-extrabold cursor-pointer transition-all ${
                                      isSel ? theme.selected : theme.card
                                    }`}
                                  >
                                    <div className="truncate">{pl.plotNumber}</div>
                                    <div className="text-[10px] font-medium opacity-80 truncate">
                                      {theme.label}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Selected Plot Details Panel (Zero PII) */}
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                        {!selectedInvPlot ? (
                          <p className="text-xs text-slate-500 py-6 text-center">
                            Select a plot to view specifications.
                          </p>
                        ) : invDetailLoading ? (
                          <div className="py-6 text-center text-xs text-slate-500">
                            Loading plot details...
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="text-lg font-extrabold text-slate-900">
                                  Plot {invPlotDetail?.plotNumber || selectedInvPlot.plotNumber}
                                </div>
                                <div className="text-xs font-semibold text-[#1e3a8a]">
                                  {invPlotDetail?.projectName || activeInvProject?.name}
                                </div>
                                {invPlotDetail?.location && (
                                  <div className="text-[11px] text-slate-500">
                                    {invPlotDetail.location}
                                  </div>
                                )}
                              </div>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  getPlotTheme(invPlotDetail?.status || selectedInvPlot.status).badge
                                }`}
                              >
                                {getPlotTheme(invPlotDetail?.status || selectedInvPlot.status).label}
                              </span>
                            </div>

                            <div className="space-y-2 text-xs pt-2 border-t border-slate-200">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Sector / Block</span>
                                <span className="font-semibold">
                                  {[
                                    invPlotDetail?.sectorName || selectedInvPlot.sectorName,
                                    invPlotDetail?.blockName || selectedInvPlot.blockName,
                                  ]
                                    .filter(Boolean)
                                    .join(" / ") || "—"}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500 inline-flex items-center gap-1">
                                  <Maximize2 className="w-3.5 h-3.5" /> Plot Size / Area
                                </span>
                                <span className="font-bold">
                                  {invPlotDetail?.plotSize ||
                                    `${invPlotDetail?.areaSqFt || selectedInvPlot.areaSqFt || 0} ${
                                      invPlotDetail?.unit || selectedInvPlot.unit || "Sq/Ft"
                                    }`}
                                </span>
                              </div>
                              {invPlotDetail?.dimension && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Dimensions</span>
                                  <span className="font-semibold">{invPlotDetail.dimension}</span>
                                </div>
                              )}
                              {invPlotDetail?.facing && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500 inline-flex items-center gap-1">
                                    <Compass className="w-3.5 h-3.5" /> Facing
                                  </span>
                                  <span className="font-semibold">{invPlotDetail.facing}</span>
                                </div>
                              )}
                              {Number(invPlotDetail?.plotRate || 0) > 0 && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500">Plot Rate</span>
                                  <span className="font-semibold">
                                    {formatCurrency(invPlotDetail.plotRate)}/{invPlotDetail.unit || "Sq/Ft"}
                                  </span>
                                </div>
                              )}
                              <div className="flex justify-between">
                                <span className="text-slate-500 inline-flex items-center gap-1">
                                  <Tag className="w-3.5 h-3.5" /> Total Amount
                                </span>
                                <span className="font-extrabold text-slate-900">
                                  {Number(invPlotDetail?.totalAmount || selectedInvPlot.totalAmount) > 0
                                    ? formatCurrency(
                                        invPlotDetail?.totalAmount || selectedInvPlot.totalAmount
                                      )
                                    : "₹ --"}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setSupportForm((prev) => ({
                                    ...prev,
                                    category: "Site Visit",
                                    subject: `Schedule Visit for Plot ${
                                      invPlotDetail?.plotNumber || selectedInvPlot.plotNumber
                                    } (${activeInvProject?.name || ""})`,
                                  }));
                                  setActiveTab("support");
                                }}
                                className="py-2.5 px-3 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-bold cursor-pointer"
                              >
                                Schedule a visit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSupportForm((prev) => ({
                                    ...prev,
                                    category: "General Inquiry",
                                    subject: `Inquiry for Plot ${
                                      invPlotDetail?.plotNumber || selectedInvPlot.plotNumber
                                    } (${activeInvProject?.name || ""})`,
                                  }));
                                  setActiveTab("support");
                                }}
                                className="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                              >
                                Enquire now
                              </button>
                            </div>

                            {String(invPlotDetail?.status || selectedInvPlot.status || "").toLowerCase() === "available" && (
                              <button
                                type="button"
                                disabled={inquirySubmitting}
                                onClick={() => handleSubmitNextPlotInquiry(selectedInvPlot)}
                                className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                              >
                                {inquirySubmitting ? "Submitting Hold Inquiry..." : "Request Hold / Next Plot"}
                              </button>
                            )}

                            {inquiryFeedback && (
                              <div
                                className={`p-2.5 rounded-xl text-[11px] font-semibold ${
                                  inquiryFeedback.type === "success"
                                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                {inquiryFeedback.message}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Customer Next Plot Inquiry History */}
                  {nextPlotInquiries.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        My Next Plot Hold Inquiries ({nextPlotInquiries.length})
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        {nextPlotInquiries.map((inq) => (
                          <div
                            key={inq._id}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-slate-900">{inq.inquiryNo}</span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                {inq.status}
                              </span>
                            </div>
                            <div className="font-semibold text-slate-800">
                              {inq.siteName} • Plot {inq.plotNumber}
                            </div>
                            <div className="text-slate-500">
                              Original Booking: {inq.originalBookingNo || "—"} • Associate: {inq.assignedAssociateCode}
                            </div>
                            <div className="text-slate-700 font-semibold">
                              Min Booking Amount: {formatCurrency(inq.minimumBookingAmount)}
                            </div>
                            {inq.status === "Awaiting Minimum Payment" && (
                              <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                                Approved by Admin (42-Hour Hold active). Please complete minimum booking payment of{" "}
                                <strong>{formatCurrency(inq.minimumBookingAmount)}</strong>{" "}
                                {inq.holdExpiresAt
                                  ? `before ${new Date(inq.holdExpiresAt).toLocaleString("en-IN")}`
                                  : ""}{" "}
                                for verification to confirm booking.
                              </div>
                            )}
                            {inq.status === "Hold Expired" && (
                              <div className="p-2 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 text-[11px]">
                                42-hour hold expired because minimum payment was not completed in time. Plot released to Available.
                              </div>
                            )}
                            {inq.confirmedBookingNo && (
                              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                                Confirmed Booking: {inq.confirmedBookingNo} (Receipt: {inq.verifiedReceiptNo || "—"})
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 6. SERVICE & SUPPORT */}
              {activeTab === "support" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <form
                    onSubmit={handleSubmitSupport}
                    className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
                  >
                    <h3 className="text-base font-bold text-slate-900">Raise a Support Request</h3>
                    {supportFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs font-semibold ${
                          supportFeedback.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {supportFeedback.message}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Category</label>
                        <select
                          value={supportForm.category}
                          onChange={(e) =>
                            setSupportForm((p) => ({ ...p, category: e.target.value }))
                          }
                          className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                        >
                          {SUPPORT_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">
                          Booking (Optional)
                        </label>
                        <select
                          value={
                            supportForm.bookingNo
                              ? `booking:${supportForm.bookingNo}`
                              : supportForm.inquiryType
                                ? `inquiry:${supportForm.inquiryType}`
                                : ""
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val.startsWith("booking:")) {
                              setSupportForm((p) => ({
                                ...p,
                                bookingNo: val.slice(8),
                                inquiryType: "",
                              }));
                            } else if (val.startsWith("inquiry:")) {
                              setSupportForm((p) => ({
                                ...p,
                                bookingNo: "",
                                inquiryType: val.slice(8),
                              }));
                            } else {
                              setSupportForm((p) => ({
                                ...p,
                                bookingNo: "",
                                inquiryType: "",
                              }));
                            }
                          }}
                          className="w-full border border-slate-300 rounded-xl px-3 py-2 bg-white"
                        >
                          <option value="">General Account</option>
                          <optgroup label="Inquiry Type">
                            {SUPPORT_INQUIRY_TYPES.map((t) => (
                              <option key={t} value={`inquiry:${t}`}>
                                {t}
                              </option>
                            ))}
                          </optgroup>
                          {bookings.length > 0 && (
                            <optgroup label="My Bookings">
                              {bookings.map((b) => (
                                <option key={b._id} value={`booking:${b.bookingNo}`}>
                                  {b.bookingNo} (Plot {b.plotNumber})
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                    </div>
                    <div className="text-xs">
                      <label className="block font-semibold text-slate-600 mb-1">Subject</label>
                      <input
                        type="text"
                        maxLength={160}
                        value={supportForm.subject}
                        onChange={(e) =>
                          setSupportForm((p) => ({ ...p, subject: e.target.value }))
                        }
                        placeholder="Brief summary of your request"
                        className="w-full border border-slate-300 rounded-xl px-3 py-2"
                      />
                    </div>
                    <div className="text-xs">
                      <label className="block font-semibold text-slate-600 mb-1">Description</label>
                      <textarea
                        rows={4}
                        maxLength={2000}
                        value={supportForm.description}
                        onChange={(e) =>
                          setSupportForm((p) => ({ ...p, description: e.target.value }))
                        }
                        placeholder="Provide details for our customer support team"
                        className="w-full border border-slate-300 rounded-xl px-3 py-2"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={supportSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {supportSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>Submit Request</span>
                    </button>
                  </form>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                    <h3 className="text-base font-bold text-slate-900">
                      My Support Requests ({supportRequests.length})
                    </h3>
                    {supportRequests.length === 0 ? (
                      <p className="text-xs text-slate-400 py-6 text-center">
                        No support requests submitted yet.
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-96 overflow-y-auto">
                        {supportRequests.map((req) => (
                          <div
                            key={req._id}
                            className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-slate-800">
                                {req.requestNo}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                {req.status}
                              </span>
                            </div>
                            <div className="font-bold text-slate-900">{req.subject}</div>
                            <div className="text-slate-600">{req.description}</div>
                            <div className="text-[11px] text-slate-400 pt-1">
                              {req.category} • {formatDate(req.createdAt)}
                              {req.bookingNo
                                ? ` • ${req.bookingNo}`
                                : req.inquiryType
                                  ? ` • ${req.inquiryType}`
                                  : ""}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Read-only Customer Letter Preview Modal */}
      {letterModal && (
        <CustomerLetterPreviewModal
          booking={letterModal.booking}
          letterType={letterModal.letterType}
          onClose={() => setLetterModal(null)}
        />
      )}
    </div>
  );
}
