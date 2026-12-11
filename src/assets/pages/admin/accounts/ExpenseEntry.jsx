import React, { useState, useEffect } from "react";
import {
  Receipt,
  Calendar,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import api from "../../../../services/api";

const PAYMENT_MODES = [
  "Cash",
  "Bank Transfer",
  "Cheque",
  "UPI",
  "NEFT/RTGS",
  "Online",
];

export default function ExpenseEntry() {
  const [accountHeads, setAccountHeads] = useState([]);
  const [loginId, setLoginId] = useState("");
  const [accountHeadId, setAccountHeadId] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("");
  const [remarks, setRemarks] = useState("");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const loadAccountHeads = async () => {
      try {
        const res = await api.get("/account-heads");
        if (res.data?.success) {
          const all = Array.isArray(res.data.accountHeads)
            ? res.data.accountHeads
            : [];
          const active = all.filter((h) => h.isActive !== false);
          const expenseHeads = active.filter(
            (h) => String(h.headType || "").toLowerCase() === "expense"
          );
          setAccountHeads(expenseHeads.length > 0 ? expenseHeads : active);
        }
      } catch {
        setAccountHeads([]);
      }
    };
    loadAccountHeads();
  }, []);

  const resetForm = () => {
    setLoginId("");
    setAccountHeadId("");
    setTransactionDate(new Date().toISOString().slice(0, 10));
    setAmount("");
    setPaymentMode("");
    setRemarks("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const cleanLoginId = loginId.trim();
    const numAmount = Number(amount);
    const cleanRemarks = remarks.trim();

    if (!cleanLoginId) {
      setFeedback({ type: "error", text: "Login ID is required." });
      return;
    }
    if (!accountHeadId) {
      setFeedback({ type: "error", text: "Please select an Account Head." });
      return;
    }
    if (!transactionDate) {
      setFeedback({ type: "error", text: "Transaction Date is required." });
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Amount greater than 0.",
      });
      return;
    }
    if (!paymentMode) {
      setFeedback({ type: "error", text: "Please select a Payment Mode." });
      return;
    }
    if (!cleanRemarks) {
      setFeedback({
        type: "error",
        text: "Narration / Remarks is required.",
      });
      return;
    }

    try {
      setSaving(true);
      const res = await api.post("/accounts/expenses", {
        loginId: cleanLoginId,
        paidTo: cleanLoginId,
        accountHeadId,
        expenseDate: transactionDate,
        amount: numAmount,
        paymentMode,
        remarks: cleanRemarks,
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            `Expense ${res.data.expense?.voucherNo || ""} recorded successfully.`,
        });
        resetForm();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message || "Failed to save expense record.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        New Expense Entry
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
          <Receipt size={16} />
          <span>Expense Transaction Details</span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* 1. Login ID */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Login ID <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter Login ID"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>

            {/* 2. Account Head */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Account Head <span className="text-rose-600">*</span>
              </label>
              <select
                value={accountHeadId}
                onChange={(e) => setAccountHeadId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
              >
                <option value="">Select Head</option>
                {accountHeads.map((head) => (
                  <option key={head.id || head._id} value={head.id || head._id}>
                    {head.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Transaction Date */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                <Calendar size={13} className="text-slate-600" />
                <span>
                  Transaction Date <span className="text-rose-600">*</span>
                </span>
              </label>
              <input
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>

            {/* 4. Amount */}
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

            {/* 5. Payment Mode */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Payment Mode <span className="text-rose-600">*</span>
              </label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
              >
                <option value="">Select Payment Mode</option>
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* 6. Narration / Remarks */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Narration / Remarks <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter expense description..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Save size={16} />
              )}
              <span>{saving ? "Saving..." : "Save Expense Record"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
