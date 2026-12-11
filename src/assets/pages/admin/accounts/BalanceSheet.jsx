import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  FileSpreadsheet,
  RefreshCw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Info,
  BarChart3,
  PieChart,
  Filter,
  Search,
  RotateCcw,
  Download,
  Printer,
} from "lucide-react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import api from "../../../../services/api";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const PAGE_SIZE = 10;

const CHART_PALETTE = [
  "#5A0000",
  "#C89B3C",
  "#16a34a",
  "#2563eb",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#ea580c",
  "#475569",
];

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const csvEscape = (val) => {
  const s = String(val ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export default function BalanceSheet() {
  const [asOfDate, setAsOfDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Transaction Filters
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [headTypeFilter, setHeadTypeFilter] = useState("All");
  const [subHeadFilter, setSubHeadFilter] = useState("All");
  const [modeFilter, setModeFilter] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchBalanceSheet = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/accounts/balance-sheet", {
        params: { asOfDate },
      });
      if (res.data?.success) {
        setData(res.data);
        setCurrentPage(1);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Balance Sheet.");
    } finally {
      setLoading(false);
    }
  }, [asOfDate]);

  useEffect(() => {
    fetchBalanceSheet();
  }, [fetchBalanceSheet]);

  const allTransactions = useMemo(
    () => (Array.isArray(data?.transactions) ? data.transactions : []),
    [data]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const fromBound = fromDate ? new Date(`${fromDate}T00:00:00.000`) : null;
    const toBound = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

    return allTransactions.filter((item) => {
      if (headTypeFilter !== "All" && item.headType !== headTypeFilter) {
        return false;
      }
      if (
        subHeadFilter !== "All" &&
        (item.subHead || item.category) !== subHeadFilter
      ) {
        return false;
      }
      if (modeFilter !== "All" && (item.paymentMode || "Other") !== modeFilter) {
        return false;
      }
      if (fromBound || toBound) {
        const dt = new Date(item.date || item.createdAt).getTime();
        if (!Number.isNaN(dt)) {
          if (fromBound && dt < fromBound.getTime()) return false;
          if (toBound && dt > toBound.getTime()) return false;
        }
      }
      if (q) {
        const hay = [
          item.nameAccountHead,
          item.particulars,
          item.narration,
          item.headType,
          item.subHead,
          item.category,
          item.paymentMode,
          item.referenceNo,
          item.voucherNo,
          item.bankName,
          item.debit,
          item.credit,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    allTransactions,
    headTypeFilter,
    subHeadFilter,
    modeFilter,
    fromDate,
    toDate,
    searchTerm,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [headTypeFilter, subHeadFilter, modeFilter, fromDate, toDate, searchTerm]);

  const filteredTotals = useMemo(
    () =>
      filteredTransactions.reduce(
        (acc, item) => {
          acc.credit += Number(item.credit || 0);
          acc.debit += Number(item.debit || 0);
          return acc;
        },
        { credit: 0, debit: 0 }
      ),
    [filteredTransactions]
  );

  // Live Chart Data computed from filteredTransactions (100% DB-backed)
  const { barChartData, doughnutChartData } = useMemo(() => {
    const monthlyMap = new Map();
    const catMap = new Map();

    for (const item of filteredTransactions) {
      const dt = new Date(item.date || Date.now());
      const monthKey = !Number.isNaN(dt.getTime())
        ? `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`
        : "Unknown";
      const curM = monthlyMap.get(monthKey) || { credit: 0, debit: 0 };
      curM.credit += Number(item.credit || 0);
      curM.debit += Number(item.debit || 0);
      monthlyMap.set(monthKey, curM);

      const catKey = item.subHead || item.category || "Other";
      const curC = catMap.get(catKey) || 0;
      catMap.set(
        catKey,
        curC + Number(item.credit || 0) + Number(item.debit || 0)
      );
    }

    const sortedMonths = Array.from(monthlyMap.keys()).sort();
    const sortedCats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);

    return {
      barChartData: {
        labels: sortedMonths,
        datasets: [
          {
            label: "Credit (Inflow ₹)",
            data: sortedMonths.map((m) =>
              Math.round(monthlyMap.get(m).credit * 100) / 100
            ),
            backgroundColor: "#16a34a",
            borderRadius: 6,
          },
          {
            label: "Debit (Outflow ₹)",
            data: sortedMonths.map((m) =>
              Math.round(monthlyMap.get(m).debit * 100) / 100
            ),
            backgroundColor: "#dc2626",
            borderRadius: 6,
          },
        ],
      },
      doughnutChartData: {
        labels: sortedCats.map(([label]) => label),
        datasets: [
          {
            data: sortedCats.map(([, total]) => Math.round(total * 100) / 100),
            backgroundColor: sortedCats.map(
              (_, i) => CHART_PALETTE[i % CHART_PALETTE.length]
            ),
            borderWidth: 2,
            borderColor: "#ffffff",
          },
        ],
      },
    };
  }, [filteredTransactions]);

  const totalEntries = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filteredTransactions.slice(
    startIdx,
    startIdx + PAGE_SIZE
  );

  const resetFilters = () => {
    setFromDate("");
    setToDate("");
    setHeadTypeFilter("All");
    setSubHeadFilter("All");
    setModeFilter("All");
    setSearchTerm("");
  };

  const handleExportCsv = () => {
    const headers = [
      "SR NO.",
      "DATE",
      "NAME / ACCOUNT HEAD",
      "HEAD TYPE",
      "CATEGORY",
      "NARRATION",
      "PAYMENT MODE",
      "REF / BANK",
      "DEBIT (DR)",
      "CREDIT (CR)",
    ];
    const rows = filteredTransactions.map((item, idx) => [
      idx + 1,
      formatDate(item.date),
      item.nameAccountHead || item.particulars || "—",
      item.headType || "—",
      item.subHead || item.category || "—",
      item.narration || item.particulars || "—",
      item.paymentMode || "—",
      [item.referenceNo || item.voucherNo, item.bankName]
        .filter(Boolean)
        .join(" | ") || "—",
      Number(item.debit || 0).toFixed(2),
      Number(item.credit || 0).toFixed(2),
    ]);
    const csv = [
      headers.map(csvEscape).join(","),
      ...rows.map((r) => r.map(csvEscape).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `balance-sheet-transactions-${asOfDate}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="text-[#5A0000]" size={24} />
            Balance Sheet &amp; Company Transactions
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Assets, Liabilities, Equity, interactive financial charts, and all database transactions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white"
          />
          <button
            type="button"
            onClick={fetchBalanceSheet}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
          <Loader2 size={18} className="animate-spin" />
          Computing Balance Sheet &amp; Transactions...
        </div>
      ) : !data || data.hasInsufficientData ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-amber-900 text-sm flex items-start gap-3">
          <Info size={18} className="shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Insufficient Accounting Data</div>
            <p className="text-xs mt-1">
              No financial transactions were found up to {asOfDate} to construct a Balance Sheet.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Assets & Liabilities/Equity Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Assets */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-extrabold text-sm text-slate-800">
                Assets
              </div>
              <div className="divide-y divide-slate-100">
                {(data.assets || []).map((a) => (
                  <div
                    key={a.label}
                    className="px-4 py-3 flex items-center justify-between text-xs sm:text-sm"
                  >
                    <span className="text-slate-700 font-medium">{a.label}</span>
                    <span className="font-bold text-slate-900">
                      {formatINR(a.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="px-4 py-3 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-between text-sm font-extrabold text-[#5A0000]">
                <span>Total Assets</span>
                <span>{formatINR(data.summary?.totalAssets)}</span>
              </div>
            </div>

            {/* Liabilities & Equity */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
              <div>
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-extrabold text-sm text-slate-800">
                  Liabilities &amp; Equity
                </div>
                <div className="px-4 py-2 text-[11px] font-bold uppercase text-slate-400 bg-slate-50/50">
                  Liabilities
                </div>
                <div className="divide-y divide-slate-100">
                  {(data.liabilities || []).map((l) => (
                    <div
                      key={l.label}
                      className="px-4 py-3 flex items-center justify-between text-xs sm:text-sm"
                    >
                      <span className="text-slate-700 font-medium">{l.label}</span>
                      <span className="font-bold text-slate-900">
                        {formatINR(l.amount)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="px-4 py-2 text-[11px] font-bold uppercase text-slate-400 bg-slate-50/50 border-t border-slate-100">
                  Capital / Equity
                </div>
                <div className="divide-y divide-slate-100">
                  {(data.equity || []).map((eq) => (
                    <div
                      key={eq.label}
                      className="px-4 py-3 flex items-center justify-between text-xs sm:text-sm"
                    >
                      <span className="text-slate-700 font-medium">{eq.label}</span>
                      <span className="font-bold text-slate-900">
                        {formatINR(eq.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="px-4 py-3 bg-slate-50 border-t-2 border-slate-200 flex items-center justify-between text-sm font-extrabold text-[#5A0000]">
                <span>Total Liabilities + Equity</span>
                <span>{formatINR(data.summary?.liabilitiesPlusEquity)}</span>
              </div>
            </div>
          </div>

          {/* Interactive Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
                <BarChart3 size={16} />
                <span>Monthly Cash Inflow (Credit) vs Outflow (Debit)</span>
              </div>
              <div className="p-5 h-72">
                {barChartData.labels.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No chart data for selected filters.
                  </div>
                ) : (
                  <Bar
                    data={barChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: { position: "top" },
                      },
                      scales: {
                        y: {
                          beginAtZero: true,
                          ticks: {
                            callback: (val) =>
                              `₹${Number(val).toLocaleString("en-IN")}`,
                          },
                        },
                      },
                    }}
                  />
                )}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="bg-[#C89B3C] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
                <PieChart size={16} />
                <span>Payment Breakdown by Category</span>
              </div>
              <div className="p-5 h-72 flex items-center justify-center">
                {doughnutChartData.labels.length === 0 ? (
                  <div className="text-xs text-slate-400">
                    No category data for selected filters.
                  </div>
                ) : (
                  <Doughnut
                    data={doughnutChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: "bottom",
                          labels: { boxWidth: 10, font: { size: 11 } },
                        },
                      },
                    }}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Filter & All Company Transactions Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#5A0000] text-white px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Filter size={16} />
                <span>All Company Transactions ({filteredTransactions.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  <Download size={13} />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print</span>
                </button>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end bg-slate-50/50">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Head Type
                </label>
                <select
                  value={headTypeFilter}
                  onChange={(e) => setHeadTypeFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="All">All Types</option>
                  {(data.filtersMeta?.headTypes || []).map((ht) => (
                    <option key={ht} value={ht}>
                      {ht}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Category / Sub Head
                </label>
                <select
                  value={subHeadFilter}
                  onChange={(e) => setSubHeadFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="All">All Categories</option>
                  {(data.filtersMeta?.subHeads || []).map((sh) => (
                    <option key={sh} value={sh}>
                      {sh}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Payment Mode
                </label>
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="All">All Modes</option>
                  {(data.filtersMeta?.paymentModes || []).map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search..."
                    className="w-full pl-8 pr-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset Filters"
                  className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">SR NO.</th>
                    <th className="py-3 px-4 whitespace-nowrap">DATE</th>
                    <th className="py-3 px-4 whitespace-nowrap">NAME / ACCOUNT HEAD</th>
                    <th className="py-3 px-4 whitespace-nowrap">NARRATION</th>
                    <th className="py-3 px-4 whitespace-nowrap">PAYMENT MODE</th>
                    <th className="py-3 px-4 whitespace-nowrap">REF / BANK</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">DEBIT (DR)</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">CREDIT (CR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        No transactions match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((item, idx) => (
                      <tr key={item.id || idx} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-slate-700 whitespace-nowrap">
                          {startIdx + idx + 1}
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {formatDate(item.date)}
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <div className="font-bold text-slate-900">
                            {item.nameAccountHead || item.particulars || "—"}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.headType} • {item.subHead || item.category}
                          </div>
                        </td>
                        <td
                          className="py-3 px-4 text-slate-700 max-w-[240px] truncate"
                          title={item.narration || item.particulars || ""}
                        >
                          {item.narration || item.particulars || "—"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {item.paymentMode || "—"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-500">
                          <div>No: {item.referenceNo || item.voucherNo || "—"}</div>
                          <div>Bank: {item.bankName || "—"}</div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-rose-700 tabular-nums">
                          {Number(item.debit || 0) > 0
                            ? formatINR(item.debit)
                            : "—"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-emerald-700 tabular-nums">
                          {Number(item.credit || 0) > 0
                            ? formatINR(item.credit)
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {filteredTransactions.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-extrabold text-slate-900">
                    <tr>
                      <td colSpan={6} className="py-3 px-4 text-right">
                        Filtered Total (Net: {formatINR(filteredTotals.credit - filteredTotals.debit)}):
                      </td>
                      <td className="py-3 px-4 text-right text-rose-700 whitespace-nowrap tabular-nums">
                        {formatINR(filteredTotals.debit)}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap tabular-nums">
                        {formatINR(filteredTotals.credit)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Pagination */}
            <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500">
              <div>
                Showing {totalEntries === 0 ? 0 : startIdx + 1} to{" "}
                {Math.min(startIdx + PAGE_SIZE, totalEntries)} of {totalEntries}{" "}
                entries
              </div>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-3 py-1.5 rounded-lg bg-[#5A0000] text-white font-bold">
                  {safePage}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages || totalEntries === 0}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
