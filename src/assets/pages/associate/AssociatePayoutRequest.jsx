import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Wallet,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Clock,
  IndianRupee,
} from "lucide-react";
import api from "../../../services/api";

const formatAmount = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
};

const formatDateTime = (isoString) => {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const STATUS_BADGE_MAP = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-sky-50 text-sky-800 border-sky-200",
  Paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-800 border-rose-200",
};

export default function AssociatePayoutRequest({ onSubmitted }) {
  const [walletBalance, setWalletBalance] = useState(0);
  const [earnedNetAmount, setEarnedNetAmount] = useState(0);
  const [committedPayouts, setCommittedPayouts] = useState(0);
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [amount, setAmount] = useState("");
  const [hasInteracted, setHasInteracted] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [statusFeedback, setStatusFeedback] = useState({ type: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  const amountInputRef = useRef(null);

  const fetchPayoutData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/associates/me/payouts");
      if (res.data?.success) {
        setWalletBalance(Number(res.data.availableWalletBalance || 0));
        setEarnedNetAmount(Number(res.data.earnedNetAmount || 0));
        setCommittedPayouts(Number(res.data.committedPayouts || 0));
        setPayouts(Array.isArray(res.data.payouts) ? res.data.payouts : []);
      }
    } catch (err) {
      setStatusFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Unable to fetch wallet balance from server.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayoutData();
  }, [fetchPayoutData]);

  const validateWithdrawalAmount = (rawValue) => {
    const trimmed = String(rawValue || "").trim();
    if (!trimmed) {
      return "Please enter a withdrawal amount.";
    }
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      return "Enter a valid numeric amount (up to 2 decimal places).";
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return "Withdrawal amount must be greater than Rs. 0.";
    }
    if (walletBalance <= 0) {
      return "Available wallet balance is Rs. 0. You need earned commission balance before requesting a payout.";
    }
    if (parsed > walletBalance) {
      return `Withdrawal amount cannot exceed available wallet balance of Rs. ${formatAmount(walletBalance)}.`;
    }
    return "";
  };

  const handleAmountChange = (e) => {
    const nextValue = e.target.value;
    setAmount(nextValue);
    setHasInteracted(true);
    if (statusFeedback.message) {
      setStatusFeedback({ type: "", message: "" });
    }
    if (fieldError) {
      const nextErr = validateWithdrawalAmount(nextValue);
      if (!nextErr) {
        setFieldError("");
      }
    }
  };

  const handleAmountBlur = () => {
    if (!hasInteracted) return;
    setFieldError(validateWithdrawalAmount(amount));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusFeedback({ type: "", message: "" });

    const validationError = validateWithdrawalAmount(amount);
    if (validationError) {
      setFieldError(validationError);
      amountInputRef.current?.focus();
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post("/associates/me/payouts", {
        amount: Number(amount.trim()),
      });

      if (res.data?.success) {
        if (res.data.payoutRequest) {
          setPayouts((prev) => [res.data.payoutRequest, ...prev]);
        }
        if (typeof res.data.availableWalletBalance === "number") {
          setWalletBalance(res.data.availableWalletBalance);
        } else {
          await fetchPayoutData();
        }
        setAmount("");
        setHasInteracted(false);
        setFieldError("");
        setStatusFeedback({
          type: "success",
          message:
            res.data.message ||
            "Payout withdrawal request submitted successfully.",
        });
        if (typeof onSubmitted === "function") {
          onSubmitted();
        }
      }
    } catch (err) {
      const serverMessage =
        err.response?.data?.message ||
        "Unable to submit payout withdrawal request.";
      setStatusFeedback({
        type: "error",
        message: serverMessage,
      });
      amountInputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#580816] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 border-2 border-white/80 flex items-center justify-center shadow-xs shrink-0">
              <Wallet className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Payout Withdrawal Request
              </h2>
              <p className="text-sm text-white/85 mt-0.5">
                Submit your request to withdraw your earned commission balance
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchPayoutData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Request Commission Payout Body */}
        <div className="p-5 sm:p-6 space-y-6">
          <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h3
              id="payout-request-form-heading"
              className="text-lg sm:text-xl font-extrabold text-slate-900"
            >
              Request Commission Payout
            </h3>
            <span className="text-sm font-semibold text-slate-500">
              Net Commission Earned: Rs. {formatAmount(earnedNetAmount)} | Requested/Paid: Rs.{" "}
              {formatAmount(committedPayouts)}
            </span>
          </div>

          {/* Available Wallet Balance Summary Card */}
          <div className="max-w-md rounded-xl border border-emerald-200 bg-emerald-50/80 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-800">
                Available Wallet Balance
              </p>
              <p className="text-2xl sm:text-3xl font-black text-emerald-950 mt-1">
                {loading ? "Loading..." : `Rs. ${formatAmount(walletBalance)}`}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <IndianRupee className="w-5 h-5" aria-hidden="true" />
            </div>
          </div>

          {/* Live Status Feedback Region */}
          <div role="status" aria-live="polite" className="max-w-md">
            {statusFeedback.message && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
                  statusFeedback.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-rose-50 border-rose-200 text-rose-800"
                }`}
              >
                {statusFeedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{statusFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Withdrawal Form */}
          <form
            aria-labelledby="payout-request-form-heading"
            onSubmit={handleSubmit}
            noValidate
            className="max-w-md space-y-4"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="withdrawal-amount"
                className="text-sm font-bold text-slate-700"
              >
                Withdrawal Amount{" "}
                <span aria-hidden="true" className="text-rose-600">
                  *
                </span>
              </label>

              <span
                id="withdrawal-amount-help"
                className="text-sm text-slate-500"
              >
                Enter an amount in Rupees up to your available wallet balance.
              </span>

              <input
                ref={amountInputRef}
                id="withdrawal-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                required
                placeholder="Enter amount to withdraw"
                value={amount}
                onChange={handleAmountChange}
                onBlur={handleAmountBlur}
                aria-invalid={fieldError ? "true" : "false"}
                aria-describedby={
                  fieldError
                    ? "withdrawal-amount-help withdrawal-amount-error"
                    : "withdrawal-amount-help"
                }
                className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border text-base text-slate-900 bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816] ${
                  fieldError
                    ? "border-rose-500 bg-rose-50/60"
                    : "border-slate-300 hover:border-slate-400"
                }`}
              />

              {fieldError && (
                <p
                  id="withdrawal-amount-error"
                  className="text-sm font-semibold text-rose-700 flex items-start gap-1.5 mt-0.5"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>Error: {fieldError}</span>
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#580816] hover:bg-[#480612] text-white font-bold text-sm sm:text-base shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
            >
              {submitting ? "Submitting Request..." : "Submit Request"}
            </button>
          </form>
        </div>
      </div>

      {/* Payout Withdrawal History Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#580816]" aria-hidden="true" />
            <span>Payout Withdrawal History</span>
          </h3>
          <span className="text-sm font-bold text-slate-600">
            Total: {payouts.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs sm:text-[13px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">S No.</th>
                <th className="py-3 px-4">Request No</th>
                <th className="py-3 px-4">Withdrawal Amount</th>
                <th className="py-3 px-4">Request Date</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">
                    Loading payout requests...
                  </td>
                </tr>
              ) : payouts.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-8 text-center text-slate-400">
                    No payout withdrawal requests found for this associate account.
                  </td>
                </tr>
              ) : (
                payouts.map((item, idx) => (
                  <tr key={item._id || item.requestNo || idx} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-slate-700">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {item.requestNo}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-slate-900">
                      Rs. {formatAmount(item.amount)}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold border ${
                          STATUS_BADGE_MAP[item.status] ||
                          "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {item.status || "Pending"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

