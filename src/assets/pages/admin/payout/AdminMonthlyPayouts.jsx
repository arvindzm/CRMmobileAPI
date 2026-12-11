import React, { useState, useEffect, useMemo } from "react";
import {
  HandCoins,
  Search,
  Filter,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  Check,
  AlertCircle,
  FileSpreadsheet,
  Building,
  TrendingUp,
  Percent,
  Calendar,
  X,
  ChevronRight,
  ShieldCheck,
  Coins,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function AdminMonthlyPayouts() {
  const [payouts, setPayouts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [selectedYear, setSelectedYear] = useState(String(currentYear));
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(String(currentMonth));
  const [genYear, setGenYear] = useState(String(currentYear));

  // Fetch payouts from MongoDB
  const fetchPayouts = async () => {
    try {
      setLoading(true);
      setFeedback(null);
      const params = {};
      if (selectedMonth !== "all") params.month = selectedMonth;
      if (selectedYear !== "all") params.year = selectedYear;
      if (selectedStatus !== "all") params.status = selectedStatus;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await api.get("/monthly-payouts/admin", { params });
      if (res.data?.success) {
        setPayouts(res.data.payouts || []);
        setSummary(res.data.summary || null);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Failed to load monthly payouts.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayouts();
  }, [selectedMonth, selectedYear, selectedStatus]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchPayouts();
  };

  // Generate monthly payouts for a selected month & year
  const handleGeneratePayouts = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      setFeedback(null);
      const res = await api.post("/monthly-payouts/admin/generate", {
        month: parseInt(genMonth, 10),
        year: parseInt(genYear, 10),
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            `Successfully processed monthly payouts for ${genMonth}/${genYear}.`,
        });
        setIsGenerateModalOpen(false);
        // Switch filter to match generated month & refresh
        setSelectedMonth(genMonth);
        setSelectedYear(genYear);
        fetchPayouts();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Error generating monthly payouts.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Update Status (Pending / Approved / Paid)
  const handleUpdateStatus = async (payoutId, newStatus) => {
    try {
      setActionLoading(true);
      setFeedback(null);
      const res = await api.put(`/monthly-payouts/admin/${payoutId}/status`, {
        status: newStatus,
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message: `Payout status updated to "${newStatus}".`,
        });
        // Update local state immediately
        setPayouts((prev) =>
          prev.map((p) =>
            p._id === payoutId ? { ...p, status: newStatus } : p
          )
        );
        if (selectedPayout && selectedPayout._id === payoutId) {
          setSelectedPayout((prev) => ({ ...prev, status: newStatus }));
        }
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Failed to update payout status.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "Paid":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 size={13} className="text-emerald-600" />
            Paid
          </span>
        );
      case "Approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <ShieldCheck size={13} className="text-blue-600" />
            Approved
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock size={13} className="text-amber-600" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <HandCoins className="w-8 h-8 text-[#5A0000]" />
            Monthly Associate Payouts
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Review, audit, and disburse monthly commissions with automated TDS & Admin Charge deductions
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsGenerateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#700000] text-white text-sm font-bold shadow-md shadow-[#5A0000]/20 transition-all cursor-pointer"
          >
            <Coins size={16} />
            Generate Monthly Payout
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm font-semibold flex items-center justify-between shadow-xs ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-red-600 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:bg-black/5 rounded-md"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Total Payouts
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {summary?.totalPayouts ?? payouts.length}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Records</div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Plot Sales
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {summary?.totalPlotSales ?? 0}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Total Units</div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider">
            Sale Value
          </div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            ₹{(summary?.totalPlotSaleAmount || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Gross Business</div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-slate-200 shadow-xs">
          <div className="text-slate-500 text-xs font-bold uppercase tracking-wider text-blue-700">
            Gross Comm.
          </div>
          <div className="text-xl font-extrabold text-blue-900 mt-1">
            ₹{(summary?.totalGrossCommission || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-blue-600 mt-0.5">Pre-Deductions</div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-red-100 bg-red-50/20 shadow-xs">
          <div className="text-red-700 text-xs font-bold uppercase tracking-wider">
            Total TDS
          </div>
          <div className="text-xl font-extrabold text-red-900 mt-1">
            -₹{(summary?.totalTdsDeduction || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-red-600 mt-0.5">TDS Deducted</div>
        </div>

        <div className="bg-white rounded-xl p-3.5 border border-orange-100 bg-orange-50/20 shadow-xs">
          <div className="text-orange-700 text-xs font-bold uppercase tracking-wider">
            Admin Charge
          </div>
          <div className="text-xl font-extrabold text-orange-900 mt-1">
            -₹{(summary?.totalAdminChargeDeduction || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-orange-600 mt-0.5">Admin Deducted</div>
        </div>

        <div className="bg-[#5A0000] text-white rounded-xl p-3.5 shadow-md shadow-[#5A0000]/20 col-span-2 sm:col-span-1">
          <div className="text-amber-300 text-xs font-bold uppercase tracking-wider">
            Net Payable
          </div>
          <div className="text-xl font-extrabold text-white mt-1">
            ₹{(summary?.totalNetCommission || 0).toLocaleString("en-IN")}
          </div>
          <div className="text-[11px] text-white/80 mt-0.5">Net Payouts</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Associate Name, ID or Payout No..."
                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] font-medium"
              />
            </div>

            {/* Month Filter */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] font-medium text-slate-700 bg-white"
            >
              <option value="all">All Months</option>
              {MONTH_NAMES.map((name, idx) => (
                <option key={idx + 1} value={String(idx + 1)}>
                  {name}
                </option>
              ))}
            </select>

            {/* Year Filter */}
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] font-medium text-slate-700 bg-white"
            >
              <option value="all">All Years</option>
              {[currentYear, currentYear - 1, currentYear - 2].map((yr) => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] font-medium text-slate-700 bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Paid">Paid</option>
            </select>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Filter
            </button>
          </div>

          <button
            type="button"
            onClick={fetchPayouts}
            title="Refresh List"
            className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
        </form>
      </div>

      {/* Payouts Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span>Associate Monthly Payout Records</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
              {payouts.length}
            </span>
          </h2>
          <span className="text-xs text-slate-400 font-semibold">
            Fetched live from MongoDB
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#5A0000]" />
            <p className="mt-3 text-sm font-semibold">Loading monthly payouts...</p>
          </div>
        ) : payouts.length === 0 ? (
          <div className="p-12 text-center text-slate-500">
            <HandCoins className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="mt-3 text-base font-bold text-slate-700">
              No Monthly Payout Records Found
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              There are no generated payout records matching the current month and filters. Click "Generate Monthly Payout" to create records from eligible plot sale commissions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                  <th className="py-3.5 px-4">Payout No / Month</th>
                  <th className="py-3.5 px-4">Associate</th>
                  <th className="py-3.5 px-4 text-center">Plot Sales</th>
                  <th className="py-3.5 px-4 text-right">Sale Amount</th>
                  <th className="py-3.5 px-4 text-right">Gross Comm.</th>
                  <th className="py-3.5 px-4 text-right">TDS Deduct</th>
                  <th className="py-3.5 px-4 text-right">Admin Deduct</th>
                  <th className="py-3.5 px-4 text-right">Net Payable</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {payouts.map((p) => {
                  const monthLabel =
                    MONTH_NAMES[(p.month || 1) - 1] || `Month ${p.month}`;
                  return (
                    <tr
                      key={p._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs">
                          {p.payoutNo}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {monthLabel} {p.year}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">
                          {p.associateName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">
                          {p.associateCode}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 font-bold text-xs">
                          {p.totalPlotSales || 0}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-medium text-slate-700">
                        ₹{(p.totalPlotSaleAmount || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-blue-900">
                        ₹{(p.grossCommission || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="py-3.5 px-4 text-right text-xs">
                        <div className="font-bold text-red-600">
                          -₹{(p.totalTdsDeduction || 0).toLocaleString("en-IN")}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          ({p.tdsPct ?? 5}%)
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right text-xs">
                        <div className="font-bold text-orange-600">
                          -₹{(p.totalAdminChargeDeduction || 0).toLocaleString("en-IN")}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          ({p.adminChargePct ?? 5}%)
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-extrabold text-emerald-800">
                        ₹{(p.netCommission || 0).toLocaleString("en-IN")}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(p.status)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* View Breakdown Modal Trigger */}
                          <button
                            type="button"
                            onClick={() => setSelectedPayout(p)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            title="View Underlying Plot Transactions"
                          >
                            <Eye size={17} />
                          </button>

                          {/* Quick Status Update Dropdown */}
                          <select
                            value={p.status}
                            disabled={actionLoading}
                            onChange={(e) =>
                              handleUpdateStatus(p._id, e.target.value)
                            }
                            className="text-xs font-bold rounded-lg border border-slate-200 bg-white px-2 py-1 focus:outline-none focus:ring-1 focus:ring-[#5A0000] cursor-pointer"
                          >
                            <option value="Pending">Pending</option>
                            <option value="Approved">Approved</option>
                            <option value="Paid">Paid</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Breakdown Modal */}
      {selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="bg-[#5A0000] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  Payout Breakdown: {selectedPayout.payoutNo}
                </h3>
                <p className="text-xs text-amber-200 mt-0.5">
                  Associate: {selectedPayout.associateName} ({selectedPayout.associateCode}) • {MONTH_NAMES[(selectedPayout.month || 1) - 1]} {selectedPayout.year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <div>
                  <div className="text-slate-400 font-bold uppercase">Plot Sales</div>
                  <div className="text-base font-extrabold text-slate-900 mt-0.5">
                    {selectedPayout.totalPlotSales} Units
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold uppercase">Gross Comm.</div>
                  <div className="text-base font-extrabold text-blue-900 mt-0.5">
                    ₹{(selectedPayout.grossCommission || 0).toLocaleString("en-IN")}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold uppercase">Total Deductions</div>
                  <div className="text-base font-extrabold text-red-600 mt-0.5">
                    -₹{(
                      (selectedPayout.totalTdsDeduction || 0) +
                      (selectedPayout.totalAdminChargeDeduction || 0)
                    ).toLocaleString("en-IN")}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 font-bold uppercase">Net Commission</div>
                  <div className="text-base font-extrabold text-emerald-700 mt-0.5">
                    ₹{(selectedPayout.netCommission || 0).toLocaleString("en-IN")}
                  </div>
                </div>
              </div>

              {/* Underlying Commission Transactions Table */}
              <div>
                <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                  <Coins size={16} className="text-[#5A0000]" />
                  Underlying Plot Sale Commission Transactions ({selectedPayout.transactions?.length || 0})
                </h4>

                {(!selectedPayout.transactions || selectedPayout.transactions.length === 0) ? (
                  <p className="text-xs text-slate-500 italic">
                    No individual transaction details attached to this payout record.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-[10.5px] font-extrabold uppercase text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Txn / Booking</th>
                          <th className="py-2.5 px-3">Plot No / Customer</th>
                          <th className="py-2.5 px-3 text-right">Sale Price</th>
                          <th className="py-2.5 px-3 text-center">Desig. %</th>
                          <th className="py-2.5 px-3 text-right">Gross Comm</th>
                          <th className="py-2.5 px-3 text-right">TDS Ded.</th>
                          <th className="py-2.5 px-3 text-right">Admin Ded.</th>
                          <th className="py-2.5 px-3 text-right">Net Comm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedPayout.transactions.map((tx, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2 px-3">
                              <div className="font-bold text-slate-900">{tx.transactionCode || `TXN-${idx + 1}`}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{tx.bookingNo}</div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-800">Plot {tx.plotNumber || "N/A"}</div>
                              <div className="text-[10px] text-slate-500">{tx.customerName || "Customer"}</div>
                            </td>
                            <td className="py-2 px-3 text-right font-medium">
                              ₹{(tx.plotSalePrice || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2 px-3 text-center font-bold text-slate-700">
                              {tx.designationCommissionPct || 0}%
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-blue-900">
                              ₹{(tx.grossCommission || 0).toLocaleString("en-IN")}
                            </td>
                            <td className="py-2 px-3 text-right text-red-600">
                              -₹{(tx.tdsAmount || 0).toLocaleString("en-IN")}
                              <div className="text-[9px] text-slate-400">({tx.tdsPct}%)</div>
                            </td>
                            <td className="py-2 px-3 text-right text-orange-600">
                              -₹{(tx.adminChargeAmount || 0).toLocaleString("en-IN")}
                              <div className="text-[9px] text-slate-400">({tx.adminChargePct}%)</div>
                            </td>
                            <td className="py-2 px-3 text-right font-extrabold text-emerald-700">
                              ₹{(tx.netCommission || 0).toLocaleString("en-IN")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">Status:</span>
                {getStatusBadge(selectedPayout.status)}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generate Monthly Payout Modal */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-[#5A0000] text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-amber-300" />
                <h3 className="text-base font-bold">Generate Monthly Payouts</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className="p-1 text-white/80 hover:text-white hover:bg-white/10 rounded-md"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleGeneratePayouts} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                This process inspects all eligible Plot Sales for the selected Month & Year, records missing commission transactions using latest MongoDB charge settings, and generates an individual monthly payout record for each Associate.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Month
                </label>
                <select
                  value={genMonth}
                  onChange={(e) => setGenMonth(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={idx + 1} value={String(idx + 1)}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select Year
                </label>
                <select
                  value={genYear}
                  onChange={(e) => setGenYear(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
                >
                  {[currentYear, currentYear - 1, currentYear - 2].map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800">
                <strong>Idempotent Protection:</strong> If an Associate already has a payout record for this Month & Year, it will remain safely unchanged.
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGenerateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#5A0000] hover:bg-[#700000] transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      Confirm & Generate
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
