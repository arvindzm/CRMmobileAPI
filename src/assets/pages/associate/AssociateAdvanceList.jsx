import React, { useState, useEffect, useCallback } from "react";
import { Coins, Search, AlertCircle } from "lucide-react";
import api from "../../../services/api";
import { formatInrAmount } from "./associateUtils";

const formatPaymentDate = (isoString) => {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

export default function AssociateAdvanceList() {
  const [filters, setFilters] = useState({
    fromDate: "",
    toDate: "",
  });
  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchAdvances = useCallback(async (activeFilters) => {
    try {
      setLoading(true);
      setErrorMsg("");
      const params = new URLSearchParams();
      if (activeFilters.fromDate) {
        params.append("fromDate", activeFilters.fromDate);
      }
      if (activeFilters.toDate) {
        params.append("toDate", activeFilters.toDate);
      }
      const query = params.toString();
      const res = await api.get(
        query ? `/associates/me/advances?${query}` : "/associates/me/advances"
      );
      if (res.data?.success) {
        setAdvances(Array.isArray(res.data.advances) ? res.data.advances : []);
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          "Unable to fetch advance payment records from server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdvances({ fromDate: "", toDate: "" });
  }, [fetchAdvances]);

  const handleGetDetails = (e) => {
    e.preventDefault();
    fetchAdvances(filters);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Header Banner */}
        <div className="bg-[#580816] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 border-2 border-white/80 flex items-center justify-center shadow-xs shrink-0">
              <Coins className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="advance-payment-list-heading"
                className="text-xl sm:text-2xl font-extrabold tracking-tight"
              >
                Advance Payment List
              </h2>
              <p className="text-sm text-white/85 mt-0.5">
                View and filter advance payments and disbursements credited to your account
              </p>
            </div>
          </div>
        </div>

        {/* Filter Advance Payments Form */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-4">
          <h3 className="text-base font-extrabold text-slate-800">
            Filter Advance Payments
          </h3>

          <search>
            <form onSubmit={handleGetDetails} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                <div>
                  <label
                    htmlFor="advance-filter-from"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    From Date
                  </label>
                  <input
                    id="advance-filter-from"
                    name="fromDate"
                    type="date"
                    value={filters.fromDate}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, fromDate: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#580816]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="advance-filter-to"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    To Date
                  </label>
                  <input
                    id="advance-filter-to"
                    name="toDate"
                    type="date"
                    value={filters.toDate}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, toDate: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#580816]"
                  />
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-[#580816] hover:bg-[#480612] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
                  >
                    <Search className="w-4 h-4" aria-hidden="true" />
                    <span>{loading ? "Loading..." : "Get Details"}</span>
                  </button>
                </div>
              </div>
            </form>
          </search>
        </div>

        {/* Status / Error Banner */}
        {errorMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mx-5 mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Advance Payment Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="advance-payment-list-heading"
          className="overflow-auto max-h-[540px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#580816]"
        >
          <table className="w-full text-left text-sm border-separate border-spacing-0 min-w-[960px]">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
              <tr>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Sr No.
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Payment Date
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Associate ID
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Associate Name
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap">
                  Payment Mode
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 min-w-[200px]">
                  Bank Details
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 min-w-[200px]">
                  Description
                </th>
                <th scope="col" className="py-3.5 px-4 border-b border-slate-200 whitespace-nowrap text-right">
                  Amount (Rs.)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Loading advance payment records...
                  </td>
                </tr>
              ) : advances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-4 text-center">
                    <p className="text-base font-bold text-slate-700">
                      No advance payment records found
                    </p>
                    <p className="text-sm text-slate-500 mt-1">
                      Advance disbursements will show up here once processed.
                    </p>
                  </td>
                </tr>
              ) : (
                advances.map((item, idx) => (
                  <tr key={item._id || item.advanceNo || idx} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-semibold text-slate-700 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatPaymentDate(item.paymentDate || item.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#580816] whitespace-nowrap">
                      {item.associateCode || "—"}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap capitalize">
                      {item.associateName || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {item.paymentMode || "Bank Transfer"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {item.bankDetails || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {item.description || item.remarks || "Advance Disbursement"}
                    </td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 whitespace-nowrap tabular-nums">
                      Rs. {formatInrAmount(item.amount)}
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
