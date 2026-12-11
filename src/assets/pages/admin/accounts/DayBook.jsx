import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Filter,
  Search,
  BookOpen,
  Printer,
  Calendar,
  Eye,
  X,
  AlertCircle,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";

const PAGE_SIZE = 10;

const formatINR = (val) =>
  `₹ ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const csvEscape = (val) => {
  const s = String(val ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export default function DayBook() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [fromDate, setFromDate] = useState(todayStr);
  const [toDate, setToDate] = useState(todayStr);
  const [headType, setHeadType] = useState("Select");
  const [subHead, setSubHead] = useState("All Head");
  const [tableSearch, setTableSearch] = useState("");

  const [transactions, setTransactions] = useState([]);
  const [allHeadTypes, setAllHeadTypes] = useState([]);
  const [allSubHeads, setAllSubHeads] = useState([]);
  const [summary, setSummary] = useState({
    openingBalance: 0,
    totalCredit: 0,
    totalDebit: 0,
    netBalance: 0,
    closingBalance: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingItem, setViewingItem] = useState(null);

  const fetchDayBook = useCallback(async (filters = {}) => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      if (filters.headType && filters.headType !== "Select") {
        params.headType = filters.headType;
      }
      if (filters.subHead && filters.subHead !== "All Head") {
        params.subHead = filters.subHead;
      }

      const res = await api.get("/accounts/day-book", { params });
      if (res.data?.success) {
        const list = Array.isArray(res.data.transactions)
          ? res.data.transactions
          : [];
        setTransactions(list);
        setSummary(
          res.data.summary || {
            openingBalance: 0,
            totalCredit: 0,
            totalDebit: 0,
            netBalance: 0,
            closingBalance: 0,
          }
        );
        if (Array.isArray(res.data.filtersMeta?.headTypes)) {
          setAllHeadTypes((prev) =>
            prev.length > 0 && params.headType
              ? prev
              : res.data.filtersMeta.headTypes
          );
        }
        if (Array.isArray(res.data.filtersMeta?.subHeads)) {
          setAllSubHeads((prev) =>
            prev.length > 0 && params.subHead
              ? prev
              : res.data.filtersMeta.subHeads
          );
        }
        setCurrentPage(1);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load Day Book.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDayBook({
      fromDate: todayStr,
      toDate: todayStr,
      headType: "Select",
      subHead: "All Head",
    });
  }, [fetchDayBook, todayStr]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchDayBook({ fromDate, toDate, headType, subHead });
  };

  const filteredTransactions = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter((item) => {
      const hay = [
        item.nameAccountHead,
        item.particulars,
        item.subHead,
        item.headType,
        formatDate(item.date),
        item.narration,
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
      return hay.includes(q);
    });
  }, [transactions, tableSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch]);

  const filteredTotals = useMemo(
    () =>
      filteredTransactions.reduce(
        (acc, item) => {
          acc.debit += Number(item.debit || 0);
          acc.credit += Number(item.credit || 0);
          return acc;
        },
        { debit: 0, credit: 0 }
      ),
    [filteredTransactions]
  );

  const totalEntries = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filteredTransactions.slice(
    startIdx,
    startIdx + PAGE_SIZE
  );

  const buildExportRows = () =>
    filteredTransactions.map((item, idx) => [
      idx + 1,
      item.nameAccountHead || item.particulars || "—",
      formatDate(item.date),
      item.narration || item.particulars || "—",
      item.paymentMode || "—",
      `No: ${item.referenceNo || item.voucherNo || "—"} | Bank: ${
        item.bankName || "—"
      }`,
      Number(item.debit || 0).toFixed(2),
      Number(item.credit || 0).toFixed(2),
    ]);

  const handleCopy = async () => {
    const headers = [
      "SR NO.",
      "NAME / ACCOUNT HEAD",
      "DATE",
      "NARRATION",
      "PAYMENT MODE",
      "TRANSACTION DTL",
      "DEBIT (DR)",
      "CREDIT (CR)",
    ];
    const lines = [
      headers.join("\t"),
      ...buildExportRows().map((r) => r.join("\t")),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setFeedback("Copied Day Book records to clipboard.");
      setTimeout(() => setFeedback(""), 2500);
    } catch {
      setError("Unable to copy to clipboard.");
    }
  };

  const downloadFile = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = (ext = "csv") => {
    const headers = [
      "SR NO.",
      "NAME / ACCOUNT HEAD",
      "DATE",
      "NARRATION",
      "PAYMENT MODE",
      "TRANSACTION DTL",
      "DEBIT (DR)",
      "CREDIT (CR)",
    ];
    const rows = [
      headers.map(csvEscape).join(","),
      ...buildExportRows().map((r) => r.map(csvEscape).join(",")),
    ];
    downloadFile(
      rows.join("\n"),
      `day-book.${ext}`,
      ext === "xls"
        ? "application/vnd.ms-excel;charset=utf-8;"
        : "text/csv;charset=utf-8;"
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const showingFrom = totalEntries === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + PAGE_SIZE, totalEntries);

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Daily Transaction Ledger (Day Book)
      </h1>

      {/* Accounting Filters Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
          <Filter size={16} />
          <span>Accounting Filters</span>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Head Type
            </label>
            <select
              value={headType}
              onChange={(e) => setHeadType(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
            >
              <option value="Select">Select</option>
              {(allHeadTypes.length > 0
                ? allHeadTypes
                : ["Income", "Expense", "Payout", "Advance"]
              ).map((ht) => (
                <option key={ht} value={ht}>
                  {ht}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Sub Head
            </label>
            <select
              value={subHead}
              onChange={(e) => setSubHead(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
            >
              <option value="All Head">All Head</option>
              {allSubHeads.map((sh) => (
                <option key={sh} value={sh}>
                  {sh}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#420000] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Search size={16} />
              )}
              <span>Search</span>
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm font-semibold">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold">
          {feedback}
        </div>
      )}

      {/* Daily Records Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#C89B3C] text-white px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-sm">
            <BookOpen size={16} />
            <span>Daily Records</span>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-slate-800 hover:bg-slate-50 text-xs font-bold shadow-2xs cursor-pointer"
          >
            <Printer size={14} />
            <span>Print Ledger</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Export & Search Toolbar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv("csv")}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                CSV
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv("xls")}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Excel
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Print
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                Search:
              </label>
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                className="w-48 sm:w-56 px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-slate-100 rounded-lg">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4 whitespace-nowrap">SR NO.</th>
                  <th className="py-3 px-4 whitespace-nowrap">NAME / ACCOUNT HEAD</th>
                  <th className="py-3 px-4 whitespace-nowrap">DATE</th>
                  <th className="py-3 px-4 whitespace-nowrap">NARRATION</th>
                  <th className="py-3 px-4 whitespace-nowrap">PAYMENT MODE</th>
                  <th className="py-3 px-4 whitespace-nowrap">TRANSACTION DTL</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">DEBIT (DR)</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">CREDIT (CR)</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400">
                      Loading daily records...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-6 px-4 text-slate-500">
                      No data available in table
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((item, idx) => (
                    <tr key={item.id || idx} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-700">
                        {startIdx + idx + 1}
                      </td>
                      <td className="py-3 px-4 min-w-[200px]">
                        <div className="font-bold text-slate-900">
                          {item.nameAccountHead || item.particulars || "—"}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.headType} • {item.subHead || item.category}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar size={13} className="text-slate-400" />
                          <span>{formatDate(item.date)}</span>
                        </span>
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
                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        <button
                          type="button"
                          onClick={() => setViewingItem(item)}
                          title="View Transaction Details"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#5A0000] hover:border-[#5A0000] cursor-pointer"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50/80 border-t-2 border-slate-200 font-extrabold text-slate-900">
                  <td colSpan={6} className="py-3 px-4 text-right">
                    Total (Opening: {formatINR(summary.openingBalance)} | Closing:{" "}
                    {formatINR(summary.closingBalance)}):
                  </td>
                  <td className="py-3 px-4 text-right text-rose-700 whitespace-nowrap tabular-nums">
                    {formatINR(filteredTotals.debit)}
                  </td>
                  <td className="py-3 px-4 text-right text-emerald-700 whitespace-nowrap tabular-nums">
                    {formatINR(filteredTotals.credit)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 pt-1">
            <div>
              Showing {showingFrom} to {showingTo} of {totalEntries} entries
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
      </div>

      {/* View Transaction Detail Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="bg-[#5A0000] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">
                Transaction Details ({viewingItem.voucherNo || viewingItem.referenceNo || viewingItem.id})
              </h3>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-xs text-slate-500 block">Name / Account Head</span>
                  <span className="font-bold text-slate-900">
                    {viewingItem.nameAccountHead || viewingItem.particulars || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(viewingItem.date)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Head Type / Sub Head</span>
                  <span className="font-semibold text-slate-800">
                    {viewingItem.headType} • {viewingItem.subHead || viewingItem.category}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Payment Mode</span>
                  <span className="font-semibold text-slate-800">
                    {viewingItem.paymentMode || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Debit (DR)</span>
                  <span className="font-extrabold text-rose-700">
                    {Number(viewingItem.debit || 0) > 0
                      ? formatINR(viewingItem.debit)
                      : "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Credit (CR)</span>
                  <span className="font-extrabold text-emerald-700">
                    {Number(viewingItem.credit || 0) > 0
                      ? formatINR(viewingItem.credit)
                      : "—"}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Transaction / Bank Details</span>
                <span className="text-slate-800">
                  No: {viewingItem.referenceNo || viewingItem.voucherNo || "—"} | Bank:{" "}
                  {viewingItem.bankName || "—"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Narration</span>
                <span className="text-slate-800">
                  {viewingItem.narration || viewingItem.particulars || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
