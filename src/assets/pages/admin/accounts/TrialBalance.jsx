import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Filter,
  Calendar,
  Search,
  FileText,
  Loader2,
  AlertCircle,
} from "lucide-react";
import api from "../../../../services/api";

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

export default function TrialBalance() {
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const fetchPayoutList = useCallback(async (fromVal, toVal) => {
    try {
      setLoading(true);
      setError("");
      const params = {
        status: "Approved,Paid",
      };
      if (fromVal) params.fromDate = fromVal;
      if (toVal) params.toDate = toVal;

      const res = await api.get("/monthly-payouts/admin", { params });
      if (res.data?.success) {
        setPayouts(Array.isArray(res.data.payouts) ? res.data.payouts : []);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load Payout List."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayoutList("", "");
  }, [fetchPayoutList]);

  const handleGenerate = (e) => {
    e.preventDefault();
    fetchPayoutList(fromDate, toDate);
  };

  const totals = useMemo(() => {
    return payouts.reduce(
      (acc, item) => {
        const gross = Number(item.grossCommission || 0);
        const tds = Number(item.totalTdsDeduction || 0);
        const admin = Number(item.totalAdminChargeDeduction || 0);
        const net = Number(
          item.paidAmount > 0 ? item.paidAmount : item.netCommission || 0
        );
        acc.gross += gross;
        acc.deductions += tds + admin;
        acc.net += net;
        return acc;
      },
      { gross: 0, deductions: 0, net: 0 }
    );
  }, [payouts]);

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Associate Payout List
      </h1>

      {/* Select Date Range Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
          <Filter size={16} />
          <span>Select Date Range</span>
        </div>

        <form
          onSubmit={handleGenerate}
          className="p-5 flex flex-col sm:flex-row sm:items-end gap-4"
        >
          <div className="w-full sm:w-64">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
              <Calendar size={13} className="text-slate-500" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
            />
          </div>

          <div className="w-full sm:w-64">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
              <Calendar size={13} className="text-slate-500" />
              <span>To Date</span>
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#420000] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            <Search size={15} />
            <span>Filter Payouts</span>
          </button>
        </form>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Approved / Paid Associate Payout List Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#C89B3C] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileText size={16} />
            <span>Approved Associate Payouts</span>
          </div>
          <span className="text-xs font-semibold bg-white/15 px-2.5 py-1 rounded">
            Total Records: {payouts.length}
          </span>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 size={18} className="animate-spin" />
            Loading approved payouts...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 whitespace-nowrap">SR NO.</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">PAYOUT DATE</th>
                  <th className="px-5 py-3.5">ASSOCIATE &amp; PAYOUT DETAILS</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">GROSS COMM.</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">TDS + ADMIN</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">NET PAYOUT</th>
                  <th className="px-5 py-3.5 text-center whitespace-nowrap">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payouts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-8 text-center text-slate-500 text-sm"
                    >
                      No approved payouts found for the selected period.
                    </td>
                  </tr>
                ) : (
                  payouts.map((p, idx) => {
                    const gross = Number(p.grossCommission || 0);
                    const deductions =
                      Number(p.totalTdsDeduction || 0) +
                      Number(p.totalAdminChargeDeduction || 0);
                    const netPaid = Number(
                      p.paidAmount > 0 ? p.paidAmount : p.netCommission || 0
                    );
                    const dt =
                      p.transactionDate ||
                      p.statusUpdatedAt ||
                      p.payoutGenerationDate ||
                      p.createdAt;

                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-medium text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                          {formatDate(dt)}
                        </td>
                        <td className="px-5 py-3.5 text-slate-800">
                          <div className="font-bold text-slate-900">
                            {p.associateName || p.associateCode} ({p.associateCode})
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.payoutNo} • Month: {p.monthKey || `${p.month}/${p.year}`}
                            {p.paymentMode ? ` • ${p.paymentMode}` : ""}
                            {p.debitBank ? ` • ${p.debitBank}` : ""}
                            {p.transactionRef ? ` • Ref: ${p.transactionRef}` : ""}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-slate-700 whitespace-nowrap">
                          {formatINR(gross)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-rose-700 whitespace-nowrap">
                          -{formatINR(deductions)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                          {formatINR(netPaid)}
                        </td>
                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              p.status === "Paid"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {payouts.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-900">
                  <tr>
                    <td colSpan={3} className="px-5 py-3.5">
                      Total Approved / Paid Payouts
                    </td>
                    <td className="px-5 py-3.5 text-right text-slate-800 whitespace-nowrap">
                      {formatINR(totals.gross)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-rose-700 whitespace-nowrap">
                      -{formatINR(totals.deductions)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-emerald-700 whitespace-nowrap">
                      {formatINR(totals.net)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
