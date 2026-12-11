import React, { useState, useEffect, useCallback } from "react";
import { BookOpen, RefreshCw, AlertCircle } from "lucide-react";
import api from "../../../services/api";

const formatCurrency = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0.00";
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

export default function AssociatePayoutLedger() {
  const [summary, setSummary] = useState({
    totalCredits: 0,
    totalDebits: 0,
    availableWalletBalance: 0,
  });
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchLedger = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await api.get("/associates/me/ledger");
      if (res.data?.success) {
        setTransactions(
          Array.isArray(res.data.transactions) ? res.data.transactions : []
        );
        if (res.data.summary) {
          setSummary({
            totalCredits: Number(res.data.summary.totalCredits || 0),
            totalDebits: Number(res.data.summary.totalDebits || 0),
            availableWalletBalance: Number(
              res.data.summary.availableWalletBalance || 0
            ),
          });
        }
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          "Unable to fetch payout ledger from server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  return (
    <div className="space-y-5">
      {/* Header Banner Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#580816] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 border-2 border-white/80 flex items-center justify-center shadow-xs shrink-0">
              <BookOpen className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="payout-ledger-heading"
                className="text-xl sm:text-2xl font-extrabold tracking-tight"
              >
                Payout Ledger
              </h2>
              <p className="text-sm text-white/85 mt-0.5">
                Track your complete transaction history, credits, debits and running balance
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchLedger}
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

        {/* Summary Strip */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <p className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-emerald-700">
              Total Credits (+)
            </p>
            <p className="text-xl font-black text-emerald-900 mt-0.5 tabular-nums">
              Rs. {formatCurrency(summary.totalCredits)}
            </p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3">
            <p className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-rose-700">
              Total Debits (-)
            </p>
            <p className="text-xl font-black text-rose-900 mt-0.5 tabular-nums">
              Rs. {formatCurrency(summary.totalDebits)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-amber-800">
              Net Wallet Balance
            </p>
            <p className="text-xl font-black text-slate-900 mt-0.5 tabular-nums">
              Rs. {formatCurrency(summary.availableWalletBalance)}
            </p>
          </div>
        </div>

        {/* Error Alert (if any) */}
        {errorMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mx-5 mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Keyboard-scrollable Accessible Ledger Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="payout-ledger-heading"
          className="overflow-auto max-h-[560px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#580816]"
        >
          <table className="w-full text-left text-sm border-separate border-spacing-0">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
              <tr>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Sr No.
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Transaction Date
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 min-w-[240px]">
                  Particulars &amp; Deductions
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Payment Mode
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Transaction / Ref No
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                  Credit (+)
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                  Debit (-)
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                  Net Balance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading ledger transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    No ledger transactions found.
                  </td>
                </tr>
              ) : (
                transactions.map((txn, idx) => (
                  <tr key={txn.id || idx} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDateTime(txn.transactionDate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{txn.particulars}</p>
                      {txn.deductionsSummary && (
                        <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                          {txn.deductionsSummary}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 font-medium">
                      {txn.paymentMode || "—"}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                      {txn.refNo || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-emerald-700 tabular-nums">
                      {Number(txn.credit || 0) > 0
                        ? `+Rs. ${formatCurrency(txn.credit)}`
                        : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-bold text-rose-700 tabular-nums">
                      {Number(txn.debit || 0) > 0
                        ? `-Rs. ${formatCurrency(txn.debit)}`
                        : "—"}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-black text-slate-900 tabular-nums">
                      Rs. {formatCurrency(txn.netBalance)}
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

