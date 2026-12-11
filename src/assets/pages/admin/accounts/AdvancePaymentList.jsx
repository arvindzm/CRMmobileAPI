import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Filter,
  Search,
  History,
  Eye,
  Trash2,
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

export default function AdvancePaymentList() {
  const [memberLoginId, setMemberLoginId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [tableSearch, setTableSearch] = useState("");

  const [advances, setAdvances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [viewingItem, setViewingItem] = useState(null);
  const [deletingId, setDeletingId] = useState("");

  const fetchAdvances = useCallback(async (filters = {}) => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      const code = (filters.memberLoginId ?? "").trim().toUpperCase();
      if (code) params.associateCode = code;
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;

      const res = await api.get("/associates/admin/advances", { params });
      if (res.data?.success) {
        setAdvances(Array.isArray(res.data.advances) ? res.data.advances : []);
        setCurrentPage(1);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to load advance payment records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdvances({ memberLoginId: "", fromDate: "", toDate: "" });
  }, [fetchAdvances]);

  const handleGetDetails = (e) => {
    e.preventDefault();
    fetchAdvances({ memberLoginId, fromDate, toDate });
  };

  const filteredAdvances = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return advances;
    return advances.filter((item) => {
      const hay = [
        formatDate(item.paymentDate || item.createdAt),
        item.associateCode,
        item.associateName,
        item.paymentMode,
        item.transactionRef,
        item.advanceNo,
        item.bankDetails,
        item.debitBank,
        item.bankName,
        item.remarks,
        item.amount,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [advances, tableSearch]);

  useEffect(() => {
    setCurrentPage(1);
  }, [tableSearch]);

  const totalEntries = filteredAdvances.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filteredAdvances.slice(startIdx, startIdx + PAGE_SIZE);

  const grandTotal = useMemo(
    () =>
      filteredAdvances.reduce(
        (sum, item) => sum + (Number(item.amount) || 0),
        0
      ),
    [filteredAdvances]
  );

  const buildExportRows = () =>
    filteredAdvances.map((item) => [
      formatDate(item.paymentDate || item.createdAt),
      `${item.associateName || "—"} (${item.associateCode || "—"})`,
      item.paymentMode || "—",
      [item.transactionRef || item.advanceNo, item.bankDetails || item.debitBank || item.bankName]
        .filter(Boolean)
        .join(" | ") || "—",
      item.remarks || "—",
      Number(item.amount || 0).toFixed(2),
    ]);

  const handleCopy = async () => {
    const headers = [
      "PMT DATE",
      "MEMBER DTL",
      "MODE",
      "REFERENCE / BANK",
      "DESCRIPTION",
      "AMOUNT",
    ];
    const lines = [headers.join("\t"), ...buildExportRows().map((r) => r.join("\t"))];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setFeedback("Copied table rows to clipboard.");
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
      "PMT DATE",
      "MEMBER DTL",
      "MODE",
      "REFERENCE / BANK",
      "DESCRIPTION",
      "AMOUNT",
    ];
    const rows = [
      headers.map(csvEscape).join(","),
      ...buildExportRows().map((r) => r.map(csvEscape).join(",")),
    ];
    downloadFile(
      rows.join("\n"),
      `advance-payments.${ext}`,
      ext === "xls"
        ? "application/vnd.ms-excel;charset=utf-8;"
        : "text/csv;charset=utf-8;"
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDelete = async (item) => {
    if (
      !window.confirm(
        `Delete advance payment ${item.advanceNo} (₹${Number(
          item.amount || 0
        ).toLocaleString("en-IN")}) for ${item.associateCode}?`
      )
    ) {
      return;
    }

    try {
      setDeletingId(item._id);
      setError("");
      const res = await api.delete(`/associates/admin/advances/${item._id}`);
      if (res.data?.success) {
        setAdvances((prev) => prev.filter((a) => a._id !== item._id));
        setFeedback(res.data.message || "Advance payment deleted.");
        setTimeout(() => setFeedback(""), 3000);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to delete advance payment."
      );
    } finally {
      setDeletingId("");
    }
  };

  const showingFrom = totalEntries === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + PAGE_SIZE, totalEntries);

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Advance Payment Directory
      </h1>

      {/* Search & Filter Records Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
          <Filter size={16} />
          <span>Search &amp; Filter Records</span>
        </div>

        <form
          onSubmit={handleGetDetails}
          className="p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Member Login ID
            </label>
            <input
              type="text"
              value={memberLoginId}
              onChange={(e) => setMemberLoginId(e.target.value)}
              placeholder="Enter Login ID"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
            />
          </div>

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
            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#430000] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Search size={16} />
              )}
              <span>Get Details</span>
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

      {/* Advance Payment History Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-[#C89B3C] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
          <History size={16} />
          <span>Advance Payment History</span>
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
                  <th className="py-3 px-4 whitespace-nowrap">PMT DATE</th>
                  <th className="py-3 px-4 whitespace-nowrap">MEMBER DTL</th>
                  <th className="py-3 px-4 whitespace-nowrap">MODE</th>
                  <th className="py-3 px-4 whitespace-nowrap">REFERENCE / BANK</th>
                  <th className="py-3 px-4 whitespace-nowrap">DESCRIPTION</th>
                  <th className="py-3 px-4 whitespace-nowrap text-right">AMOUNT</th>
                  <th className="py-3 px-4 whitespace-nowrap text-center">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      Loading advance payment records...
                    </td>
                  </tr>
                ) : paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 px-4 text-slate-500">
                      No data available in table
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((item) => {
                    const refBank = [
                      item.transactionRef || item.advanceNo,
                      item.bankDetails || item.debitBank || item.bankName,
                    ]
                      .filter(Boolean)
                      .join(" | ");

                    return (
                      <tr key={item._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                          {formatDate(item.paymentDate || item.createdAt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            {item.associateName || "—"}
                          </div>
                          <div className="text-[11px] text-slate-500 font-semibold">
                            {item.associateCode}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {item.paymentMode || "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-[240px] truncate" title={refBank}>
                          {refBank || "—"}
                        </td>
                        <td className="py-3 px-4 text-slate-600 max-w-[240px] truncate" title={item.remarks || ""}>
                          {item.remarks || "—"}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-slate-900 tabular-nums">
                          {formatINR(item.amount)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-center">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingItem(item)}
                              title="View Details"
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-[#5A0000] hover:border-[#5A0000] cursor-pointer"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              disabled={deletingId === item._id}
                              title="Delete Record"
                              className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50/70 border-t border-slate-200">
                  <td colSpan={5} className="py-3 px-4 text-right font-extrabold text-slate-800">
                    Grand Total:
                  </td>
                  <td className="py-3 px-4 text-right font-extrabold text-[#1e3a8a] whitespace-nowrap tabular-nums">
                    {formatINR(grandTotal)}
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

      {/* View Detail Modal */}
      {viewingItem && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="bg-[#5A0000] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">
                Advance Payment Details ({viewingItem.advanceNo})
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
                  <span className="text-xs text-slate-500 block">Member</span>
                  <span className="font-bold text-slate-900">
                    {viewingItem.associateName || "—"} ({viewingItem.associateCode})
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Payment Date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(viewingItem.paymentDate || viewingItem.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Amount</span>
                  <span className="font-extrabold text-[#5A0000]">
                    {formatINR(viewingItem.amount)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Payment Mode</span>
                  <span className="font-semibold text-slate-800">
                    {viewingItem.paymentMode || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Transaction / Ref No</span>
                  <span className="font-semibold text-slate-800">
                    {viewingItem.transactionRef || viewingItem.advanceNo || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Status</span>
                  <span className="font-semibold text-emerald-700">
                    {viewingItem.status || "Active"}
                  </span>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Bank Details</span>
                <span className="text-slate-800">
                  {viewingItem.bankDetails || "—"}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Description / Narration</span>
                <span className="text-slate-800">
                  {viewingItem.remarks || "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
