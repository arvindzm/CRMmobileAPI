import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  List,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function PlotSizeMaster() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [formData, setFormData] = useState({
    width: "0",
    height: "0",
    totalArea: "0.00",
    unit: "Sq/Ft",
  });

  // If editId is provided in URL, load data from MongoDB
  useEffect(() => {
    if (!editId) return;

    let isMounted = true;
    const loadItem = async () => {
      try {
        setLoadingEdit(true);
        const res = await api.get("/plot-sizes");
        if (res.data?.success && isMounted) {
          const item = (res.data.plotSizes || []).find((p) => p.id === editId);
          if (item) {
            setFormData({
              width: String(item.width ?? "0"),
              height: String(item.height ?? "0"),
              totalArea:
                item.totalArea !== undefined && item.totalArea !== null
                  ? Number(item.totalArea).toFixed(2)
                  : "0.00",
              unit: item.unit || "Sq/Ft",
            });
            setFeedback({
              type: "success",
              text: `Editing Plot Size: ${Number(item.totalArea || 0).toFixed(2)} ${item.unit || "Sq/Ft"}`,
            });
          } else {
            setFeedback({
              type: "error",
              text: "Selected plot size record was not found in database.",
            });
          }
        }
      } catch (err) {
        console.error("Failed to load plot size for edit:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            text: err.response?.data?.message || "Failed to load plot size from database.",
          });
        }
      } finally {
        if (isMounted) setLoadingEdit(false);
      }
    };

    loadItem();
    return () => {
      isMounted = false;
    };
  }, [editId]);

  // Handle Width change with auto-calculation of Total Plot Area
  const handleWidthChange = (val) => {
    const w = parseFloat(val) || 0;
    const h = parseFloat(formData.height) || 0;

    let calcArea = formData.totalArea;
    if (w > 0 && h > 0) {
      calcArea = (w * h).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      width: val,
      totalArea: calcArea,
    }));
  };

  // Handle Height change with auto-calculation of Total Plot Area
  const handleHeightChange = (val) => {
    const w = parseFloat(formData.width) || 0;
    const h = parseFloat(val) || 0;

    let calcArea = formData.totalArea;
    if (w > 0 && h > 0) {
      calcArea = (w * h).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      height: val,
      totalArea: calcArea,
    }));
  };

  // Handle Unit Selection change (Square Feet vs Square Meter)
  const handleUnitChange = (newUnit) => {
    const w = parseFloat(formData.width) || 0;
    const h = parseFloat(formData.height) || 0;

    let calcArea = formData.totalArea;
    if (w > 0 && h > 0) {
      calcArea = (w * h).toFixed(2);
    }

    setFormData((prev) => ({
      ...prev,
      unit: newUnit,
      totalArea: calcArea,
    }));
  };

  const resetForm = () => {
    if (editId) {
      setSearchParams({});
    }
    setFormData({
      width: "0",
      height: "0",
      totalArea: "0.00",
      unit: "Sq/Ft",
    });
    setFeedback(null);
  };

  // Handle Submit (Save / Update to MongoDB)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const area = parseFloat(formData.totalArea);
    if (isNaN(area) || area <= 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Total Plot Area greater than 0.",
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        width: parseFloat(formData.width) || 0,
        height: parseFloat(formData.height) || 0,
        totalArea: area,
        unit: formData.unit || "Sq/Ft",
        measurementUnit: formData.unit || "Sq/Ft",
      };

      const res = editId
        ? await api.put(`/plot-sizes/${editId}`, payload)
        : await api.post("/plot-sizes", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            (editId
              ? "Plot Size updated successfully in MongoDB."
              : "Plot Size saved successfully in MongoDB."),
        });

        // Navigate to Plot Size List page after brief success feedback
        setTimeout(() => {
          navigate("/admin/master/plot-size/list");
        }, 600);
      } else {
        throw new Error(res.data?.message || "Failed to save plot size.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to save plot size to database.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 font-sans antialiased text-slate-800">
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

      {/* Main Create/Edit Plot Size Master Card (Matches Uploaded Screenshot Exactly) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Title */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {editId ? "Edit Plot Size Master" : "Create Plot Size Master"}
          </h2>

          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Cancel Edit</span>
            </button>
          )}
        </div>

        {/* Loading Indicator for Edit Mode */}
        {loadingEdit ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-sm font-semibold">
            <Loader2 size={28} className="animate-spin text-[#5A0000]" />
            <span>Loading plot size details from database...</span>
          </div>
        ) : (
          /* Form matching Screenshot */
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Unit Selection: Square Feet (Sq/Ft) vs Square Meter (Sq/M) */}
            <div className="space-y-2 pb-4 border-b border-slate-100">
              <label className="block text-xs sm:text-sm font-bold text-slate-800">
                Measurement Unit <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleUnitChange("Sq/Ft")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                    formData.unit === "Sq/Ft"
                      ? "bg-[#5A0000] text-white border-[#5A0000] shadow-2xs"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                      formData.unit === "Sq/Ft" ? "border-white" : "border-slate-400"
                    }`}
                  >
                    {formData.unit === "Sq/Ft" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span>Square Feet (Sq/Ft)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleUnitChange("Sq/M")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                    formData.unit === "Sq/M"
                      ? "bg-[#5A0000] text-white border-[#5A0000] shadow-2xs"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                      formData.unit === "Sq/M" ? "border-white" : "border-slate-400"
                    }`}
                  >
                    {formData.unit === "Sq/M" && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                  <span>Square Meter (Sq/M)</span>
                </button>
              </div>
            </div>

            {/* Row 1: Width & Height (Dynamic based on selected Unit) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Width */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Width ({formData.unit === "Sq/M" ? "Meter" : "Feet"})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={formData.width}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  placeholder="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                />
              </div>

              {/* Height */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Height ({formData.unit === "Sq/M" ? "Meter" : "Feet"})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={formData.height}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  placeholder="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                />
              </div>
            </div>

            {/* Row 2: Total Plot Area * & Dynamic Unit Badge */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Total Plot Area ({formData.unit}) <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-500 font-medium">
                  Formula: Width × Height ({formData.unit === "Sq/M" ? "Meter" : "Feet"})
                </span>
              </div>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={formData.totalArea}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, totalArea: e.target.value }))
                }
                placeholder="0.00"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-black text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
              />
              {/* Dynamic Unit Badge */}
              <div className="pt-1.5 flex items-center gap-2">
                <span className="inline-block px-3 py-1 rounded-lg bg-[#1d3557] text-white text-xs font-bold shadow-2xs">
                  {formData.unit}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {formData.unit === "Sq/M"
                    ? "Calculated in Square Meters"
                    : "Calculated in Square Feet"}
                </span>
              </div>
            </div>

            {/* Bottom Actions Row (Exact match to screenshot) */}
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 mt-6">
              {/* Left Actions */}
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                {/* Previous -> Step 3: Block Master */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/block")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                {/* View Plot Size List */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plot-size/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#5A0000] transition-colors cursor-pointer"
                >
                  <List size={16} />
                  <span>View Plot Size List</span>
                </button>
              </div>

              {/* Right Action: Save & Continue */}
              <div className="flex items-center gap-3">
                {editId && (
                  <button
                    type="button"
                    onClick={resetForm}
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
                      <span>Saving to MongoDB...</span>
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
