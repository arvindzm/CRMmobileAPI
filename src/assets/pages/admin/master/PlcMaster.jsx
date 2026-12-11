import React, { useState, useEffect } from "react";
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
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function PlcMaster() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    chargePercent: "0.00",
    description: "",
  });

  // If editId is provided in URL, load data from MongoDB
  useEffect(() => {
    if (!editId) return;

    let isMounted = true;
    const loadItem = async () => {
      try {
        setLoadingEdit(true);
        const res = await api.get("/plc");
        if (res.data?.success && isMounted) {
          const item = (res.data.plcs || []).find((p) => p.id === editId);
          if (item) {
            setFormData({
              name: item.name || "",
              chargePercent:
                item.chargePercent !== undefined && item.chargePercent !== null
                  ? String(Number(item.chargePercent).toFixed(2))
                  : "0.00",
              description: item.description || "",
            });
            setFeedback({
              type: "success",
              text: `Editing PLC: ${item.name} (${Number(item.chargePercent || 0).toFixed(2)}%)`,
            });
          } else {
            setFeedback({
              type: "error",
              text: "Selected PLC record was not found in database.",
            });
          }
        }
      } catch (err) {
        console.error("Failed to load PLC for edit:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            text: err.response?.data?.message || "Failed to load PLC from database.",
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

  const resetForm = () => {
    if (editId) {
      setSearchParams({});
    }
    setFormData({
      name: "",
      chargePercent: "0.00",
      description: "",
    });
    setFeedback(null);
  };

  // Handle Submit (Save / Update to MongoDB)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const cleanName = formData.name.trim();
    if (!cleanName) {
      setFeedback({
        type: "error",
        text: "Please enter PLC Name.",
      });
      return;
    }

    const percent = parseFloat(formData.chargePercent);
    if (isNaN(percent) || percent < 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid non-negative PLC Charge (%).",
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: cleanName,
        chargePercent: percent,
        description: formData.description.trim(),
      };

      const res = editId
        ? await api.put(`/plc/${editId}`, payload)
        : await api.post("/plc", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            (editId
              ? "PLC updated successfully in MongoDB."
              : "PLC saved successfully in MongoDB."),
        });

        // Redirect to View PLC List
        setTimeout(() => {
          navigate("/admin/master/plc/list");
        }, 600);
      } else {
        throw new Error(res.data?.message || "Failed to save PLC.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to save PLC to database.",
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

      {/* Main Create/Edit PLC Master Card (Matches Uploaded Screenshot Exactly) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Title */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {editId ? "Edit PLC Master" : "Create PLC Master"}
              </h2>
            </div>
          </div>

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
            <span>Loading PLC details from database...</span>
          </div>
        ) : (
          /* Form matching Screenshot */
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Grid: PLC Name * & PLC Charge (%) * */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* PLC Name */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  PLC Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Corner Plot"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                />
              </div>

              {/* PLC Charge (%) */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  PLC Charge (%) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={formData.chargePercent}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      chargePercent: e.target.value,
                    }))
                  }
                  placeholder="0.00"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] transition-all"
                />
              </div>
            </div>

            {/* Bottom Actions Row (Exact match to screenshot) */}
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 mt-6">
              {/* Left Actions */}
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                {/* Previous -> Step 4: Plot Size */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plot-size/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                {/* View PLC List */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/plc/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#5A0000] transition-colors cursor-pointer"
                >
                  <List size={16} />
                  <span>View PLC List</span>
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
