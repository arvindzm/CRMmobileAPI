import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  List,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
  FileSpreadsheet,
  Save,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

const HEAD_TYPE_OPTIONS = [
  "Income",
  "Expense",
  "Asset",
  "Liability",
  "Direct Income",
  "Indirect Income",
  "Direct Expense",
  "Indirect Expense",
];

export default function AddAccountHead() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    headType: "",
  });

  // If editId is provided in URL, load data from MongoDB
  useEffect(() => {
    if (!editId) return;

    let isMounted = true;
    const loadItem = async () => {
      try {
        setLoadingEdit(true);
        const res = await api.get("/account-heads");
        if (res.data?.success && isMounted) {
          const item = (res.data.accountHeads || []).find((a) => a.id === editId);
          if (item) {
            setFormData({
              name: item.name || "",
              headType: item.headType || "",
            });
            setFeedback({
              type: "success",
              text: `Editing Account Head: ${item.name} (${item.headType})`,
            });
          } else {
            setFeedback({
              type: "error",
              text: "Selected account head record was not found in database.",
            });
          }
        }
      } catch (err) {
        console.error("Failed to load account head for edit:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            text:
              err.response?.data?.message ||
              "Failed to load account head from database.",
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
      headType: "",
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
        text: "Please enter Head Name.",
      });
      return;
    }

    if (!formData.headType) {
      setFeedback({
        type: "error",
        text: "Please select Head Type.",
      });
      return;
    }

    try {
      setSaving(true);
      const payload = {
        name: cleanName,
        headType: formData.headType,
      };

      const res = editId
        ? await api.put(`/account-heads/${editId}`, payload)
        : await api.post("/account-heads", payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            (editId
              ? "Account Head updated successfully in MongoDB."
              : "Account Head saved successfully in MongoDB."),
        });

        // Redirect to View Account List
        setTimeout(() => {
          navigate("/admin/master/account-head/list");
        }, 600);
      } else {
        throw new Error(res.data?.message || "Failed to save account head.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to save account head to database.",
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

      {/* Main Create/Edit Account Head Master Card (Matches Uploaded Screenshot Exactly) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Title */}
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            {editId ? "Edit Account Head Master" : "Create Account Head Master"}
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
            <Loader2 size={28} className="animate-spin text-[#16a34a]" />
            <span>Loading account head details from database...</span>
          </div>
        ) : (
          /* Form matching Screenshot */
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Row 1: Head Name * & Head Type * */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              {/* Head Name */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Head Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="e.g. Sales Revenue"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#16a34a]/20 focus:border-[#16a34a] transition-all"
                />
              </div>

              {/* Head Type */}
              <div className="space-y-1.5">
                <label className="block text-xs sm:text-sm font-bold text-slate-800">
                  Head Type <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={formData.headType}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      headType: e.target.value,
                    }))
                  }
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#16a34a]/20 focus:border-[#16a34a] transition-all cursor-pointer"
                >
                  <option value="" disabled>
                    Select
                  </option>
                  {HEAD_TYPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bottom Actions Row (Exact match to screenshot) */}
            <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 mt-6">
              {/* Left Actions */}
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                {/* Previous -> Step 7: Bank Master */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/bank/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                {/* View Account List */}
                <button
                  type="button"
                  onClick={() => navigate("/admin/master/account-head/list")}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-700 hover:text-[#16a34a] transition-colors cursor-pointer"
                >
                  <List size={16} />
                  <span>View Account List</span>
                </button>
              </div>

              {/* Right Action: Save & Continue (Green button matching screenshot) */}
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
                  className="px-7 sm:px-9 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-xs sm:text-sm shadow-md transition-all cursor-pointer disabled:opacity-60 flex items-center gap-2"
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
