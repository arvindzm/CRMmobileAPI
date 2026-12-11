import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  List,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
  Layers,
  Save,
  Loader2,
  Calculator,
  PlusCircle,
  Hash,
  Sparkles,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export const PLOT_TYPE_OPTIONS = ["Regular Plot", "Non-Regular Plot"];

export const PLOT_STATUS_OPTIONS = [
  "Available",
  "Booked",
  "On Hold",
  "Registered",
  "Cancelled",
];

export default function PlotMaster() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  // Loading & Submission States
  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [loadingMasters, setLoadingMasters] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Database-driven Master options
  const [projects, setProjects] = useState([]);
  const [allSectors, setAllSectors] = useState([]);
  const [allBlocks, setAllBlocks] = useState([]);
  const [plotSizes, setPlotSizes] = useState([]);
  const [plcOptions, setPlcOptions] = useState([]);
  const [prefixOptions, setPrefixOptions] = useState([
    "P-",
    "PL-",
    "PLOT-",
    "BLK-",
    "A-",
    "B-",
    "C-",
    "D-",
    "SEC-",
  ]);

  // Form State
  const [formData, setFormData] = useState({
    plotType: "Regular Plot",
    projectId: "",
    siteName: "",
    sectorId: "",
    sectorName: "",
    blockId: "",
    blockName: "",
    plotRate: "",
    plotSizeId: "",
    plotSize: "",
    areaSqFt: 0,
    unit: "Sq/Ft",
    measurementUnit: "Sq/Ft",
    bookingAmount: "",
    allotmentPercent: "0",
    status: "Available",
    prefix: "P-",
    fromPlot: "1",
    toPlot: "1",
    plotNumber: "",
    facing: "",
    remarks: "",
  });

  // Selected Applicable PLCs: map of plcId -> boolean
  const [selectedPlcs, setSelectedPlcs] = useState({});

  // 1. Fetch Masters from MongoDB
  const fetchMasters = useCallback(async () => {
    try {
      setLoadingMasters(true);
      const [projRes, secRes, blkRes, sizeRes, plcRes, prefixRes] =
        await Promise.allSettled([
          api.get("/projects"),
          api.get("/sectors"),
          api.get("/blocks"),
          api.get("/plot-sizes"),
          api.get("/plc"),
          api.get("/plots/prefixes"),
        ]);

      if (projRes.status === "fulfilled" && projRes.value?.data?.success) {
        setProjects(projRes.value.data.projects || []);
      }
      if (secRes.status === "fulfilled" && secRes.value?.data?.success) {
        setAllSectors(secRes.value.data.sectors || []);
      }
      if (blkRes.status === "fulfilled" && blkRes.value?.data?.success) {
        setAllBlocks(blkRes.value.data.blocks || []);
      }
      if (sizeRes.status === "fulfilled" && sizeRes.value?.data?.success) {
        setPlotSizes(sizeRes.value.data.plotSizes || []);
      }
      if (plcRes.status === "fulfilled" && plcRes.value?.data?.success) {
        setPlcOptions(plcRes.value.data.plcs || []);
      }
      if (prefixRes.status === "fulfilled" && prefixRes.value?.data?.success) {
        const backendPrefixes = prefixRes.value.data.prefixes || [];
        if (backendPrefixes.length > 0) {
          setPrefixOptions(backendPrefixes);
        }
      }
    } catch (err) {
      console.error("Error loading master options from MongoDB:", err);
      setFeedback({
        type: "error",
        text: "Failed to load location masters from database.",
      });
    } finally {
      setLoadingMasters(false);
    }
  }, []);

  useEffect(() => {
    fetchMasters();
  }, [fetchMasters]);

  // 2. Filter Sectors by selected Project
  const filteredSectors = useMemo(() => {
    if (!formData.siteName) return [];
    return allSectors.filter(
      (s) =>
        String(s.siteName || "")
          .trim()
          .toLowerCase() === formData.siteName.trim().toLowerCase()
    );
  }, [allSectors, formData.siteName]);

  // 3. Filter Blocks by selected Project & Sector
  const filteredBlocks = useMemo(() => {
    if (!formData.siteName) return [];
    return allBlocks.filter((b) => {
      const matchSite =
        String(b.siteName || "")
          .trim()
          .toLowerCase() === formData.siteName.trim().toLowerCase();
      if (!formData.sectorName) return matchSite;
      const matchSector =
        String(b.sectorName || "")
          .trim()
          .toLowerCase() === formData.sectorName.trim().toLowerCase();
      return matchSite && matchSector;
    });
  }, [allBlocks, formData.siteName, formData.sectorName]);

  // 4. Auto-calculate Financials
  // Basic Plot Amount = Plot Rate * Plot Area
  // PLC Amount = Sum of (Basic Plot Amount * PLC Charge %) / 100 for each selected PLC
  // Plot Amount = Basic Plot Amount + Total PLC Amount
  // Allotment Amount = (Plot Amount * Allotment %) / 100
  const calculations = useMemo(() => {
    const area = Math.max(0, parseFloat(formData.areaSqFt) || 0);
    const rate = Math.max(0, parseFloat(formData.plotRate) || 0);
    const basicAmount = Math.round(area * rate * 100) / 100;

    const applicablePlcList = [];
    let totalPlcAmount = 0;

    plcOptions.forEach((plc) => {
      if (selectedPlcs[plc.id]) {
        const chargePercent = Math.max(0, Number(plc.chargePercent) || 0);
        const plcAmount =
          Math.round(((basicAmount * chargePercent) / 100) * 100) / 100;
        totalPlcAmount += plcAmount;
        applicablePlcList.push({
          plcId: plc.id,
          name: plc.name,
          chargePercent,
          amount: plcAmount,
        });
      }
    });

    totalPlcAmount = Math.round(totalPlcAmount * 100) / 100;
    const finalPlotAmount = Math.round((basicAmount + totalPlcAmount) * 100) / 100;

    const allotmentPercent = Math.min(
      100,
      Math.max(0, parseFloat(formData.allotmentPercent) || 0)
    );
    const allotmentAmount =
      Math.round(((finalPlotAmount * allotmentPercent) / 100) * 100) / 100;

    // Number of plots in range
    let plotCount = 1;
    const start = parseInt(formData.fromPlot, 10);
    const end = parseInt(formData.toPlot, 10);
    if (!isNaN(start) && !isNaN(end) && end >= start && start >= 1) {
      plotCount = end - start + 1;
    }

    return {
      basicAmount,
      totalPlcAmount,
      finalPlotAmount,
      allotmentPercent,
      allotmentAmount,
      applicablePlcList,
      plotCount,
    };
  }, [
    formData.areaSqFt,
    formData.plotRate,
    formData.allotmentPercent,
    formData.fromPlot,
    formData.toPlot,
    plcOptions,
    selectedPlcs,
  ]);

  // 5. Load Plot for Edit mode if editId is present
  useEffect(() => {
    if (!editId) return;

    let isMounted = true;
    const loadPlotForEdit = async () => {
      try {
        setLoadingEdit(true);
        const res = await api.get(`/plots/inventory?status=all`);
        if (res.data?.success && isMounted) {
          const plot = (res.data.plots || []).find((p) => p.id === editId);
          if (plot) {
            setFormData({
              plotType: plot.plotType || "Regular Plot",
              projectId: plot.projectId || "",
              siteName: plot.siteName || "",
              sectorId: plot.sectorId || "",
              sectorName: plot.sectorName || "",
              blockId: plot.blockId || "",
              blockName: plot.blockName || "",
              plotRate: String(plot.plotRate || plot.ratePerSqFt || ""),
              plotSizeId: plot.plotSizeId || "",
              plotSize: plot.plotSize || "",
              areaSqFt: plot.areaSqFt || 0,
              unit: plot.unit || plot.measurementUnit || "Sq/Ft",
              measurementUnit: plot.measurementUnit || plot.unit || "Sq/Ft",
              bookingAmount: String(plot.bookingAmount ?? ""),
              allotmentPercent: String(plot.allotmentPercent ?? "0"),
              status: plot.status || "Available",
              prefix: plot.prefix || "",
              fromPlot: String(plot.fromPlot || ""),
              toPlot: String(plot.toPlot || ""),
              plotNumber: plot.plotNumber || "",
              facing: plot.facing || "",
              remarks: plot.remarks || "",
            });

            // Map selected PLCs
            const plcMap = {};
            if (Array.isArray(plot.applicablePlcs)) {
              plot.applicablePlcs.forEach((p) => {
                if (p.plcId) plcMap[p.plcId] = true;
              });
            }
            setSelectedPlcs(plcMap);

            setFeedback({
              type: "success",
              text: `Editing Plot: ${plot.plotNumber} (${plot.siteName})`,
            });
          } else {
            setFeedback({
              type: "error",
              text: "Requested plot record was not found in database.",
            });
          }
        }
      } catch (err) {
        console.error("Failed to load plot for edit:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            text: err.response?.data?.message || "Failed to load plot data.",
          });
        }
      } finally {
        if (isMounted) setLoadingEdit(false);
      }
    };

    loadPlotForEdit();
    return () => {
      isMounted = false;
    };
  }, [editId]);

  // Handlers for Cascading dropdowns
  const handleProjectChange = (e) => {
    const selectedName = e.target.value;
    const proj = projects.find((p) => p.name === selectedName);
    setFormData((prev) => ({
      ...prev,
      siteName: selectedName,
      projectId: proj?._id || "",
      // Reset dependent selections when Project changes
      sectorName: "",
      sectorId: "",
      blockName: "",
      blockId: "",
    }));
  };

  const handleSectorChange = (e) => {
    const selectedName = e.target.value;
    const sec = filteredSectors.find((s) => s.name === selectedName);
    setFormData((prev) => ({
      ...prev,
      sectorName: selectedName,
      sectorId: sec?._id || "",
      // Reset Block selection when Sector changes
      blockName: "",
      blockId: "",
    }));
  };

  const handleBlockChange = (e) => {
    const selectedName = e.target.value;
    const blk = filteredBlocks.find((b) => b.name === selectedName);
    setFormData((prev) => ({
      ...prev,
      blockName: selectedName,
      blockId: blk?._id || "",
    }));
  };

  // Handler for Plot Size selection (automatically updates Plot Area)
  const handlePlotSizeChange = (e) => {
    const selectedId = e.target.value;
    if (!selectedId) {
      setFormData((prev) => ({
        ...prev,
        plotSizeId: "",
        plotSize: "",
        areaSqFt: 0,
        unit: "Sq/Ft",
        measurementUnit: "Sq/Ft",
      }));
      return;
    }

    const sizeRecord = plotSizes.find(
      (s) => String(s._id || s.id) === String(selectedId)
    );
    if (sizeRecord) {
      const u = sizeRecord.unit || sizeRecord.measurementUnit || "Sq/Ft";
      const uLabel = u === "Sq/M" ? "Meter" : "Feet";
      const label = `${sizeRecord.width || 0} × ${sizeRecord.height || 0} ${uLabel} = ${sizeRecord.totalArea} ${u}`;
      setFormData((prev) => ({
        ...prev,
        plotSizeId: sizeRecord._id || sizeRecord.id,
        plotSize: label,
        areaSqFt: Number(sizeRecord.totalArea || 0),
        unit: u,
        measurementUnit: u,
      }));
    }
  };

  // Toggle PLC selection checkbox
  const handleTogglePlc = (plcId) => {
    setSelectedPlcs((prev) => ({
      ...prev,
      [plcId]: !prev[plcId],
    }));
  };

  // Reset form
  const handleResetForm = () => {
    if (editId) {
      setSearchParams({});
    }
    setFormData({
      plotType: "Regular Plot",
      projectId: "",
      siteName: "",
      sectorId: "",
      sectorName: "",
      blockId: "",
      blockName: "",
      plotRate: "",
      plotSizeId: "",
      plotSize: "",
      areaSqFt: 0,
      unit: "Sq/Ft",
      measurementUnit: "Sq/Ft",
      bookingAmount: "",
      allotmentPercent: "0",
      status: "Available",
      prefix: "P-",
      fromPlot: "1",
      toPlot: "1",
      plotNumber: "",
      facing: "",
      remarks: "",
    });
    setSelectedPlcs({});
    setFeedback(null);
  };

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    // Validation
    if (!formData.siteName.trim()) {
      setFeedback({ type: "error", text: "Please select a Project Name." });
      return;
    }
    if (!formData.sectorName.trim()) {
      setFeedback({ type: "error", text: "Please select a Sector Name." });
      return;
    }
    if (!formData.blockName.trim()) {
      setFeedback({ type: "error", text: "Please select a Block Name." });
      return;
    }
    const rate = parseFloat(formData.plotRate);
    if (isNaN(rate) || rate <= 0) {
      setFeedback({ type: "error", text: "Please enter a valid Plot Rate greater than 0." });
      return;
    }
    if (!formData.plotSizeId || Number(formData.areaSqFt) <= 0) {
      setFeedback({ type: "error", text: "Please select a Plot Size with a valid area." });
      return;
    }
    const booking = parseFloat(formData.bookingAmount);
    if (isNaN(booking) || booking < 0) {
      setFeedback({ type: "error", text: "Please enter a valid Booking Amount (0 or greater)." });
      return;
    }
    const allotment = parseFloat(formData.allotmentPercent);
    if (isNaN(allotment) || allotment < 0 || allotment > 100) {
      setFeedback({ type: "error", text: "Allotment (%) must be between 0 and 100." });
      return;
    }

    if (!editId) {
      const start = parseInt(formData.fromPlot, 10);
      const end = parseInt(formData.toPlot, 10);
      if (isNaN(start) || isNaN(end) || start < 1 || end < start) {
        setFeedback({
          type: "error",
          text: "Enter valid From Plot and To Plot numbers (e.g. 1 to 50).",
        });
        return;
      }
      if (end - start + 1 > 500) {
        setFeedback({
          type: "error",
          text: "A maximum of 500 plots can be generated at once.",
        });
        return;
      }
    }

    try {
      setSaving(true);

      const payload = {
        plotType: formData.plotType,
        projectId: formData.projectId || null,
        siteName: formData.siteName.trim(),
        sectorId: formData.sectorId || null,
        sectorName: formData.sectorName.trim(),
        blockId: formData.blockId || null,
        blockName: formData.blockName.trim(),
        plotRate: rate,
        plotSizeId: formData.plotSizeId || null,
        plotSize: formData.plotSize.trim(),
        unit: formData.unit || "Sq/Ft",
        measurementUnit: formData.unit || "Sq/Ft",
        areaSqFt: Number(formData.areaSqFt) || 0,
        bookingAmount: booking,
        allotmentPercent: allotment,
        status: formData.status,
        prefix: formData.prefix.trim(),
        fromPlot: !editId ? parseInt(formData.fromPlot, 10) : null,
        toPlot: !editId ? parseInt(formData.toPlot, 10) : null,
        plotNumber: editId ? formData.plotNumber : undefined,
        applicablePlcs: calculations.applicablePlcList,
        facing: formData.facing.trim(),
        remarks: formData.remarks.trim(),
      };

      const res = editId
        ? await api.put(`/plots/${editId}`, payload)
        : await api.post("/plots", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            (editId
              ? "Plot updated successfully in MongoDB."
              : `${calculations.plotCount} plot(s) created successfully in MongoDB.`),
        });

        // Redirect to View Plot List after brief delay
        setTimeout(() => {
          navigate("/admin/master/plot/list");
        }, 800);
      } else {
        throw new Error(res.data?.message || "Failed to save plots.");
      }
    } catch (err) {
      console.error("Save Plot Error:", err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        "Failed to save plot(s) to database.";
      setFeedback({
        type: "error",
        text: errMsg,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Wizard Steps Navigation */}
      <MasterStepsNav />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-semibold shadow-xs animate-in fade-in duration-200 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main Plot Master Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Title Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 flex items-center justify-center text-[#5A0000]">
              <Layers size={22} />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {editId ? "Edit Plot Master" : "Create Plot Master"}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Configure plot inventory with automatic area, rate, PLC charges & allotment calculation
              </p>
            </div>
          </div>

          {editId && (
            <button
              type="button"
              onClick={handleResetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        {/* Loading Indicator */}
        {loadingEdit || loadingMasters ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm font-semibold">
            <Loader2 size={32} className="animate-spin text-[#5A0000]" />
            <span>Loading database masters & configuration...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Grid of 14 Required Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* 1. Plot Type */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Type <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.plotType}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, plotType: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                >
                  {PLOT_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Project Name */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Project Name <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.siteName}
                  onChange={handleProjectChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p._id || p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 3. Sector Name (Filtered by Project) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Sector Name <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  disabled={!formData.siteName}
                  value={formData.sectorName}
                  onChange={handleSectorChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">
                    {!formData.siteName
                      ? "Select Project first"
                      : filteredSectors.length === 0
                      ? "No Sectors in Project"
                      : "Select Sector"}
                  </option>
                  {filteredSectors.map((s) => (
                    <option key={s._id || s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Block Name (Filtered by Project & Sector) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Block Name <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  disabled={!formData.siteName}
                  value={formData.blockName}
                  onChange={handleBlockChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">
                    {!formData.siteName
                      ? "Select Project first"
                      : filteredBlocks.length === 0
                      ? "No Blocks found"
                      : "Select Block"}
                  </option>
                  {filteredBlocks.map((b) => (
                    <option key={b._id || b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 5. Plot Rate (Manual Entry > 0) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Rate (₹ / {formData.unit === "Sq/M" ? "Sq.M" : "Sq.Ft"}) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={formData.plotRate}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, plotRate: e.target.value }))
                    }
                    placeholder="e.g. 1200"
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                  />
                </div>
              </div>

              {/* 6. Plot Size (From Plot Size Master) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Size <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.plotSizeId}
                  onChange={handlePlotSizeChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                >
                  <option value="">Select Plot Size</option>
                  {plotSizes.map((s) => {
                    const u = s.unit || s.measurementUnit || "Sq/Ft";
                    const uLabel = u === "Sq/M" ? "Meter" : "Feet";
                    return (
                      <option key={s._id || s.id} value={s._id || s.id}>
                        {s.width} × {s.height} {uLabel} = {s.totalArea} {u}
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* 7. Plot Area (Automatic Read-only from Plot Size Master) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Area <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    readOnly
                    tabIndex={-1}
                    value={formData.areaSqFt || ""}
                    placeholder="Auto loaded from Plot Size"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900 cursor-not-allowed select-none focus:outline-none"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 px-2 py-0.5 rounded bg-slate-200/70">
                    {formData.unit || "Sq/Ft"}
                  </span>
                </div>
              </div>

              {/* 8. Booking Amount (Manual Entry >= 0) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Booking Amount <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formData.bookingAmount}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        bookingAmount: e.target.value,
                      }))
                    }
                    placeholder="e.g. 51000"
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                  />
                </div>
              </div>

              {/* 9. Plot Amount (Automatic Read-only: Rate * Area + Total PLC) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Amount <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                    ₹
                  </span>
                  <input
                    type="text"
                    readOnly
                    tabIndex={-1}
                    value={calculations.finalPlotAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                    placeholder="0.00"
                    className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-black text-emerald-700 cursor-not-allowed select-none focus:outline-none"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-black uppercase text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                    Auto Calculated
                  </span>
                </div>
              </div>

              {/* 10. Allotment (%) (Manual Entry 0 - 100) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Allotment (%) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    required
                    value={formData.allotmentPercent}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        allotmentPercent: e.target.value,
                      }))
                    }
                    placeholder="0.00"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">
                    %
                  </span>
                </div>
              </div>

              {/* 11. Plot Status */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Plot Status <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.status}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, status: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                >
                  {PLOT_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* 12. Prefix (Loaded from Database / Pre-configured) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Prefix <span className="text-rose-500">*</span>
                </label>
                <div className="flex gap-2">
                  <select
                    value={formData.prefix}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, prefix: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                  >
                    {prefixOptions.map((pref) => (
                      <option key={pref} value={pref}>
                        {pref}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 13. From Plot & 14. To Plot */}
              {!editId ? (
                <>
                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-bold text-slate-800">
                      From Plot <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={formData.fromPlot}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, fromPlot: e.target.value }))
                      }
                      placeholder="1"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs sm:text-sm font-bold text-slate-800">
                      To Plot <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={formData.toPlot}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, toPlot: e.target.value }))
                      }
                      placeholder="1"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="block text-xs sm:text-sm font-bold text-slate-800">
                    Plot Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.plotNumber}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, plotNumber: e.target.value }))
                    }
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                  />
                </div>
              )}
            </div>

            {/* Range generation summary badge */}
            {!editId && (
              <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs sm:text-sm font-semibold text-slate-700">
                <Hash size={16} className="text-[#5A0000]" />
                <span>
                  Plot Series to Generate:{" "}
                  <strong className="text-slate-900 font-bold">
                    {calculations.plotCount} Plot{calculations.plotCount > 1 ? "s" : ""}
                  </strong>{" "}
                  ({formData.prefix}
                  {formData.fromPlot || 1} → {formData.prefix}
                  {formData.toPlot || 1})
                </span>
              </div>
            )}

            {/* 15. Select Applicable PLC Section */}
            <div className="pt-4 border-t border-slate-200/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <Sparkles size={17} className="text-amber-600" />
                    <span>Select Applicable PLC</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Check the prime location charges that apply to this plot. Each charge is calculated as a % on the Basic Plot Amount.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plc")}
                  className="text-xs font-bold text-[#5A0000] hover:underline cursor-pointer inline-flex items-center gap-1"
                >
                  <PlusCircle size={13} />
                  <span>Configure PLCs in PLC Master</span>
                </button>
              </div>

              {/* PLC Table - Always displays the master records */}
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50/90 text-slate-700 font-bold border-b border-slate-200 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 w-16 text-center">Select</th>
                      <th className="py-3 px-4">PLC Name</th>
                      <th className="py-3 px-4">PLC Charge (%)</th>
                      <th className="py-3 px-4 text-right">Calculated PLC Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-semibold text-slate-800">
                    {plcOptions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-6 text-center text-xs sm:text-sm text-slate-500 font-medium"
                        >
                          Loading PLC Master records from database...
                        </td>
                      </tr>
                    ) : (
                      plcOptions.map((plc) => {
                        const isSelected = !!selectedPlcs[plc.id];
                        const charge = Number(plc.chargePercent || 0);
                        const computedPlcAmt =
                          Math.round(
                            ((calculations.basicAmount * charge) / 100) * 100
                          ) / 100;

                        return (
                          <tr
                            key={plc.id}
                            onClick={() => handleTogglePlc(plc.id)}
                            className={`transition-colors cursor-pointer ${
                              isSelected
                                ? "bg-amber-50/50 hover:bg-amber-50/80"
                                : "hover:bg-slate-50/70"
                            }`}
                          >
                            <td
                              className="py-3 px-4 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleTogglePlc(plc.id)}
                                className="w-4 h-4 rounded text-[#5A0000] focus:ring-[#5A0000] border-slate-300 cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <span className="font-bold text-slate-900">
                                {plc.name}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 font-bold text-xs text-slate-800 border border-slate-200">
                                {charge.toFixed(2)}%
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-black text-slate-900">
                              {isSelected ? (
                                <span className="text-amber-700 font-bold">
                                  + ₹
                                  {computedPlcAmt.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              ) : (
                                <span className="text-slate-400 font-normal">
                                  ₹
                                  {computedPlcAmt.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Real-time Financial Breakdown Summary Cards */}
            <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                  Basic Plot Amount
                </span>
                <span className="text-sm sm:text-base font-black text-slate-900 block">
                  ₹
                  {calculations.basicAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[10px] text-slate-400 block font-medium">
                  {formData.plotRate || 0} ₹/sqft × {formData.areaSqFt || 0} sqft
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-amber-200/80 bg-amber-50/40 space-y-1">
                <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
                  Total PLC Charges
                </span>
                <span className="text-sm sm:text-base font-black text-amber-900 block">
                  + ₹
                  {calculations.totalPlcAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[10px] text-amber-600 block font-medium">
                  {calculations.applicablePlcList.length} PLC(s) applied
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-1">
                <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">
                  Final Plot Amount
                </span>
                <span className="text-sm sm:text-base font-black text-emerald-900 block">
                  ₹
                  {calculations.finalPlotAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[10px] text-emerald-600 block font-medium">
                  Basic + Applicable PLCs
                </span>
              </div>

              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-1">
                <span className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider block">
                  Allotment Share ({calculations.allotmentPercent}%)
                </span>
                <span className="text-sm sm:text-base font-black text-indigo-900 block">
                  ₹
                  {calculations.allotmentAmount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-[10px] text-indigo-600 block font-medium">
                  Booking: ₹{Number(formData.bookingAmount || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Bottom Actions Row (Exact match to screenshots & master standard) */}
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 mt-6">
              {/* Left Actions */}
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                {/* Previous -> Step 5: PLC Master */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plc")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                {/* View Plot List */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plot/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#5A0000] transition-colors cursor-pointer"
                >
                  <List size={16} />
                  <span>View Plot List</span>
                </button>
              </div>

              {/* Right Action: Save & Continue */}
              <div className="flex items-center gap-3">
                {editId && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-100 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 sm:px-8 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editId ? "Update & View List" : "Save & Continue"}</span>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
