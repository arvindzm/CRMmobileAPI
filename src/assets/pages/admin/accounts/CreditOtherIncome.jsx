import React, { useState, useEffect } from "react";
import {
  HandCoins,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";

export default function CreditOtherIncome() {
  const [associates, setAssociates] = useState([]);
  const [associateId, setAssociateId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [remarks, setRemarks] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const loadAssociates = async () => {
      const [directRes, levelRes] = await Promise.allSettled([
        api.get("/associates"),
        api.get("/level-associates"),
      ]);
      const listA =
        directRes.status === "fulfilled"
          ? directRes.value.data?.associates || []
          : [];
      const listB =
        levelRes.status === "fulfilled"
          ? levelRes.value.data?.associates ||
            levelRes.value.data?.levelAssociates ||
            levelRes.value.data?.data ||
            []
          : [];

      const merged = [...listA, ...listB]
        .map((a) => ({
          code: String(a.associateCode || "").trim().toUpperCase(),
          name:
            a.fullName ||
            [a.firstName, a.lastName].filter(Boolean).join(" ") ||
            a.associateCode ||
            "",
        }))
        .filter((a) => a.code);

      const unique = Array.from(
        new Map(merged.map((m) => [m.code, m])).values()
      );
      setAssociates(unique);
    };
    loadAssociates();
  }, []);

  const resetForm = () => {
    setAssociateId("");
    setAmount("");
    setDate(new Date().toISOString().slice(0, 10));
    setRemarks("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const cleanCode = associateId.trim().toUpperCase();
    const numAmount = Number(amount);

    if (!cleanCode) {
      setFeedback({ type: "error", text: "Associate ID is required." });
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Amount greater than 0.",
      });
      return;
    }
    if (!date) {
      setFeedback({ type: "error", text: "Date is required." });
      return;
    }

    try {
      setSaving(true);
      const res = await api.post("/accounts/other-incomes", {
        associateCode: cleanCode,
        amount: numAmount,
        incomeDate: date,
        remarks: remarks.trim(),
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            `Other Income ${res.data.income?.receiptNo || ""} credited successfully.`,
        });
        resetForm();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message || "Failed to credit other income.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Credit Other Income
      </h1>

      {feedback && (
        <div
          className={`flex items-center gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
          <HandCoins size={16} />
          <span>Deposit Miscellaneous Income</span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Row 1: Associate ID, Amount, Date */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Associate ID <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                list="other-income-associates"
                value={associateId}
                onChange={(e) => setAssociateId(e.target.value)}
                placeholder="Enter Associate ID"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
              <datalist id="other-income-associates">
                {associates.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.name}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Amount <span className="text-rose-600">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Date <span className="text-rose-600">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>
          </div>

          {/* Row 2: Remark / Narration (2 cols) + Credit Income Now (1 col) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Remark / Narration
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter any specific details..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                <span>{saving ? "Crediting..." : "Credit Income Now"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
