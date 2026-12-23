import React, { useState, useEffect, useRef, useMemo } from "react";
import plotDetailService from "../../../../services/plotDetailService";
import { API_ORIGIN } from "../../../../services/api";
import {
  Map as MapIcon,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  MapPin,
  Move,
  MousePointer,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Info,
  X,
  Search,
  Layers,
  Grid2X2,
  Maximize2,
} from "lucide-react";

const MAX_MAP_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ["image/png", "image/jpeg", "image/jpg", "image/webp"];

const STATUS_COLORS = {
  Available: {
    pin: "#16a34a",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  Booked: {
    pin: "#dc2626",
    badge: "bg-red-100 text-red-800 border-red-300",
  },
  "On Hold": {
    pin: "#d97706",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
  },
  Registered: {
    pin: "#2563eb",
    badge: "bg-blue-100 text-blue-800 border-blue-300",
  },
  Cancelled: {
    pin: "#6b7280",
    badge: "bg-gray-100 text-gray-800 border-gray-300",
  },
};

const getStatusStyle = (status) =>
  STATUS_COLORS[status] || {
    pin: "#475569",
    badge: "bg-slate-100 text-slate-700 border-slate-300",
  };

const validateImageFile = (file) => {
  if (!ALLOWED_MIME.includes(file.type)) {
    throw new Error("Only PNG, JPG, JPEG, or WEBP images are supported.");
  }
  if (file.size > MAX_MAP_BYTES) {
    throw new Error("Map image size must not exceed 5 MB.");
  }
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

const LivePlotFields = ({ plot }) => {
  if (!plot) return null;
  const displayStatus = plot.bookingStatus || plot.status || "Available";
  return (
    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Project:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.projectName || plot.siteName || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Sector:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.sectorName || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Block:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.blockName || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Plot Number:</span>
        <span className="font-bold text-slate-900 text-right">{plot.plotNumber}</span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Plot Size:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.plotSize || plot.dimension || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Length × Width:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.length || plot.width
            ? `${plot.length || "—"} × ${plot.width || "—"}`
            : plot.dimension || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Area & Unit:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.areaSqFt || 0} {plot.unit || "Sq/Ft"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">PLC:</span>
        <span className="font-semibold text-slate-900 text-right">
          {formatPlcText(plot)}
        </span>
      </div>
      <div className="flex justify-between items-center gap-2">
        <span className="text-slate-500">Booking Status:</span>
        <span
          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
            getStatusStyle(plot.status || displayStatus).badge
          }`}
        >
          {displayStatus}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Customer Name:</span>
        <span className="font-semibold text-slate-900 text-right">
          {plot.customerName || "—"}
        </span>
      </div>
      <div className="flex justify-between gap-2">
        <span className="text-slate-500">Booking Number:</span>
        <span className="font-mono font-semibold text-slate-900 text-right">
          {plot.bookingNo || "—"}
        </span>
      </div>
    </div>
  );
};

export default function PlotDetail() {
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [detailData, setDetailData] = useState(null);

  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState({ type: "", text: "" });

  // Pin Placement Mode: 'select' | 'move' | 'place_sector' | 'place_block' | 'place_plot'
  const [mode, setMode] = useState("select");
  const [pinLevel, setPinLevel] = useState("plot"); // 'sector' | 'block' | 'plot'

  // Selected Master records for placing pins
  const [selectedSectorId, setSelectedSectorId] = useState("");
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [plotSearchInput, setPlotSearchInput] = useState("");
  const [matchedPlot, setMatchedPlot] = useState(null);
  const [plotMatchInfo, setPlotMatchInfo] = useState({ type: "", message: "", matches: [] });
  const [placedConfirmation, setPlacedConfirmation] = useState("");

  // Selected Pin on Map
  const [selectedPinRef, setSelectedPinRef] = useState(null); // { pinType, id }
  const [deleteConfirmPin, setDeleteConfirmPin] = useState(null);

  // Quick Map Search (locate Plot Number)
  const [mapLocateQuery, setMapLocateQuery] = useState("");

  // Map Canvas Zoom / Pan / Drag-Move
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const [draggingPin, setDraggingPin] = useState(null); // { pinType, id, x, y }

  // Inventory Search
  const [inventorySearch, setInventorySearch] = useState("");

  // Live Pin Hover Popover State
  const [hoveredPin, setHoveredPin] = useState(null); // { pinType, id, x, y }
  const [hoverLoading, setHoverLoading] = useState(false);
  const [hoverData, setHoverData] = useState(null);
  const [hoverError, setHoverError] = useState("");
  const hoverReqIdRef = useRef(0);
  const hoverLeaveTimerRef = useRef(null);

  const mapBoxRef = useRef(null);
  const mapContainerRef = useRef(null);

  const showToast = (text, type = "success") => {
    setToast({ text, type });
    setTimeout(() => setToast({ text: "", type: "" }), 4000);
  };

  const loadProjects = async (preferProjectId = "") => {
    setLoadingProjects(true);
    try {
      const res = await plotDetailService.listProjects();
      const list = Array.isArray(res?.data) ? res.data : [];
      setProjects(list);
      const targetId =
        preferProjectId ||
        (list.some((p) => String(p._id) === String(selectedProjectId))
          ? selectedProjectId
          : list[0]?._id || "");
      if (targetId) setSelectedProjectId(String(targetId));
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load projects.", "error");
    } finally {
      setLoadingProjects(false);
    }
  };

  const loadProjectDetail = async (projectId) => {
    if (!projectId) {
      setDetailData(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await plotDetailService.getByProject(projectId);
      setDetailData(res?.data || null);
      setSelectedPinRef(null);
      setSelectedSectorId("");
      setSelectedBlockId("");
      setPlotSearchInput("");
      setMatchedPlot(null);
      setPlacedConfirmation("");
      setPlotMatchInfo({ type: "", message: "", matches: [] });
      setHoveredPin(null);
      setHoverData(null);
      setHoverError("");
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to load Plot Detail.", "error");
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  useEffect(() => {
    if (selectedProjectId) {
      loadProjectDetail(selectedProjectId);
    }
  }, [selectedProjectId]);

  const masterSectors = detailData?.sectors || [];
  const masterBlocks = detailData?.blocks || [];
  const plots = detailData?.plots || [];

  const sectorPins = detailData?.plotDetail?.sectorPins || [];
  const blockPins = detailData?.plotDetail?.blockPins || [];
  const plotPins = detailData?.plotDetail?.plotPins || [];

  const sectorById = useMemo(
    () => new Map(masterSectors.map((s) => [String(s._id), s])),
    [masterSectors]
  );
  const blockById = useMemo(
    () => new Map(masterBlocks.map((b) => [String(b._id), b])),
    [masterBlocks]
  );

  const selectedSectorDoc = selectedSectorId ? sectorById.get(selectedSectorId) : null;
  const selectedBlockDoc = selectedBlockId ? blockById.get(selectedBlockId) : null;

  const blocksForSelectedSector = useMemo(() => {
    if (!selectedSectorDoc) return masterBlocks;
    const secName = selectedSectorDoc.name.trim().toLowerCase();
    return masterBlocks.filter(
      (b) => String(b.sectorName || "").trim().toLowerCase() === secName
    );
  }, [masterBlocks, selectedSectorDoc]);

  const plotsForSelectedBlock = useMemo(() => {
    let list = plots;
    if (selectedSectorDoc) {
      const secName = selectedSectorDoc.name.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.sectorId && String(p.sectorId) === String(selectedSectorDoc._id)) ||
          String(p.sectorName || "").trim().toLowerCase() === secName
      );
    }
    if (selectedBlockDoc) {
      const blkName = selectedBlockDoc.name.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.blockId && String(p.blockId) === String(selectedBlockDoc._id)) ||
          String(p.blockName || "").trim().toLowerCase() === blkName
      );
    }
    return list;
  }, [plots, selectedSectorDoc, selectedBlockDoc]);

  const pinByPlotId = useMemo(() => {
    const m = new Map();
    for (const pp of plotPins) {
      if (pp.plotId) m.set(String(pp.plotId), pp);
    }
    return m;
  }, [plotPins]);

  const selectedPin = useMemo(() => {
    if (!selectedPinRef) return null;
    if (selectedPinRef.pinType === "sector") {
      return sectorPins.find((p) => p.id === selectedPinRef.id) || null;
    }
    if (selectedPinRef.pinType === "block") {
      return blockPins.find((p) => p.id === selectedPinRef.id) || null;
    }
    return plotPins.find((p) => p.id === selectedPinRef.id) || null;
  }, [selectedPinRef, sectorPins, blockPins, plotPins]);

  const getNormalizedCoords = (clientX, clientY) => {
    const el = mapBoxRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    return {
      x: Math.max(0, Math.min(100, Number(x.toFixed(3)))),
      y: Math.max(0, Math.min(100, Number(y.toFixed(3)))),
    };
  };

  const handleMapUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedProjectId) return;
    setBusy(true);
    try {
      validateImageFile(file);
      const res = await plotDetailService.uploadMapImage(selectedProjectId, file);
      setDetailData(res.data);
      showToast(res.message || "Map uploaded.");
      await loadProjects(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to upload map.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyPlotNumber = async (rawNumber) => {
    const clean = String(rawNumber || plotSearchInput || "").trim();
    setPlacedConfirmation("");
    if (!clean) {
      setMatchedPlot(null);
      setPlotMatchInfo({ type: "empty", message: "Enter a Plot Number.", matches: [] });
      return;
    }
    try {
      const res = await plotDetailService.matchPlotNumber(
        selectedProjectId,
        clean,
        selectedBlockId
      );
      if (res.matchType === "exact" && res.plot) {
        setMatchedPlot(res.plot);
        setPlotSearchInput(res.plot.plotNumber);
        setPlotMatchInfo({ type: "exact", message: "Plot Master matched.", matches: [res.plot] });
      } else if (res.matchType === "ambiguous") {
        setMatchedPlot(null);
        setPlotMatchInfo({
          type: "ambiguous",
          message: res.message,
          matches: res.matches || [],
        });
      } else {
        setMatchedPlot(null);
        setPlotMatchInfo({
          type: "not_found",
          message: res.message || "Plot not found in Plot Master",
          matches: [],
        });
      }
    } catch (err) {
      setMatchedPlot(null);
      setPlotMatchInfo({
        type: "error",
        message: err.response?.data?.message || "Failed to verify Plot Number.",
        matches: [],
      });
    }
  };

  const handleCanvasClick = async (e) => {
    if (!detailData?.plotDetail?.mapImage || busy) return;
    if (e.target.closest("[data-pin='true']")) return;

    if (!mode.startsWith("place_")) return;
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;

    let payload = null;
    if (mode === "place_sector") {
      if (!selectedSectorId) {
        showToast("Select a Sector from Sector Master first.", "error");
        return;
      }
      payload = { pinType: "sector", sectorId: selectedSectorId, x: coords.x, y: coords.y };
    } else if (mode === "place_block") {
      if (!selectedSectorId || !selectedBlockId) {
        showToast("Select both Sector and Block before placing a Block pin.", "error");
        return;
      }
      payload = {
        pinType: "block",
        sectorId: selectedSectorId,
        blockId: selectedBlockId,
        x: coords.x,
        y: coords.y,
      };
    } else if (mode === "place_plot") {
      if (!matchedPlot?._id) {
        showToast("Select or match a valid Plot Number from Plot Master first.", "error");
        return;
      }
      payload = {
        pinType: "plot",
        sectorId: selectedSectorId || matchedPlot.sectorId || null,
        blockId: selectedBlockId || matchedPlot.blockId || null,
        plotId: matchedPlot._id,
        x: coords.x,
        y: coords.y,
      };
    }

    if (!payload) return;
    setBusy(true);
    try {
      const res = await plotDetailService.placePin(selectedProjectId, payload);
      setDetailData(res.data);
      setSelectedPinRef({ pinType: payload.pinType, id: res.pinId });
      if (payload.pinType === "plot" && matchedPlot?.plotNumber) {
        setPlacedConfirmation(`Plot ${matchedPlot.plotNumber} verified and pinned`);
        setMatchedPlot(null);
        setPlotMatchInfo({ type: "", message: "", matches: [] });
      }
      setMode("select");
      showToast(res.message || "Pin placed.");
      await loadProjects(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to place pin.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleCanvasMouseDown = (e) => {
    if (!detailData?.plotDetail?.mapImage) return;
    if (mode === "select" && !e.target.closest("[data-pin='true']")) {
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    }
  };

  const handleCanvasMouseMove = (e) => {
    if (isPanning && mode === "select") {
      setPan({ x: e.clientX - panStartRef.current.x, y: e.clientY - panStartRef.current.y });
      return;
    }
    if (draggingPin && mode === "move") {
      const coords = getNormalizedCoords(e.clientX, e.clientY);
      if (coords) {
        setDraggingPin((prev) => (prev ? { ...prev, x: coords.x, y: coords.y } : null));
      }
    }
  };

  const handleCanvasMouseUp = async () => {
    if (isPanning) setIsPanning(false);
    if (draggingPin && mode === "move") {
      const pinToSave = draggingPin;
      setDraggingPin(null);
      setBusy(true);
      try {
        const res = await plotDetailService.movePin(
          selectedProjectId,
          pinToSave.pinType,
          pinToSave.id,
          { x: pinToSave.x, y: pinToSave.y }
        );
        setDetailData(res.data);
        showToast("Pin moved.");
      } catch (err) {
        showToast(err.response?.data?.message || "Failed to move pin.", "error");
      } finally {
        setBusy(false);
      }
    }
  };

  const confirmDeletePin = async () => {
    if (!deleteConfirmPin) return;
    setBusy(true);
    try {
      const res = await plotDetailService.deletePin(
        selectedProjectId,
        deleteConfirmPin.pinType,
        deleteConfirmPin.id
      );
      setDetailData(res.data);
      if (selectedPinRef?.id === deleteConfirmPin.id) {
        setSelectedPinRef(null);
      }
      setDeleteConfirmPin(null);
      showToast(res.message || "Pin deleted.");
      await loadProjects(selectedProjectId);
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete pin.", "error");
    } finally {
      setBusy(false);
    }
  };

  const focusPinOnMap = (pinType, pin) => {
    if (!pin) return;
    setMode("select");
    setSelectedPinRef({ pinType, id: pin.id });
    setZoom((z) => Math.max(z, 1.5));
    mapContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleLocatePlotOnMap = (e) => {
    e.preventDefault();
    const q = mapLocateQuery.trim().toLowerCase();
    if (!q) return;
    const found = plotPins.find(
      (pp) => String(pp.linkedPlot?.plotNumber || pp.label || "").trim().toLowerCase() === q
    );
    if (!found) {
      showToast(`No placed Plot pin found for "${mapLocateQuery.trim()}".`, "error");
      return;
    }
    focusPinOnMap("plot", found);
  };

  // Searchable inventory grouped by Sector -> Block -> Plot Number
  const groupedInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    const filtered = plots.filter((p) => {
      if (!q) return true;
      const plcText = formatPlcText(p).toLowerCase();
      return (
        String(p.plotNumber || "").toLowerCase().includes(q) ||
        String(p.sectorName || "").toLowerCase().includes(q) ||
        String(p.blockName || "").toLowerCase().includes(q) ||
        String(p.status || "").toLowerCase().includes(q) ||
        String(p.bookingStatus || "").toLowerCase().includes(q) ||
        String(p.customerName || "").toLowerCase().includes(q) ||
        String(p.bookingNo || "").toLowerCase().includes(q) ||
        plcText.includes(q)
      );
    });

    const sectorMap = new Map();
    for (const p of filtered) {
      const sec = p.sectorName?.trim() || "Unassigned Sector";
      const blk = p.blockName?.trim() || "Unassigned Block";
      if (!sectorMap.has(sec)) sectorMap.set(sec, new Map());
      const blockMap = sectorMap.get(sec);
      if (!blockMap.has(blk)) blockMap.set(blk, []);
      blockMap.get(blk).push(p);
    }

    return Array.from(sectorMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([sectorName, blockMap]) => ({
        sectorName,
        blocks: Array.from(blockMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([blockName, items]) => ({
            blockName,
            plots: [...items].sort((a, b) =>
              String(a.plotNumber || "").localeCompare(String(b.plotNumber || ""), undefined, {
                numeric: true,
                sensitivity: "base",
              })
            ),
          })),
      }));
  }, [plots, inventorySearch]);

  const mapPath = detailData?.plotDetail?.mapImage || "";
  const mapSrc = mapPath
    ? mapPath.startsWith("http") || mapPath.startsWith("data:")
      ? mapPath
      : `${API_ORIGIN}${mapPath}`
    : "";

  const clearHoverSoon = () => {
    if (hoverLeaveTimerRef.current) clearTimeout(hoverLeaveTimerRef.current);
    hoverLeaveTimerRef.current = setTimeout(() => {
      setHoveredPin(null);
      setHoverData(null);
      setHoverError("");
      setHoverLoading(false);
    }, 120);
  };

  const keepHoverAlive = () => {
    if (hoverLeaveTimerRef.current) {
      clearTimeout(hoverLeaveTimerRef.current);
      hoverLeaveTimerRef.current = null;
    }
  };

  const handlePinHoverEnter = async (clientX, clientY, pinType, pin) => {
    if (!selectedProjectId || !pin?.id) return;
    keepHoverAlive();

    const tooltipW = 280;
    const tooltipH = pinType === "plot" ? 310 : 140;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const left = clientX + 16 + tooltipW > vw ? Math.max(8, clientX - tooltipW - 12) : clientX + 16;
    const top = clientY + 16 + tooltipH > vh ? Math.max(8, vh - tooltipH - 12) : clientY + 16;

    const reqId = ++hoverReqIdRef.current;
    setHoveredPin({ pinType, id: pin.id, x: left, y: top });
    setHoverLoading(true);
    setHoverError("");
    setHoverData(null);

    try {
      const res = await plotDetailService.getPinDetails(selectedProjectId, pinType, pin.id);
      if (hoverReqIdRef.current !== reqId) return;
      setHoverData(res?.data || null);
    } catch (err) {
      if (hoverReqIdRef.current !== reqId) return;
      setHoverError(err.response?.data?.message || "Failed to load live pin details.");
    } finally {
      if (hoverReqIdRef.current === reqId) {
        setHoverLoading(false);
      }
    }
  };

  const pinLabelSlots = useMemo(() => {
    const slots = new Map();
    const z = Math.max(1, zoom * 0.9);
    const placed = [];

    const sorted = [...plotPins].sort((a, b) => a.x - b.x || a.y - b.y);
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
  }, [plotPins, zoom]);

  const renderPinPosition = (pin) => {
    if (draggingPin && draggingPin.id === pin.id && draggingPin.pinType === pin.pinType) {
      return { x: draggingPin.x, y: draggingPin.y };
    }
    return { x: pin.x, y: pin.y };
  };

  return (
    <div className="p-4 sm:p-6 space-y-4">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#5A0000] text-white flex items-center justify-center shadow-sm">
            <MapIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Plot Detail — Interactive Pin Map
            </h1>
            <p className="text-xs text-slate-500">
              Select existing Sector, Block & Plot Master records and place pins on the project map
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            disabled={loadingProjects}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 min-w-[230px]"
          >
            {projects.length === 0 && <option value="">No Existing Projects Found</option>}
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.totalPlots} plots{p.hasMap ? ", Map ✓" : ""})
              </option>
            ))}
          </select>

          {selectedProjectId && (
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{mapSrc ? "Replace Map" : "Upload Map"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleMapUpload}
                className="hidden"
              />
            </label>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast.text && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
            toast.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          {toast.type === "error" ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Controls: Place Master Pin + Selected Pin (Above Map) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Place Pin Workflow */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Place Master Pin
            </h2>
            <div className="flex gap-1">
              {[
                { key: "sector", label: "Sector" },
                { key: "block", label: "Block" },
                { key: "plot", label: "Plot" },
              ].map((lvl) => (
                <button
                  key={lvl.key}
                  type="button"
                  onClick={() => {
                    setPinLevel(lvl.key);
                    setMode("select");
                  }}
                  className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    pinLevel === lvl.key
                      ? "bg-[#5A0000] text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end text-xs">
            {/* 1. Sector Selector */}
            <div className="space-y-1">
              <label className="block font-semibold text-slate-700">
                1. Existing Sector (Sector Master)
              </label>
              <select
                value={selectedSectorId}
                onChange={(e) => {
                  setSelectedSectorId(e.target.value);
                  setSelectedBlockId("");
                  setMatchedPlot(null);
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="">
                  {pinLevel === "plot" ? "-- All Sectors --" : "-- Select Sector --"}
                </option>
                {masterSectors.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 2. Block Selector */}
            {(pinLevel === "block" || pinLevel === "plot") && (
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  2. Existing Block (Block Master)
                </label>
                <select
                  value={selectedBlockId}
                  onChange={(e) => {
                    setSelectedBlockId(e.target.value);
                    setMatchedPlot(null);
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                >
                  <option value="">
                    {pinLevel === "plot" ? "-- All Blocks --" : "-- Select Block --"}
                  </option>
                  {blocksForSelectedSector.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}{!selectedSectorId && b.sectorName ? ` (${b.sectorName})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* 3. Plot Number (Plot Master) */}
            {pinLevel === "plot" && (
              <div className="space-y-1">
                <label className="block font-semibold text-slate-700">
                  3. Plot Number (Plot Master)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    list="plot-master-datalist"
                    value={plotSearchInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPlotSearchInput(val);
                      setPlacedConfirmation("");
                      const exact = plotsForSelectedBlock.find(
                        (p) =>
                          String(p.plotNumber || "").trim().toLowerCase() ===
                          val.trim().toLowerCase()
                      );
                      if (
                        exact &&
                        plotsForSelectedBlock.filter(
                          (p) =>
                            String(p.plotNumber || "").trim().toLowerCase() ===
                            val.trim().toLowerCase()
                        ).length === 1
                      ) {
                        setMatchedPlot(exact);
                        setPlotMatchInfo({
                          type: "exact",
                          message: "Plot Master matched.",
                          matches: [exact],
                        });
                      } else {
                        setMatchedPlot(null);
                      }
                    }}
                    placeholder="Search or enter Plot Number..."
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerifyPlotNumber(plotSearchInput)}
                    className="px-3 py-2 rounded-lg bg-slate-800 text-white font-semibold cursor-pointer shrink-0"
                  >
                    Verify
                  </button>
                </div>
                <datalist id="plot-master-datalist">
                  {plotsForSelectedBlock.map((p) => (
                    <option key={p._id} value={p.plotNumber}>
                      {p.sectorName} / {p.blockName} ({p.bookingStatus || p.status})
                    </option>
                  ))}
                </datalist>
              </div>
            )}

            {/* Action button for Sector / Block */}
            {pinLevel === "sector" && (
              <div className="md:col-span-2">
                <button
                  type="button"
                  disabled={!mapSrc || !selectedSectorId || busy}
                  onClick={() => setMode("place_sector")}
                  className="w-full py-2 px-4 rounded-lg bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  Click Map to Place Sector Pin
                </button>
              </div>
            )}

            {pinLevel === "block" && (
              <div>
                <button
                  type="button"
                  disabled={!mapSrc || !selectedSectorId || !selectedBlockId || busy}
                  onClick={() => setMode("place_block")}
                  className="w-full py-2 px-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  Click Map to Place Block Pin
                </button>
              </div>
            )}

            {/* Live Pin Hover Popover */}
            {hoveredPin && (
              <div
                onMouseEnter={keepHoverAlive}
                onMouseLeave={clearHoverSoon}
                style={{ left: hoveredPin.x, top: hoveredPin.y, width: 276 }}
                className="fixed z-50 bg-slate-900 text-white text-[11px] rounded-xl p-3 shadow-2xl border border-slate-700 space-y-1.5"
              >
                {hoverLoading ? (
                  <div className="flex items-center gap-2 text-slate-300 py-1">
                    <span className="w-3 h-3 rounded-full border-2 border-slate-400 border-t-white animate-spin" />
                    <span>Fetching live {hoveredPin.pinType} details...</span>
                  </div>
                ) : hoverError ? (
                  <div className="text-red-300 font-medium">{hoverError}</div>
                ) : hoverData?.pinType === "sector" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs text-purple-300 border-b border-slate-700 pb-1">
                      Sector: {hoverData.sectorName}
                    </div>
                    <div>Project: {hoverData.projectName}</div>
                    <div>Blocks in Sector: {hoverData.blocksCount ?? 0}</div>
                    <div>Plots in Sector: {hoverData.plotsCount ?? 0}</div>
                  </div>
                ) : hoverData?.pinType === "block" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs text-sky-300 border-b border-slate-700 pb-1">
                      Block: {hoverData.blockName}
                    </div>
                    <div>Project: {hoverData.projectName}</div>
                    <div>Sector: {hoverData.sectorName || "—"}</div>
                    <div>Plots in Block: {hoverData.plotsCount ?? 0}</div>
                  </div>
                ) : hoverData?.pinType === "plot" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs border-b border-slate-700 pb-1 flex items-center justify-between gap-2">
                      <span>Plot {hoverData.plotNumber}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 text-[10px]">
                        {hoverData.bookingStatus || hoverData.plotStatus}
                      </span>
                    </div>
                    <div>Project: {hoverData.projectName || "—"}</div>
                    <div>
                      Sector / Block: {hoverData.sectorName || "—"} / {hoverData.blockName || "—"}
                    </div>
                    <div>Size: {hoverData.plotSize || hoverData.dimension || "—"}</div>
                    <div>
                      Length × Width:{" "}
                      {hoverData.length || hoverData.width
                        ? `${hoverData.length || "—"} × ${hoverData.width || "—"}`
                        : hoverData.dimension || "—"}
                    </div>
                    <div>
                      Area: {hoverData.areaSqFt || 0} {hoverData.unit || "Sq/Ft"}
                    </div>
                    <div>PLC: {formatPlcText(hoverData)}</div>
                    <div>Plot Status: {hoverData.plotStatus || "Available"}</div>
                    <div>Booking Status: {hoverData.bookingStatus || hoverData.plotStatus || "Available"}</div>
                    {hoverData.customerName && <div>Customer: {hoverData.customerName}</div>}
                    {hoverData.customerMobile && <div>Mobile: {hoverData.customerMobile}</div>}
                    {hoverData.bookingNo && <div>Booking No: {hoverData.bookingNo}</div>}
                    {hoverData.bookingDate && (
                      <div>
                        Booking Date:{" "}
                        {new Date(hoverData.bookingDate).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {pinLevel === "plot" && (
            <div className="space-y-2.5 text-xs">
              {plotMatchInfo.type && plotMatchInfo.type !== "exact" && (
                <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700 space-y-1">
                  <div>{plotMatchInfo.message}</div>
                  {plotMatchInfo.matches?.length > 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                      {plotMatchInfo.matches.map((m) => (
                        <button
                          key={m._id}
                          type="button"
                          onClick={() => {
                            setMatchedPlot(m);
                            setPlotSearchInput(m.plotNumber);
                            setPlotMatchInfo({
                              type: "exact",
                              message: "Plot Master matched.",
                              matches: [m],
                            });
                          }}
                          className="w-full text-left px-2 py-1 rounded bg-white border border-red-200 hover:bg-red-100 text-[11px] font-semibold text-slate-800 cursor-pointer"
                        >
                          {m.plotNumber} — {m.sectorName || "—"} / {m.blockName || "—"} (
                          {m.bookingStatus || m.status})
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {placedConfirmation && (
                <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{placedConfirmation}</span>
                </div>
              )}

              {matchedPlot && <LivePlotFields plot={matchedPlot} />}

              <button
                type="button"
                disabled={!mapSrc || !matchedPlot?._id || busy}
                onClick={() => setMode("place_plot")}
                className="w-full py-2 rounded-lg bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                Click Map to Place Plot Pin
              </button>
            </div>
          )}
        </div>

        {/* Selected Pin Inspector */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#5A0000]" />
              <span>Selected Pin</span>
            </h2>
            {selectedPin && (
              <button
                type="button"
                onClick={() =>
                  setDeleteConfirmPin({
                    pinType: selectedPin.pinType,
                    id: selectedPin.id,
                    label: selectedPin.label,
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Pin</span>
              </button>
            )}
          </div>

          {!selectedPin ? (
            <p className="text-xs text-slate-500">
              Click any pin on the map (or click a mapped row in the inventory below) to inspect its live details.
            </p>
          ) : selectedPin.pinType === "sector" ? (
            <div className="text-xs space-y-1">
              <div>
                Type: <strong className="text-purple-700">Sector Pin</strong>
              </div>
              <div>
                Sector: <strong>{selectedPin.linkedSector?.name || selectedPin.label}</strong>
              </div>
              <div className="text-slate-500">
                Coordinates: ({selectedPin.x}%, {selectedPin.y}%)
              </div>
            </div>
          ) : selectedPin.pinType === "block" ? (
            <div className="text-xs space-y-1">
              <div>
                Type: <strong className="text-sky-700">Block Pin</strong>
              </div>
              <div>
                Block: <strong>{selectedPin.linkedBlock?.name || selectedPin.label}</strong>
              </div>
              <div>
                Sector: <strong>{selectedPin.linkedSector?.name || "—"}</strong>
              </div>
              <div className="text-slate-500">
                Coordinates: ({selectedPin.x}%, {selectedPin.y}%)
              </div>
            </div>
          ) : (
            <LivePlotFields plot={selectedPin.linkedPlot} />
          )}
        </div>
      </div>

      {/* Full-Width Map Canvas */}
      <div
        ref={mapContainerRef}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
      >
          {/* Toolbar */}
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode("select")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  mode === "select"
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-300 text-slate-700"
                }`}
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span>Select / Pan</span>
              </button>
              <button
                type="button"
                disabled={!mapSrc}
                onClick={() => setMode("move")}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                  mode === "move"
                    ? "bg-[#5A0000] text-white"
                    : "bg-white border border-slate-300 text-slate-700"
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>Move Pin</span>
              </button>

              <form onSubmit={handleLocatePlotOnMap} className="flex items-center gap-1 ml-1">
                <input
                  type="text"
                  value={mapLocateQuery}
                  onChange={(e) => setMapLocateQuery(e.target.value)}
                  placeholder="Locate Plot No..."
                  className="px-2.5 py-1 text-xs rounded-md border border-slate-300 bg-white w-32"
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded-md bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Find
                </button>
              </form>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                className="p-1.5 rounded border border-slate-300 bg-white text-slate-700 cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-semibold text-slate-700 min-w-[40px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="p-1.5 rounded border border-slate-300 bg-white text-slate-700 cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
                title="Fit Map to Screen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fit</span>
              </button>
            </div>
          </div>

          {mode.startsWith("place_") && (
            <div className="px-4 py-1.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 font-semibold flex items-center justify-between">
              <span>
                Click anywhere on the map to place the{" "}
                {mode === "place_sector"
                  ? `Sector pin (${selectedSectorDoc?.name || ""})`
                  : mode === "place_block"
                  ? `Block pin (${selectedBlockDoc?.name || ""})`
                  : `Plot pin (${matchedPlot?.plotNumber || ""})`}
                .
              </span>
              <button
                type="button"
                onClick={() => setMode("select")}
                className="text-amber-800 underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Canvas */}
          <div className="relative h-[520px] bg-slate-100 overflow-hidden select-none flex items-center justify-center">
            {loadingDetail ? (
              <div className="text-xs font-semibold text-slate-500">Loading project map...</div>
            ) : !mapSrc ? (
              <div className="text-center p-6 max-w-sm">
                <MapIcon className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-700">No map uploaded for this project</p>
                <p className="text-xs text-slate-500 mt-1">
                  Click <strong>Upload Map</strong> above to upload a site layout image.
                </p>
              </div>
            ) : (
              <div
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: "center center",
                }}
                className={`relative inline-block max-w-full max-h-full ${
                  mode === "select"
                    ? "cursor-grab active:cursor-grabbing"
                    : mode === "move"
                    ? "cursor-move"
                    : "cursor-crosshair"
                }`}
                onClick={handleCanvasClick}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onMouseLeave={handleCanvasMouseUp}
              >
                <div ref={mapBoxRef} className="relative inline-block">
                  <img
                    src={mapSrc}
                    alt={detailData?.project?.name || "Project Map"}
                    draggable={false}
                    className="max-h-[490px] w-auto block pointer-events-none"
                  />

                  {/* Sector Pins */}
                  {sectorPins.map((sp) => {
                    const pos = renderPinPosition(sp);
                    const isSelected = selectedPinRef?.pinType === "sector" && selectedPinRef.id === sp.id;
                    return (
                      <div
                        key={sp.id}
                        data-pin="true"
                        style={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          transform: `translate(-50%, -100%) scale(${1 / Math.max(0.85, Math.min(1.6, zoom * 0.9))})`,
                          transformOrigin: "bottom center",
                        }}
                        onMouseDown={(e) => {
                          if (mode === "move") {
                            e.stopPropagation();
                            setDraggingPin({ pinType: "sector", id: sp.id, x: sp.x, y: sp.y });
                          }
                        }}
                        onMouseEnter={(e) => {
                          if (!draggingPin) handlePinHoverEnter(e.clientX, e.clientY, "sector", sp);
                        }}
                        onMouseLeave={clearHoverSoon}
                        onTouchEnd={(e) => {
                          const t = e.changedTouches?.[0];
                          if (t) handlePinHoverEnter(t.clientX, t.clientY, "sector", sp);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPinRef({ pinType: "sector", id: sp.id });
                        }}
                        className={`absolute z-10 flex flex-col items-center cursor-pointer ${
                          isSelected ? "z-30" : ""
                        }`}
                      >
                        <span
                          className={`mb-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap shadow-sm border ${
                            isSelected
                              ? "bg-purple-900 text-white border-white ring-2 ring-purple-400"
                              : "bg-purple-700 text-white border-purple-900/30"
                          }`}
                        >
                          {sp.label}
                        </span>
                        <Layers className="w-5 h-5 text-purple-700 fill-purple-200 drop-shadow" />
                      </div>
                    );
                  })}

                  {/* Block Pins */}
                  {blockPins.map((bp) => {
                    const pos = renderPinPosition(bp);
                    const isSelected = selectedPinRef?.pinType === "block" && selectedPinRef.id === bp.id;
                    return (
                      <div
                        key={bp.id}
                        data-pin="true"
                        style={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          transform: `translate(-50%, -100%) scale(${1 / Math.max(0.85, Math.min(1.6, zoom * 0.9))})`,
                          transformOrigin: "bottom center",
                        }}
                        onMouseDown={(e) => {
                          if (mode === "move") {
                            e.stopPropagation();
                            setDraggingPin({ pinType: "block", id: bp.id, x: bp.x, y: bp.y });
                          }
                        }}
                        onMouseEnter={(e) => {
                          if (!draggingPin) handlePinHoverEnter(e.clientX, e.clientY, "block", bp);
                        }}
                        onMouseLeave={clearHoverSoon}
                        onTouchEnd={(e) => {
                          const t = e.changedTouches?.[0];
                          if (t) handlePinHoverEnter(t.clientX, t.clientY, "block", bp);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPinRef({ pinType: "block", id: bp.id });
                        }}
                        className={`absolute z-10 flex flex-col items-center cursor-pointer ${
                          isSelected ? "z-30" : ""
                        }`}
                      >
                        <span
                          className={`mb-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap shadow-sm border ${
                            isSelected
                              ? "bg-sky-900 text-white border-white ring-2 ring-sky-400"
                              : "bg-sky-700 text-white border-sky-900/30"
                          }`}
                        >
                          {bp.label}
                        </span>
                        <Grid2X2 className="w-4 h-4 text-sky-700 fill-sky-200 drop-shadow" />
                      </div>
                    );
                  })}

                  {/* Plot Pins (Permanent Plot Number Label with anti-overlap staggering) */}
                  {plotPins.map((pp) => {
                    const pos = renderPinPosition(pp);
                    const isSelected = selectedPinRef?.pinType === "plot" && selectedPinRef.id === pp.id;
                    const style = getStatusStyle(pp.linkedPlot?.status);
                    const slot = pinLabelSlots.get(pp.id) || "above";
                    const labelPosClass =
                      slot === "below"
                        ? "top-full mt-0.5"
                        : slot === "above-high"
                        ? "bottom-full mb-3.5"
                        : slot === "below-low"
                        ? "top-full mt-3.5"
                        : "bottom-full mb-0.5";

                    return (
                      <div
                        key={pp.id}
                        data-pin="true"
                        style={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          transform: `translate(-50%, -100%) scale(${1 / Math.max(0.85, Math.min(2, zoom * 0.9))})`,
                          transformOrigin: "bottom center",
                        }}
                        onMouseDown={(e) => {
                          if (mode === "move") {
                            e.stopPropagation();
                            setDraggingPin({ pinType: "plot", id: pp.id, x: pp.x, y: pp.y });
                          }
                        }}
                        onMouseEnter={(e) => {
                          if (!draggingPin) handlePinHoverEnter(e.clientX, e.clientY, "plot", pp);
                        }}
                        onMouseLeave={clearHoverSoon}
                        onTouchEnd={(e) => {
                          const t = e.changedTouches?.[0];
                          if (t) handlePinHoverEnter(t.clientX, t.clientY, "plot", pp);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPinRef({ pinType: "plot", id: pp.id });
                        }}
                        className={`absolute z-20 flex flex-col items-center cursor-pointer ${
                          isSelected ? "z-40" : ""
                        }`}
                      >
                        <span
                          className={`absolute left-1/2 -translate-x-1/2 ${labelPosClass} px-1 py-[1px] rounded-[3px] text-[8.5px] leading-none font-extrabold whitespace-nowrap shadow-xs border ${
                            isSelected
                              ? "bg-slate-900 text-white border-white ring-2 ring-amber-400"
                              : "bg-white/95 text-slate-900 border-slate-400"
                          }`}
                        >
                          {pp.linkedPlot?.plotNumber || pp.label}
                        </span>
                        <MapPin
                          className="w-4 h-4 drop-shadow"
                          style={{ color: style.pin, fill: style.pin }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Pin Hover Popover */}
            {hoveredPin && (
              <div
                onMouseEnter={keepHoverAlive}
                onMouseLeave={clearHoverSoon}
                style={{ left: hoveredPin.x, top: hoveredPin.y, width: 276 }}
                className="fixed z-50 bg-slate-900 text-white text-[11px] rounded-xl p-3 shadow-2xl border border-slate-700 space-y-1.5"
              >
                {hoverLoading ? (
                  <div className="flex items-center gap-2 text-slate-300 py-1">
                    <span className="w-3 h-3 rounded-full border-2 border-slate-400 border-t-white animate-spin" />
                    <span>Fetching live {hoveredPin.pinType} details...</span>
                  </div>
                ) : hoverError ? (
                  <div className="text-red-300 font-medium">{hoverError}</div>
                ) : hoverData?.pinType === "sector" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs text-purple-300 border-b border-slate-700 pb-1">
                      Sector: {hoverData.sectorName}
                    </div>
                    <div>Project: {hoverData.projectName}</div>
                    <div>Blocks in Sector: {hoverData.blocksCount ?? 0}</div>
                    <div>Plots in Sector: {hoverData.plotsCount ?? 0}</div>
                  </div>
                ) : hoverData?.pinType === "block" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs text-sky-300 border-b border-slate-700 pb-1">
                      Block: {hoverData.blockName}
                    </div>
                    <div>Project: {hoverData.projectName}</div>
                    <div>Sector: {hoverData.sectorName || "—"}</div>
                    <div>Plots in Block: {hoverData.plotsCount ?? 0}</div>
                  </div>
                ) : hoverData?.pinType === "plot" ? (
                  <div className="space-y-1">
                    <div className="font-bold text-xs border-b border-slate-700 pb-1 flex items-center justify-between gap-2">
                      <span>Plot {hoverData.plotNumber}</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 text-[10px]">
                        {hoverData.bookingStatus || hoverData.plotStatus}
                      </span>
                    </div>
                    <div>Project: {hoverData.projectName || "—"}</div>
                    <div>
                      Sector / Block: {hoverData.sectorName || "—"} / {hoverData.blockName || "—"}
                    </div>
                    <div>Size: {hoverData.plotSize || hoverData.dimension || "—"}</div>
                    <div>
                      Length × Width:{" "}
                      {hoverData.length || hoverData.width
                        ? `${hoverData.length || "—"} × ${hoverData.width || "—"}`
                        : hoverData.dimension || "—"}
                    </div>
                    <div>
                      Area: {hoverData.areaSqFt || 0} {hoverData.unit || "Sq/Ft"}
                    </div>
                    <div>PLC: {formatPlcText(hoverData)}</div>
                    <div>Plot Status: {hoverData.plotStatus || "Available"}</div>
                    <div>Booking Status: {hoverData.bookingStatus || hoverData.plotStatus || "Available"}</div>
                    {hoverData.customerName && <div>Customer: {hoverData.customerName}</div>}
                    {hoverData.customerMobile && <div>Mobile: {hoverData.customerMobile}</div>}
                    {hoverData.bookingNo && <div>Booking No: {hoverData.bookingNo}</div>}
                    {hoverData.bookingDate && (
                      <div>
                        Booking Date:{" "}
                        {new Date(hoverData.bookingDate).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="px-4 py-2 border-t border-slate-200 bg-white flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 text-purple-700">
              <Layers className="w-3.5 h-3.5" /> Sector Pin ({sectorPins.length})
            </span>
            <span className="inline-flex items-center gap-1 text-sky-700">
              <Grid2X2 className="w-3.5 h-3.5" /> Block Pin ({blockPins.length})
            </span>
            {["Available", "Booked", "On Hold", "Registered", "Cancelled"].map((st) => (
              <span key={st} className="inline-flex items-center gap-1 text-slate-700">
                <MapPin className="w-3.5 h-3.5" style={{ color: STATUS_COLORS[st].pin }} />
                {st}
              </span>
            ))}
          </div>
        </div>

      {/* Full-width Searchable Inventory: Project -> Sector -> Block -> Plot Number */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Plot Inventory ({detailData?.project?.name || "Project"} → Sector → Block → Plot Number)
            </h2>
            <p className="text-xs text-slate-500">
              Total Plots: <strong>{plots.length}</strong> · Mapped:{" "}
              <strong className="text-emerald-700">{pinByPlotId.size}</strong> · Unmapped:{" "}
              <strong className="text-slate-700">{Math.max(0, plots.length - pinByPlotId.size)}</strong>
              {" "}— Click any mapped row to focus its pin on the map.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inventorySearch}
              onChange={(e) => setInventorySearch(e.target.value)}
              placeholder="Search Plot, Sector, Block, PLC, Status, Customer..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>

        {loadingDetail ? (
          <div className="text-xs text-slate-500 py-4">Loading inventory...</div>
        ) : groupedInventory.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">No matching plots found.</div>
        ) : (
          <div className="space-y-4">
            {groupedInventory.map((sectorGroup) => (
              <div
                key={sectorGroup.sectorName}
                className="border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-xs font-bold text-slate-800">
                  Sector: {sectorGroup.sectorName}
                </div>
                <div className="divide-y divide-slate-200">
                  {sectorGroup.blocks.map((blockGroup) => (
                    <div key={blockGroup.blockName} className="p-3 space-y-2">
                      <div className="text-xs font-semibold text-slate-700">
                        Block: {blockGroup.blockName} ({blockGroup.plots.length} plots)
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                              <th className="py-2 px-2.5 font-semibold">Plot No</th>
                              <th className="py-2 px-2.5 font-semibold">Plot Size</th>
                              <th className="py-2 px-2.5 font-semibold">Area</th>
                              <th className="py-2 px-2.5 font-semibold">PLC</th>
                              <th className="py-2 px-2.5 font-semibold">Booking Status</th>
                              <th className="py-2 px-2.5 font-semibold">Customer / Booking No</th>
                              <th className="py-2 px-2.5 font-semibold">Pin Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {blockGroup.plots.map((p) => {
                              const pin = pinByPlotId.get(String(p._id));
                              const displayStatus = p.bookingStatus || p.status || "Available";
                              return (
                                <tr
                                  key={p._id}
                                  onClick={() => pin && focusPinOnMap("plot", pin)}
                                  className={
                                    pin
                                      ? "hover:bg-amber-50/70 cursor-pointer"
                                      : "hover:bg-slate-50"
                                  }
                                >
                                  <td className="py-2 px-2.5 font-bold text-slate-900">{p.plotNumber}</td>
                                  <td className="py-2 px-2.5 text-slate-700">
                                    {p.plotSize || p.dimension || "—"}
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-700">
                                    {p.areaSqFt || 0} {p.unit || "Sq/Ft"}
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-700">{formatPlcText(p)}</td>
                                  <td className="py-2 px-2.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                        getStatusStyle(p.status || displayStatus).badge
                                      }`}
                                    >
                                      {displayStatus}
                                    </span>
                                  </td>
                                  <td className="py-2 px-2.5 text-slate-700">
                                    {p.customerName || p.bookingNo
                                      ? `${p.customerName || ""}${p.bookingNo ? ` (${p.bookingNo})` : ""}`
                                      : "—"}
                                  </td>
                                  <td className="py-2 px-2.5">
                                    {pin ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                        <MapPin className="w-3 h-3" />
                                        Mapped
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                        Unmapped
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 bg-red-700 text-white font-bold text-sm">
              Confirm Pin Deletion
            </div>
            <div className="p-5 text-xs text-slate-700 space-y-2">
              <p>
                Are you sure you want to delete the{" "}
                <strong>{deleteConfirmPin.pinType}</strong> pin{" "}
                <strong>"{deleteConfirmPin.label}"</strong> from the map?
              </p>
              <p className="text-slate-500">
                This will only remove the map pin; the Master record will not be deleted.
              </p>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmPin(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmDeletePin}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {busy ? "Deleting..." : "Delete Pin"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
