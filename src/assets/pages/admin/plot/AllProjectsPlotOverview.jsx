import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import plotOverviewService from "../../../../services/plotOverviewService";
import {
  Search,
  RefreshCw,
  AlertTriangle,
  Building2,
  MapPin,
  CheckCircle2,
  Maximize2,
  Tag,
  CalendarCheck,
  Compass,
  Layers,
  Loader2,
  User,
} from "lucide-react";

const PAGE_STEP = 60;
const CACHE_TTL_MS = 30 * 1000;

const classifyStatus = (statusStr) => {
  const norm = String(statusStr || "").trim().toLowerCase();
  if (norm === "available") return "available";
  if (norm === "booked") return "booked";
  if (norm === "on hold" || norm === "hold") return "hold";
  if (norm === "registered") return "registered";
  if (norm === "cancelled" || norm === "canceled") return "cancelled";
  return "other";
};

const getStatusTheme = (statusStr) => {
  const bucket = classifyStatus(statusStr);
  if (bucket === "available") {
    return {
      bucket,
      label: "Available",
      card: "bg-emerald-50/90 hover:bg-emerald-100/80 border-emerald-200 text-slate-900",
      selectedCard: "ring-2 ring-emerald-600 border-emerald-600 bg-emerald-100/90 shadow-md",
      dot: "bg-emerald-600",
      text: "text-emerald-700",
      badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    };
  }
  if (bucket === "booked") {
    return {
      bucket,
      label: "Booked",
      card: "bg-red-50/90 hover:bg-red-100/70 border-red-200 text-slate-900",
      selectedCard: "ring-2 ring-red-600 border-red-600 bg-red-100/80 shadow-md",
      dot: "bg-red-600",
      text: "text-red-700",
      badge: "bg-red-100 text-red-800 border-red-200",
    };
  }
  if (bucket === "hold") {
    return {
      bucket,
      label: "Hold",
      card: "bg-amber-50/90 hover:bg-amber-100/80 border-amber-200 text-slate-900",
      selectedCard: "ring-2 ring-amber-500 border-amber-500 bg-amber-100/80 shadow-md",
      dot: "bg-amber-500",
      text: "text-amber-700",
      badge: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }
  if (bucket === "registered") {
    return {
      bucket,
      label: "Registered",
      card: "bg-blue-50/90 hover:bg-blue-100/80 border-blue-200 text-slate-900",
      selectedCard: "ring-2 ring-blue-600 border-blue-600 bg-blue-100/80 shadow-md",
      dot: "bg-blue-600",
      text: "text-blue-700",
      badge: "bg-blue-100 text-blue-800 border-blue-200",
    };
  }
  if (bucket === "cancelled") {
    return {
      bucket,
      label: "Cancelled",
      card: "bg-gray-100 hover:bg-gray-200/80 border-gray-300 text-slate-800",
      selectedCard: "ring-2 ring-gray-600 border-gray-600 bg-gray-200/80 shadow-md",
      dot: "bg-gray-500",
      text: "text-gray-700",
      badge: "bg-gray-100 text-gray-800 border-gray-300",
    };
  }
  return {
    bucket,
    label: statusStr || "Other",
    card: "bg-slate-100 hover:bg-slate-200/80 border-slate-300 text-slate-800",
    selectedCard: "ring-2 ring-slate-600 border-slate-600 bg-slate-200/80 shadow-md",
    dot: "bg-slate-500",
    text: "text-slate-700",
    badge: "bg-slate-100 text-slate-700 border-slate-300",
  };
};

const formatPlcText = (plot) => {
  if (!plot) return "None";
  if (Array.isArray(plot.applicablePlcs) && plot.applicablePlcs.length > 0) {
    return plot.applicablePlcs
      .map((plc) =>
        plc.chargePercent ? `${plc.name} (${plc.chargePercent}%)` : plc.name
      )
      .filter(Boolean)
      .join(", ");
  }
  if (Array.isArray(plot.plcNames) && plot.plcNames.length > 0) {
    return plot.plcNames.join(", ");
  }
  return "None";
};

const formatSyncTime = (date) => {
  if (!date) return "Not synced yet";
  return `Today, ${date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
};

const resolvePlotPrice = (details) => {
  if (!details) return null;
  const statusBucket = classifyStatus(details.bookingStatus || details.plotStatus);
  if (statusBucket !== "available" && Number(details.netAmount) > 0) {
    return Number(details.netAmount);
  }
  if (Number(details.totalAmount) > 0) {
    return Number(details.totalAmount);
  }
  if (Number(details.basicAmount) > 0) {
    return Number(details.basicAmount) + Number(details.totalPlcAmount || 0);
  }
  return null;
};

export default function AllProjectsPlotOverview() {
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [plotSearch, setPlotSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [visibleLimitByProject, setVisibleLimitByProject] = useState({});

  const [selectedPlotRef, setSelectedPlotRef] = useState(null); // { plot, project }
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [detailError, setDetailError] = useState("");

  const detailsCacheRef = useRef(new Map()); // plotId -> { data, ts }
  const inFlightRef = useRef(new Map()); // plotId -> Promise
  const activePlotIdRef = useRef("");

  const loadOverview = useCallback(async (clearCache = false) => {
    setLoading(true);
    setError("");
    if (clearCache) {
      detailsCacheRef.current.clear();
    }
    try {
      const res = await plotOverviewService.getOverview();
      const data = res?.data || { summary: {}, projects: [] };
      setOverview(data);
      setLastSyncedAt(new Date());
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Plot Overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const fetchPlotDetails = useCallback(async (plot, project) => {
    if (!plot?._id) return;
    const plotId = String(plot._id);
    activePlotIdRef.current = plotId;
    setSelectedPlotRef({ plot, project });
    setDetailError("");

    const cached = detailsCacheRef.current.get(plotId);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      setDetailData(cached.data);
      setDetailLoading(false);
      return;
    }

    setDetailLoading(true);
    setDetailData(null);

    try {
      let reqPromise = inFlightRef.current.get(plotId);
      if (!reqPromise) {
        reqPromise = plotOverviewService
          .getPlotDetails(plotId)
          .then((res) => {
            const d = res?.data || null;
            if (d) {
              detailsCacheRef.current.set(plotId, { data: d, ts: Date.now() });
            }
            return d;
          })
          .finally(() => {
            inFlightRef.current.delete(plotId);
          });
        inFlightRef.current.set(plotId, reqPromise);
      }

      const data = await reqPromise;
      if (activePlotIdRef.current !== plotId) return;
      setDetailData(data);
    } catch (err) {
      if (activePlotIdRef.current !== plotId) return;
      setDetailError(err.response?.data?.message || "Failed to load plot details.");
    } finally {
      if (activePlotIdRef.current === plotId) {
        setDetailLoading(false);
      }
    }
  }, []);

  // All projects (preserving zero-plot projects), filtered by selectedProjectId & plotSearch
  const workspaceData = useMemo(() => {
    const allProjects = overview?.projects || [];
    const plotQ = plotSearch.trim().toLowerCase();

    const scopedProjects = allProjects.filter(
      (pr) => !selectedProjectId || String(pr._id) === String(selectedProjectId)
    );

    const statusCounts = {
      total: 0,
      available: 0,
      booked: 0,
      hold: 0,
      registered: 0,
      cancelled: 0,
      other: 0,
    };

    const preparedProjects = scopedProjects.map((pr) => {
      const searchMatchedPlots = !plotQ
        ? pr.plots || []
        : (pr.plots || []).filter((pl) => {
            const pNo = String(pl.plotNumber || "").toLowerCase();
            const sec = String(pl.sectorName || "").toLowerCase();
            const blk = String(pl.blockName || "").toLowerCase();
            return pNo.includes(plotQ) || sec.includes(plotQ) || blk.includes(plotQ);
          });

      const projCounts = {
        total: searchMatchedPlots.length,
        available: 0,
        booked: 0,
        hold: 0,
        registered: 0,
        cancelled: 0,
        other: 0,
      };

      for (const pl of searchMatchedPlots) {
        const bucket = classifyStatus(pl.status);
        projCounts[bucket] += 1;
        statusCounts[bucket] += 1;
        statusCounts.total += 1;
      }

      const visibleByStatus =
        statusFilter === "all"
          ? searchMatchedPlots
          : searchMatchedPlots.filter((pl) => classifyStatus(pl.status) === statusFilter);

      return {
        ...pr,
        searchCounts: projCounts,
        filteredPlots: visibleByStatus,
      };
    });

    return {
      allProjects,
      scopedProjects,
      statusCounts,
      preparedProjects,
    };
  }, [overview, selectedProjectId, plotSearch, statusFilter]);

  // Keep selected plot synced with current filtered list (auto-select first plot when project/filter changes)
  useEffect(() => {
    const firstPlotProject = workspaceData.preparedProjects.find(
      (pr) => pr.filteredPlots.length > 0
    );
    if (!firstPlotProject) {
      activePlotIdRef.current = "";
      setSelectedPlotRef(null);
      setDetailData(null);
      setDetailError("");
      return;
    }

    const currentId = selectedPlotRef?.plot?._id ? String(selectedPlotRef.plot._id) : "";
    let stillVisible = null;
    if (currentId) {
      for (const pr of workspaceData.preparedProjects) {
        const found = pr.filteredPlots.find((pl) => String(pl._id) === currentId);
        if (found) {
          stillVisible = { plot: found, project: pr };
          break;
        }
      }
    }

    if (stillVisible) {
      if (!detailData && !detailLoading) {
        fetchPlotDetails(stillVisible.plot, stillVisible.project);
      }
    } else {
      fetchPlotDetails(firstPlotProject.filteredPlots[0], firstPlotProject);
    }
  }, [workspaceData.preparedProjects, selectedPlotRef?.plot?._id, fetchPlotDetails]);

  const activeProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return (
      workspaceData.allProjects.find(
        (pr) => String(pr._id) === String(selectedProjectId)
      ) || null
    );
  }, [workspaceData.allProjects, selectedProjectId]);

  const selectedTheme = useMemo(() => {
    const rawStatus =
      detailData?.bookingStatus ||
      detailData?.plotStatus ||
      selectedPlotRef?.plot?.status ||
      "";
    return getStatusTheme(rawStatus);
  }, [detailData, selectedPlotRef]);

  const selectedPrice = useMemo(() => resolvePlotPrice(detailData), [detailData]);
  const isAvailableForBooking = selectedTheme.bucket === "available";

  const handleBookThisPlot = () => {
    if (!selectedPlotRef?.plot || !isAvailableForBooking) return;
    const pl = selectedPlotRef.plot;
    const pr = selectedPlotRef.project;
    navigate("/admin/plot/booking", {
      state: {
        fromPlotOverview: true,
        plotId: String(pl._id),
        projectId: pr?._id ? String(pr._id) : "",
        siteName: detailData?.projectName || pr?.name || "",
        sectorName: detailData?.sectorName ?? pl.sectorName ?? "",
        blockName: detailData?.blockName ?? pl.blockName ?? "",
        plotNumber: detailData?.plotNumber || pl.plotNumber || "",
      },
    });
  };

  const statusTabs = useMemo(() => {
    const c = workspaceData.statusCounts;
    const tabs = [
      { key: "all", label: "All", count: c.total, dot: null },
      { key: "available", label: "Available", count: c.available, dot: "bg-emerald-600" },
      { key: "booked", label: "Booked", count: c.booked, dot: "bg-red-600" },
      { key: "hold", label: "Hold", count: c.hold, dot: "bg-amber-500" },
      { key: "registered", label: "Registered", count: c.registered, dot: "bg-blue-600" },
    ];
    if (c.cancelled > 0) {
      tabs.push({ key: "cancelled", label: "Cancelled", count: c.cancelled, dot: "bg-gray-500" });
    }
    if (c.other > 0) {
      tabs.push({ key: "other", label: "Other", count: c.other, dot: "bg-slate-500" });
    }
    return tabs;
  }, [workspaceData.statusCounts]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      {/* Top Navigation Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0f172a] text-white flex items-center justify-center shadow-xs shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                Sales Availability Workspace
              </span>
            </div>

            <div className="hidden sm:block h-5 w-px bg-slate-200" />

            <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              <span className="text-xs font-medium text-slate-500">Projects</span>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                aria-label="Select Project"
                className="px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 min-w-[210px] max-w-full focus:outline-none focus:ring-2 focus:ring-slate-900/15"
              >
                <option value="">
                  All Projects ({workspaceData.allProjects.length})
                </option>
                {workspaceData.allProjects.map((pr) => (
                  <option key={pr._id} value={pr._id}>
                    {pr.name} ({pr.counts?.total ?? pr.plots?.length ?? 0})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>Last synced: {formatSyncTime(lastSyncedAt)}</span>
            </div>

            <button
              type="button"
              onClick={() => loadOverview(true)}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0f172a] hover:bg-slate-800 text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-60 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh data</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Project Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {activeProject ? activeProject.name : "All Projects Plot Overview"}
            </h1>
            <div className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                {activeProject
                  ? activeProject.location || "Location not specified"
                  : `${workspaceData.allProjects.length} Active Project${
                      workspaceData.allProjects.length === 1 ? "" : "s"
                    }`}
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs self-start md:self-auto">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-800 tracking-tight">
              {workspaceData.statusCounts.available.toLocaleString("en-IN")} plots available
            </div>
          </div>
        </section>

        {/* Search & Status Filters Bar */}
        <section className="bg-white rounded-2xl border border-slate-200 p-2.5 shadow-xs flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={plotSearch}
              onChange={(e) => setPlotSearch(e.target.value)}
              placeholder="Search plots (plot no, sector, block)"
              className="w-full pl-10 pr-3 py-2 text-sm rounded-xl bg-slate-50/70 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>

          <div className="hidden lg:block h-6 w-px bg-slate-200" />

          <div className="flex flex-wrap items-center gap-2">
            {statusTabs.map((tab) => {
              const isActive = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#0f172a] text-white border-[#0f172a] shadow-xs"
                      : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {tab.dot && (
                    <span className={`w-2 h-2 rounded-full ${tab.dot} shrink-0`} />
                  )}
                  <span>
                    {tab.label} ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Error / Loading */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm font-semibold text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading projects and plot availability...</span>
          </div>
        ) : (
          /* Two-Column Workspace */
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
            {/* LEFT: Visual Site Plan */}
            <div className="space-y-5 min-w-0">
              {workspaceData.preparedProjects.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                  No projects found.
                </div>
              ) : (
                workspaceData.preparedProjects.map((proj) => {
                  const limit = visibleLimitByProject[proj._id] || PAGE_STEP;
                  const visiblePlots = proj.filteredPlots.slice(0, limit);
                  const hasMore = proj.filteredPlots.length > limit;

                  // Group visible plots by Sector & Block preserving order
                  const groupsMap = new Map();
                  for (const pl of visiblePlots) {
                    const sec = String(pl.sectorName || "").trim();
                    const blk = String(pl.blockName || "").trim();
                    const label =
                      sec && blk
                        ? `${sec} • ${blk}`
                        : sec || blk || "Plot Layout";
                    if (!groupsMap.has(label)) groupsMap.set(label, []);
                    groupsMap.get(label).push(pl);
                  }
                  const groups = Array.from(groupsMap.entries());

                  return (
                    <section
                      key={proj._id}
                      className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3"
                    >
                      {/* Project Subheader when showing All Projects */}
                      {!selectedProjectId && (
                        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1 border-b border-slate-100">
                          <div>
                            <h2 className="text-sm font-bold text-slate-900">
                              {proj.name}
                            </h2>
                            {proj.location && (
                              <p className="text-[11px] text-slate-500">
                                {proj.location}
                              </p>
                            )}
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {proj.searchCounts.available} Available / {proj.searchCounts.total} Total
                          </span>
                        </div>
                      )}

                      {proj.filteredPlots.length === 0 ? (
                        <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-8 text-center text-xs font-medium text-slate-500">
                          {proj.plots?.length === 0
                            ? "No plots have been added to this project yet."
                            : "No plots match your current search or status filter."}
                        </div>
                      ) : (
                        <>
                          {/* Road & Verge Site-Plan Frame */}
                          <div className="rounded-2xl bg-[#e6e1d6] border-4 border-[#d9e5c6] p-3 sm:p-4 space-y-3">
                            {/* Top Road Strip */}
                            <div className="h-3 rounded-full bg-[#d3cdc0] flex items-center px-3">
                              <div className="w-full border-t-2 border-dashed border-white/85" />
                            </div>

                            {groups.map(([groupLabel, groupPlots], idx) => (
                              <React.Fragment key={groupLabel}>
                                <div className="bg-white/95 rounded-xl border border-stone-200/90 p-3 shadow-xs space-y-2.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                                      {groupLabel}
                                    </span>
                                    <span className="text-[11px] font-semibold text-slate-500">
                                      {groupPlots.length} Plot{groupPlots.length === 1 ? "" : "s"}
                                    </span>
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                                    {groupPlots.map((pl) => {
                                      const theme = getStatusTheme(pl.status);
                                      const isSelected =
                                        selectedPlotRef?.plot?._id &&
                                        String(selectedPlotRef.plot._id) === String(pl._id);

                                      return (
                                        <button
                                          key={pl._id}
                                          type="button"
                                          onClick={() => fetchPlotDetails(pl, proj)}
                                          className={`rounded-xl border px-3 py-3 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1 min-h-[72px] ${
                                            isSelected ? theme.selectedCard : theme.card
                                          }`}
                                        >
                                          <span className="text-sm sm:text-base font-extrabold tracking-tight truncate max-w-full">
                                            {pl.plotNumber}
                                          </span>
                                          <span
                                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${theme.text}`}
                                          >
                                            <span
                                              className={`w-2 h-2 rounded-full ${theme.dot} shrink-0`}
                                            />
                                            <span>{theme.label}</span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                {/* Internal Road Separator between sector/block groups */}
                                {idx < groups.length - 1 && (
                                  <div className="h-3 rounded-full bg-[#d3cdc0] flex items-center px-3">
                                    <div className="w-full border-t-2 border-dashed border-white/85" />
                                  </div>
                                )}
                              </React.Fragment>
                            ))}

                            {/* Bottom Road Strip */}
                            <div className="h-3 rounded-full bg-[#d3cdc0] flex items-center px-3">
                              <div className="w-full border-t-2 border-dashed border-white/85" />
                            </div>
                          </div>

                          {/* Progressive Loading Controls */}
                          {hasMore && (
                            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  setVisibleLimitByProject((prev) => ({
                                    ...prev,
                                    [proj._id]: limit + PAGE_STEP,
                                  }))
                                }
                                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold cursor-pointer"
                              >
                                Show More ({proj.filteredPlots.length - limit} remaining)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setVisibleLimitByProject((prev) => ({
                                    ...prev,
                                    [proj._id]: proj.filteredPlots.length,
                                  }))
                                }
                                className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                              >
                                Show All ({proj.filteredPlots.length})
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </section>
                  );
                })
              )}
            </div>

            {/* RIGHT: Selected Plot Details Panel */}
            <aside className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 lg:sticky lg:top-20">
              {!selectedPlotRef?.plot ? (
                <div className="py-6 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-800">No Plot Selected</p>
                  <p className="text-xs text-slate-500">
                    Select any plot card from the site plan to view area, price, and status details.
                  </p>
                </div>
              ) : (
                <>
                  {/* Plot Header */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                        {detailData?.plotNumber || selectedPlotRef.plot.plotNumber}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {detailData?.projectName || selectedPlotRef.project?.name || ""}
                        {(detailData?.sectorName || selectedPlotRef.plot.sectorName) &&
                          ` • ${detailData?.sectorName || selectedPlotRef.plot.sectorName}`}
                        {(detailData?.blockName || selectedPlotRef.plot.blockName) &&
                          ` • ${detailData?.blockName || selectedPlotRef.plot.blockName}`}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${selectedTheme.badge}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${selectedTheme.dot}`} />
                      <span>{selectedTheme.label}</span>
                    </span>
                  </div>

                  {/* Plot Details Body */}
                  {detailLoading ? (
                    <div className="py-6 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading plot specifications...</span>
                    </div>
                  ) : detailError ? (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {detailError}
                    </div>
                  ) : (
                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-slate-500 text-xs font-medium">
                          <Maximize2 className="w-4 h-4 text-slate-400" />
                          Plot Area
                        </span>
                        <span className="font-bold text-slate-900">
                          {Number(detailData?.areaSqFt) > 0
                            ? `${Number(detailData.areaSqFt).toLocaleString("en-IN")} ${
                                detailData.unit || "Sq/Ft"
                              }`
                            : detailData?.plotSize || "N/A"}
                        </span>
                      </div>

                      {(detailData?.width || detailData?.length || detailData?.dimension) && (
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-2 text-slate-500 text-xs font-medium">
                            <Layers className="w-4 h-4 text-slate-400" />
                            Dimensions
                          </span>
                          <span className="font-semibold text-slate-800 text-xs">
                            {detailData.width && detailData.length
                              ? `${detailData.width} × ${detailData.length}`
                              : detailData.dimension}
                          </span>
                        </div>
                      )}

                      {detailData?.facing && (
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-2 text-slate-500 text-xs font-medium">
                            <Compass className="w-4 h-4 text-slate-400" />
                            Facing
                          </span>
                          <span className="font-semibold text-slate-800 text-xs">
                            {detailData.facing}
                          </span>
                        </div>
                      )}

                      {formatPlcText(detailData) !== "None" && (
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex items-center gap-2 text-slate-500 text-xs font-medium shrink-0">
                            <Tag className="w-4 h-4 text-slate-400" />
                            PLC
                          </span>
                          <span className="font-semibold text-slate-800 text-xs text-right">
                            {formatPlcText(detailData)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="inline-flex items-center gap-2 text-slate-500 text-xs font-medium">
                          <Tag className="w-4 h-4 text-slate-400" />
                          Price
                        </span>
                        <span className="font-extrabold text-base text-slate-900">
                          {selectedPrice !== null
                            ? `₹ ${selectedPrice.toLocaleString("en-IN")}`
                            : "₹ --"}
                        </span>
                      </div>

                      {/* Booking Info (Only for non-Available plots) */}
                      {!isAvailableForBooking &&
                        (detailData?.bookingNo || detailData?.customerName) && (
                          <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                            <div className="font-bold text-slate-700 flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-slate-500" />
                              <span>Booking Information</span>
                            </div>
                            {detailData.bookingNo && (
                              <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Booking No:</span>
                                <span className="font-semibold text-slate-900">
                                  {detailData.bookingNo}
                                </span>
                              </div>
                            )}
                            {detailData.customerName && (
                              <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Customer:</span>
                                <span className="font-semibold text-slate-900">
                                  {detailData.customerName}
                                </span>
                              </div>
                            )}
                            {detailData.bookingDate && (
                              <div className="flex justify-between gap-2">
                                <span className="text-slate-500">Booked On:</span>
                                <span className="font-semibold text-slate-800">
                                  {new Date(detailData.bookingDate).toLocaleDateString("en-IN")}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* Book This Plot CTA (Only for Available plots) */}
                  {isAvailableForBooking && (
                    <button
                      type="button"
                      onClick={handleBookThisPlot}
                      className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      <span>Book this plot</span>
                    </button>
                  )}
                </>
              )}

              {/* Plot Status Summary */}
              <div className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Plot Status Summary
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] font-medium text-slate-500 block">
                      Total
                    </span>
                    <span className="text-lg font-extrabold text-slate-900">
                      {workspaceData.statusCounts.total}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200">
                    <span className="text-[11px] font-medium text-red-700 block">
                      Booked
                    </span>
                    <span className="text-lg font-extrabold text-red-700">
                      {workspaceData.statusCounts.booked}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                    <span className="text-[11px] font-medium text-amber-700 block">
                      Hold
                    </span>
                    <span className="text-lg font-extrabold text-amber-700">
                      {workspaceData.statusCounts.hold}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="text-[11px] font-medium text-blue-700 block">
                      Registered
                    </span>
                    <span className="text-lg font-extrabold text-blue-700">
                      {workspaceData.statusCounts.registered}
                    </span>
                  </div>
                </div>

                {(workspaceData.statusCounts.cancelled > 0 ||
                  workspaceData.statusCounts.other > 0) && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                    {workspaceData.statusCounts.cancelled > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 border border-gray-200">
                        Cancelled: {workspaceData.statusCounts.cancelled}
                      </span>
                    )}
                    {workspaceData.statusCounts.other > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                        Other: {workspaceData.statusCounts.other}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
