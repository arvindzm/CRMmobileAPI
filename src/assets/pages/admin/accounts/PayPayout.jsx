import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  CheckCircle2,
  CheckCheck,
  AlertCircle,
  Loader2,
  X,
  ListChecks,
  RefreshCw,
  HandCoins,
  ChevronDown,
  ChevronUp,
  Calendar,
  Calculator,
  ShieldAlert,
} from "lucide-react";
import api from "../../../../services/api";

const formatRs = (val) => `Rs. ${Number(val || 0).toFixed(2)}`;

const MONTHS = [
  { value: "all", label: "All Months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

export default function PayPayout() {
  const now = useMemo(() => new Date(), []);
  const defaultMonth = String(now.getMonth() + 1);
  const defaultYear = String(now.getFullYear());
  const defaultFromDate = `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}-01`;
  const defaultToDate = now.toISOString().slice(0, 10);

  const [payoutRows, setPayoutRows] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [search, setSearch] = useState("");

  // Generation mode & period state (Monthly Payout is default)
  const [payoutMode, setPayoutMode] = useState("monthly");
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [selectedYear, setSelectedYear] = useState(defaultYear);
  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [previewData, setPreviewData] = useState(null);

  // History / Balance table filter state ("all" allowed only for viewing history)
  const [historyPeriodFilter, setHistoryPeriodFilter] = useState("all");
  const [historyMonth, setHistoryMonth] = useState("all");
  const [historyYear, setHistoryYear] = useState("all");
  const [statusFilter, setStatusFilter] = useState("Payable");
  const [expandedRowKey, setExpandedRowKey] = useState(null);
  const [ineligibleCount, setIneligibleCount] = useState(0);
  const [feedback, setFeedback] = useState(null);

  // Release Payout Payment Modal State
  const [modalRow, setModalRow] = useState(null);
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [debitBank, setDebitBank] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [transactionRef, setTransactionRef] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankBranch, setBankBranch] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const yearOptions = useMemo(() => {
    const cur = new Date().getFullYear();
    return ["all", String(cur - 2), String(cur - 1), String(cur), String(cur + 1)];
  }, []);

  const generationYears = useMemo(
    () => yearOptions.filter((y) => y !== "all"),
    [yearOptions]
  );

  const generationMonths = useMemo(
    () => MONTHS.filter((m) => m.value !== "all"),
    []
  );

  const fetchPayoutsAndBanks = useCallback(async () => {
    try {
      setLoading(true);
      const reqStatusParam =
        statusFilter === "Payable"
          ? "Approved"
          : statusFilter === "Paid"
          ? "Paid"
          : undefined;

      const [balRes, reqRes, bankRes] = await Promise.allSettled([
        api.get("/monthly-payouts/admin/pending-balances", {
          params: {
            mode: historyPeriodFilter,
            month: historyMonth,
            year: historyYear,
            status: statusFilter,
          },
        }),
        api.get("/associates/admin/payouts", {
          params: reqStatusParam ? { status: reqStatusParam } : {},
        }),
        api.get("/banks"),
      ]);

      const combined = [];

      if (balRes.status === "fulfilled" && balRes.value.data?.success) {
        for (const b of balRes.value.data.balances || []) {
          combined.push(b);
        }
        setIneligibleCount(Number(balRes.value.data.ineligibleCount || 0));
      } else {
        setIneligibleCount(0);
      }

      if (reqRes.status === "fulfilled" && reqRes.value.data?.success) {
        for (const r of reqRes.value.data.payouts || []) {
          const payable = Number(r.amount ?? 0);
          if (payable > 0) {
            const d = r.createdAt ? new Date(r.createdAt) : null;
            const rMonth = d ? d.getMonth() + 1 : null;
            const rYear = d ? d.getFullYear() : null;
            if (historyPeriodFilter === "custom") continue;
            if (historyMonth !== "all" && String(rMonth) !== historyMonth) continue;
            if (historyYear !== "all" && String(rYear) !== historyYear) continue;

            combined.push({
              _id: r._id,
              kind: "request",
              isLiveUnclosed: false,
              associateCode: r.associateCode || "—",
              associateName: String(r.associateName || "—").toUpperCase(),
              totalPlotSales: 0,
              totalCustomerPaid: 0,
              designationCommissionPct: 0,
              grossCommission: payable,
              tdsPct: 0,
              totalTdsDeduction: 0,
              adminChargePct: 0,
              totalAdminChargeDeduction: 0,
              payableAmount: payable,
              month: rMonth,
              year: rYear,
              monthKey:
                rMonth && rYear
                  ? `${rYear}-${String(rMonth).padStart(2, "0")}`
                  : "—",
              payoutDate: r.createdAt,
              transactionRef: r.transactionRef || "",
              payoutNo: r.requestNo || "",
              status: r.status,
              paymentDetails: [],
            });
          }
        }
      }

      setPayoutRows(combined);

      if (bankRes.status === "fulfilled") {
        const list =
          bankRes.value.data?.banks ||
          bankRes.value.data?.data ||
          (Array.isArray(bankRes.value.data) ? bankRes.value.data : []);
        setBanks(list);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load payable payouts.",
      });
    } finally {
      setLoading(false);
    }
  }, [historyPeriodFilter, historyMonth, historyYear, statusFilter]);

  useEffect(() => {
    fetchPayoutsAndBanks();
  }, [fetchPayoutsAndBanks]);

  const buildGenerationPayload = () => {
    if (payoutMode === "custom") {
      if (!fromDate || !toDate) {
        setFeedback({
          type: "error",
          text: "Please select both From Date and To Date for Custom Date Range payout.",
        });
        return null;
      }
      if (new Date(fromDate) > new Date(toDate)) {
        setFeedback({
          type: "error",
          text: "From Date cannot be after To Date.",
        });
        return null;
      }
      return {
        mode: "custom",
        fromDate,
        toDate,
      };
    }

    if (!selectedMonth || selectedMonth === "all" || !selectedYear || selectedYear === "all") {
      setFeedback({
        type: "error",
        text: "Please select a single Month and Year for Monthly Payout generation.",
      });
      return null;
    }

    return {
      mode: "monthly",
      month: selectedMonth,
      year: selectedYear,
    };
  };

  const handlePreviewClosing = async () => {
    const payload = buildGenerationPayload();
    if (!payload) return;
    try {
      setPreviewing(true);
      setFeedback(null);
      const res = await api.post("/monthly-payouts/admin/preview-closing", payload);
      setPreviewData(res.data || null);
    } catch (err) {
      setPreviewData(null);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to calculate payout preview.",
      });
    } finally {
      setPreviewing(false);
    }
  };

  const handleRunPayoutClosing = async () => {
    const payload = buildGenerationPayload();
    if (!payload) return;
    try {
      setClosing(true);
      setFeedback(null);
      const res = await api.post("/monthly-payouts/admin/run-closing", payload);
      setFeedback({
        type: "success",
        text:
          res.data?.message ||
          "Payout closing completed for all eligible associates.",
      });
      setPreviewData(null);
      await fetchPayoutsAndBanks();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to run payout closing.",
      });
    } finally {
      setClosing(false);
    }
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payoutRows;
    return payoutRows.filter(
      (row) =>
        row.associateCode.toLowerCase().includes(q) ||
        row.associateName.toLowerCase().includes(q) ||
        String(row.periodLabel || row.monthKey || "").toLowerCase().includes(q) ||
        String(row.payableAmount).includes(q)
    );
  }, [payoutRows, search]);

  const openReleaseModal = (row) => {
    setModalRow(row);
    setPaymentMode("Cash");
    setPaymentAmount(String(row.payableAmount));
    setDebitBank("");
    setTransactionDate(new Date().toISOString().slice(0, 10));
    setTransactionRef("");
    setBankName("");
    setBankBranch("");
    setFeedback(null);
  };

  const handleDebitBankChange = (bankId) => {
    setDebitBank(bankId);
    const selected = banks.find((b) => String(b._id) === String(bankId));
    if (selected) {
      setBankName(selected.bankName || "");
      setBankBranch(selected.branchName || selected.branch || "");
    }
  };

  const handleApproveAndRelease = async (e) => {
    e.preventDefault();
    if (!modalRow) return;

    const amountNum = Number(paymentAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({ type: "error", text: "Enter a valid payment amount." });
      return;
    }

    if (paymentMode !== "Cash" && !transactionRef.trim()) {
      setFeedback({
        type: "error",
        text: "Cheque / Txn No is required for non-cash payments.",
      });
      return;
    }

    try {
      setSubmitting(true);
      setFeedback(null);

      const selectedBankObj = banks.find(
        (b) => String(b._id) === String(debitBank)
      );
      const debitBankLabel = selectedBankObj
        ? `${selectedBankObj.bankName}${
            selectedBankObj.accountNumber
              ? ` (${selectedBankObj.accountNumber})`
              : ""
          }`
        : "";

      if (modalRow.kind === "request") {
        await api.put(`/associates/admin/payouts/${modalRow._id}`, {
          status: "Paid",
          paymentMode,
          transactionRef: transactionRef.trim(),
          remarks: [
            `Amount: ${amountNum}`,
            debitBankLabel ? `Debit Bank: ${debitBankLabel}` : "",
            bankName.trim() ? `Bank: ${bankName.trim()}` : "",
            bankBranch.trim() ? `Branch: ${bankBranch.trim()}` : "",
            transactionDate ? `Date: ${transactionDate}` : "",
          ]
            .filter(Boolean)
            .join(" | "),
        });
      } else {
        let targetId = modalRow._id;
        if (modalRow.kind === "live") {
          const closeRes = await api.post("/monthly-payouts/admin/run-closing", {
            associateCode: modalRow.associateCode,
            month: modalRow.month,
            year: modalRow.year,
          });
          const closedDoc = (closeRes.data?.payouts || [])[0];
          if (!closedDoc?._id) {
            throw new Error("Could not generate payout closing record.");
          }
          targetId = closedDoc._id;
        }

        await api.put(`/monthly-payouts/admin/${targetId}/status`, {
          status: "Paid",
          paymentMode,
          paymentAmount: amountNum,
          debitBank: debitBankLabel,
          transactionDate,
          transactionRef: transactionRef.trim(),
          bankName: bankName.trim(),
          bankBranch: bankBranch.trim(),
          notes: `Released via ${paymentMode}${
            transactionRef.trim() ? ` (${transactionRef.trim()})` : ""
          }`,
        });
      }

      setFeedback({
        type: "success",
        text: `Payout released for ${modalRow.associateName} (${modalRow.associateCode}).`,
      });
      setModalRow(null);
      await fetchPayoutsAndBanks();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Failed to release payout payment.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    const lines = [
      [
        "SR NO.",
        "ASSOCIATE ID",
        "ASSOCIATE NAME",
        "CUST. PAID",
        "GROSS COMM.",
        "TDS",
        "ADMIN CHARGE",
        "PAYABLE AMOUNT",
        "MONTH",
        "STATUS",
      ].join("\t"),
      ...filteredRows.map((r, i) =>
        [
          i + 1,
          r.associateCode,
          r.associateName,
          formatRs(r.totalCustomerPaid),
          formatRs(r.grossCommission),
          formatRs(r.totalTdsDeduction),
          formatRs(r.totalAdminChargeDeduction),
          formatRs(r.payableAmount),
          r.monthKey || "—",
          r.status,
        ].join("\t")
      ),
    ];
    await navigator.clipboard?.writeText(lines.join("\n"));
    setFeedback({ type: "success", text: "Table copied to clipboard." });
  };

  const handleExportCsv = (ext = "csv") => {
    const escapeCsv = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      [
        "SR NO.",
        "ASSOCIATE ID",
        "ASSOCIATE NAME",
        "CUST. PAID",
        "GROSS COMM.",
        "TDS",
        "ADMIN CHARGE",
        "PAYABLE AMOUNT",
        "MONTH",
        "STATUS",
      ],
      ...filteredRows.map((r, i) => [
        i + 1,
        r.associateCode,
        r.associateName,
        formatRs(r.totalCustomerPaid),
        formatRs(r.grossCommission),
        formatRs(r.totalTdsDeduction),
        formatRs(r.totalAdminChargeDeduction),
        formatRs(r.payableAmount),
        r.periodLabel || r.monthKey || "—",
        r.status,
      ]),
    ];
    const csv = rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pay-payout.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          Pay Associate Payout
        </h1>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold self-start sm:self-auto">
          <Calendar size={14} className="text-[#5A0000]" />
          <span>
            Mode: {payoutMode === "monthly" ? "Monthly Payout (Default)" : "Custom Date Range"}
          </span>
        </span>
      </div>

      {/* Payout Generation Card (Monthly Default + Custom Date Range) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Payout Generation
            </h2>
            <p className="text-xs text-slate-500">
              Calculate and preview eligible payouts before confirming generation. Closed transactions are protected from duplicate payouts.
            </p>
          </div>
          {/* Mode Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
            <button
              type="button"
              onClick={() => {
                setPayoutMode("monthly");
                setPreviewData(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                payoutMode === "monthly"
                  ? "bg-[#5A0000] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Monthly Payout
            </button>
            <button
              type="button"
              onClick={() => {
                setPayoutMode("custom");
                setPreviewData(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                payoutMode === "custom"
                  ? "bg-[#5A0000] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Custom Date Range
            </button>
          </div>
        </div>

        {/* Period Selection Inputs + Calculate Button */}
        <div className="flex flex-wrap items-end gap-3">
          {payoutMode === "monthly" ? (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Month
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setPreviewData(null);
                  }}
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#5A0000]"
                >
                  {generationMonths.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Year
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value);
                    setPreviewData(null);
                  }}
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#5A0000]"
                >
                  {generationYears.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value);
                    setPreviewData(null);
                  }}
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#5A0000]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setPreviewData(null);
                  }}
                  className="px-3 py-2 text-xs sm:text-sm font-medium border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#5A0000]"
                />
              </div>
            </>
          )}

          <button
            type="button"
            onClick={handlePreviewClosing}
            disabled={previewing || closing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold shadow-xs transition-colors disabled:opacity-60"
          >
            {previewing ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Calculator size={15} />
            )}
            <span>
              {previewing ? "Calculating..." : "Calculate / Preview Summary"}
            </span>
          </button>
        </div>

        {/* Pre-Generation Preview Summary Panel */}
        {previewData && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Selected Period:
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  {previewData.periodLabel}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    previewData.periodType === "custom"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {previewData.periodType === "custom" ? "Custom Date Range" : "Monthly"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
              >
                <X size={14} /> Close Preview
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Eligible Transactions
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {previewData.summary?.eligibleTransactionsCount ?? 0}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Total Eligible Collection
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatRs(previewData.summary?.totalEligibleCollection)}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Gross Commission
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatRs(previewData.summary?.grossCommission)}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  TDS
                </div>
                <div className="text-sm font-extrabold text-rose-700 mt-0.5">
                  {formatRs(previewData.summary?.totalTds)}
                </div>
              </div>
              <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Admin Charge
                </div>
                <div className="text-sm font-extrabold text-rose-700 mt-0.5">
                  {formatRs(previewData.summary?.totalAdminCharge)}
                </div>
              </div>
              <div className="bg-emerald-50 rounded-lg border border-emerald-200 p-2.5">
                <div className="text-[11px] text-emerald-700 font-bold">
                  Net Payable Payout
                </div>
                <div className="text-sm font-extrabold text-emerald-900 mt-0.5">
                  {formatRs(previewData.summary?.netPayablePayout)}
                </div>
              </div>
            </div>

            {previewData.summary?.alreadyClosedCount > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldAlert size={15} className="text-amber-700 shrink-0" />
                  <span>
                    Already Closed / Duplicate Transactions Excluded ({previewData.summary.alreadyClosedCount})
                  </span>
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 pl-5">
                  {(previewData.alreadyClosedTransactions || []).map((dup) => (
                    <div key={dup.transactionCode} className="flex flex-wrap gap-2 text-[11px]">
                      <span className="font-semibold">{dup.transactionCode}</span>
                      <span>({dup.associateCode})</span>
                      <span>{formatRs(dup.customerPaidAmount ?? dup.customerPaid)}</span>
                      <span className="text-amber-700">
                        — Already closed in {dup.claimedByPayoutNo || dup.existingPeriodLabel || "another payout"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-600">
                {previewData.summary?.eligibleTransactionsCount > 0
                  ? `${previewData.summary.associatesCount} associate(s) ready for payout generation.`
                  : "No new eligible transactions found for this period."}
              </div>
              <button
                type="button"
                onClick={handleRunPayoutClosing}
                disabled={
                  closing ||
                  !previewData.summary?.eligibleTransactionsCount
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#5A0000] hover:bg-[#420000] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors disabled:opacity-50"
              >
                <RefreshCw size={15} className={closing ? "animate-spin" : ""} />
                <span>
                  {closing ? "Generating..." : "Confirm & Generate Payout"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-lg border text-xs sm:text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Maroon Card Header */}
        <div className="bg-[#5A0000] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
            <HandCoins size={18} />
            <span>Associates Pending Payout Balance</span>
          </div>
          <span className="px-3 py-1 rounded-md bg-white text-[#1e3a8a] text-xs font-bold shadow-xs">
            Live Wallet Balances
          </span>
        </div>

        {/* History Filters + Export + Search Toolbar */}
        <div className="px-5 pt-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyPeriodFilter}
              onChange={(e) => setHistoryPeriodFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:border-[#5A0000]"
            >
              <option value="all">All Periods</option>
              <option value="monthly">Monthly Only</option>
              <option value="custom">Custom Range Only</option>
            </select>
            <select
              value={historyMonth}
              onChange={(e) => setHistoryMonth(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:border-[#5A0000]"
            >
              {MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              value={historyYear}
              onChange={(e) => setHistoryYear(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:border-[#5A0000]"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y === "all" ? "All Years" : y}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded bg-white focus:outline-none focus:border-[#5A0000]"
            >
              <option value="Payable">Pending / Payable</option>
              <option value="Paid">Paid (History)</option>
              <option value="All">All Statuses</option>
            </select>

            {payoutRows.length > 0 && (
              <div className="inline-flex flex-wrap items-center gap-1.5 ml-0 sm:ml-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv("csv")}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                >
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCsv("xls")}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                >
                  Excel
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                >
                  Print
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="pay-payout-search"
              className="text-xs font-medium text-slate-600"
            >
              Search:
            </label>
            <input
              id="pay-payout-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Associate ID / Name..."
              className="px-3 py-1.5 text-xs sm:text-sm border border-slate-300 rounded focus:outline-none focus:border-[#5A0000] w-48 sm:w-56"
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 size={18} className="animate-spin" />
            Loading payable payouts...
          </div>
        ) : (
          <div className="overflow-x-auto p-4 sm:p-5">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50 border-y border-slate-200 text-slate-600 uppercase text-[11px] font-bold tracking-wide">
                  <th className="px-3 py-3 whitespace-nowrap">SR NO.</th>
                  <th className="px-3 py-3 whitespace-nowrap">ASSOCIATE ID</th>
                  <th className="px-3 py-3 whitespace-nowrap">ASSOCIATE NAME</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">CUST. PAID</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">GROSS COMM.</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">TDS</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">ADMIN CHARGE</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">PAYABLE AMOUNT</th>
                  <th className="px-3 py-3 whitespace-nowrap">MONTH / DATE</th>
                  <th className="px-3 py-3 whitespace-nowrap">STATUS</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">ACTION</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-10 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <CheckCheck size={32} className="text-slate-700" />
                        <span className="text-sm font-medium">
                          All associate payouts are clear! No pending payout balance.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => {
                    const rowKey = `${row.kind}-${row._id}`;
                    const isExpanded = expandedRowKey === rowKey;
                    const hasDetails =
                      Array.isArray(row.paymentDetails) &&
                      row.paymentDetails.length > 0;

                    return (
                      <React.Fragment key={rowKey}>
                        <tr className="hover:bg-sky-50/70 transition-colors">
                          <td className="px-3 py-3.5 text-slate-700 font-medium">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded bg-sky-200/80 text-sky-950 font-semibold text-[11px]">
                              {row.associateCode}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 font-medium text-slate-800 whitespace-nowrap">
                            <div>{row.associateName}</div>
                            {hasDetails && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedRowKey(isExpanded ? null : rowKey)
                                }
                                className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline mt-0.5"
                              >
                                {isExpanded ? (
                                  <ChevronUp size={12} />
                                ) : (
                                  <ChevronDown size={12} />
                                )}
                                {row.paymentDetails.length} payment(s)
                              </button>
                            )}
                          </td>
                          <td className="px-3 py-3.5 text-right text-slate-700 whitespace-nowrap">
                            {formatRs(row.totalCustomerPaid)}
                          </td>
                          <td className="px-3 py-3.5 text-right text-slate-700 whitespace-nowrap">
                            <div>{formatRs(row.grossCommission)}</div>
                            <div className="text-[10px] text-slate-400">
                              ({row.designationCommissionPct || 0}%)
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right text-slate-600 whitespace-nowrap">
                            <div>{formatRs(row.totalTdsDeduction)}</div>
                            <div className="text-[10px] text-slate-400">
                              ({row.tdsPct || 0}%)
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right text-slate-600 whitespace-nowrap">
                            <div>{formatRs(row.totalAdminChargeDeduction)}</div>
                            <div className="text-[10px] text-slate-400">
                              ({row.adminChargePct || 0}%)
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                            {formatRs(row.payableAmount)}
                          </td>
                          <td className="px-3 py-3.5 text-slate-600 whitespace-nowrap">
                            <div className="font-medium">
                              {row.periodLabel || row.monthKey || "—"}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              {row.periodType === "custom" ? (
                                <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Custom
                                </span>
                              ) : row.periodType === "monthly" ? (
                                <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                                  Monthly
                                </span>
                              ) : null}
                              <span className="text-[10px] text-slate-400">
                                {formatDate(row.payoutDate)}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                row.status === "Paid"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : row.status === "Approved"
                                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                  : row.status === "Pending"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-slate-100 text-slate-700 border-slate-200"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="px-3 py-3.5 text-center whitespace-nowrap">
                            {row.status === "Paid" ? (
                              <span className="text-xs font-semibold text-emerald-700">
                                Paid{" "}
                                {row.transactionRef
                                  ? `(${row.transactionRef})`
                                  : ""}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openReleaseModal(row)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#d9534f] hover:bg-[#c9302c] text-white text-xs font-semibold shadow-xs transition-colors"
                              >
                                <CheckCircle2 size={13} />
                                Approve Payout
                              </button>
                            )}
                          </td>
                        </tr>

                        {isExpanded && hasDetails && (
                          <tr className="bg-slate-50/90">
                            <td colSpan={11} className="px-6 py-3">
                              <div className="text-[11px] font-bold text-slate-600 uppercase mb-2">
                                Customer Payment Breakdown ({row.associateCode})
                              </div>
                              <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                                <table className="w-full text-left border-collapse text-[11px]">
                                  <thead className="bg-slate-100 text-slate-600 font-bold">
                                    <tr>
                                      <th className="px-3 py-2">Receipt</th>
                                      <th className="px-3 py-2">Date</th>
                                      <th className="px-3 py-2">Booking / Plot</th>
                                      <th className="px-3 py-2">Customer</th>
                                      <th className="px-3 py-2 text-right">Plot Value</th>
                                      <th className="px-3 py-2 text-right">Paid Amt</th>
                                      <th className="px-3 py-2 text-right">Cumulative</th>
                                      <th className="px-3 py-2">30% Eligibility</th>
                                      <th className="px-3 py-2 text-right">Comm %</th>
                                      <th className="px-3 py-2 text-right">Gross</th>
                                      <th className="px-3 py-2 text-right">TDS</th>
                                      <th className="px-3 py-2 text-right">Admin</th>
                                      <th className="px-3 py-2 text-right">Net Payout</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {row.paymentDetails.map((d, dIdx) => (
                                      <tr key={`${d.receiptNo}-${dIdx}`}>
                                        <td className="px-3 py-1.5 font-semibold text-slate-700">
                                          {d.receiptNo}
                                        </td>
                                        <td className="px-3 py-1.5 text-slate-600">
                                          {formatDate(d.transactionDate)}
                                        </td>
                                        <td className="px-3 py-1.5 text-slate-700">
                                          {d.bookingNo} ({d.plotNumber})
                                        </td>
                                        <td className="px-3 py-1.5 text-slate-700">
                                          {d.customerName}
                                        </td>
                                        <td className="px-3 py-1.5 text-right text-slate-600">
                                          {d.totalPlotSaleValue ? formatRs(d.totalPlotSaleValue) : "—"}
                                        </td>
                                        <td className="px-3 py-1.5 text-right font-medium">
                                          {formatRs(d.customerPaidAmount)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right text-slate-600">
                                          {d.cumulativePaidAmount
                                            ? `${formatRs(d.cumulativePaidAmount)} (${d.paymentPct}%)`
                                            : "—"}
                                        </td>
                                        <td className="px-3 py-1.5">
                                          <span className="inline-flex px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                                            {d.eligibilityStatus || "Eligible (>=30%)"}
                                          </span>
                                        </td>
                                        <td className="px-3 py-1.5 text-right">
                                          {d.designationCommissionPct}%
                                        </td>
                                        <td className="px-3 py-1.5 text-right">
                                          {formatRs(d.grossCommission)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right">
                                          {formatRs(d.tdsAmount)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right">
                                          {formatRs(d.adminChargeAmount)}
                                        </td>
                                        <td className="px-3 py-1.5 text-right font-bold text-slate-900">
                                          {formatRs(d.netCommission)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
            {ineligibleCount > 0 && statusFilter !== "Paid" && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
                {ineligibleCount} confirmed customer payment(s) are currently below the 30% plot sale threshold and will automatically become eligible once cumulative payments reach 30%.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Release Payout Payment Modal */}
      {modalRow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleApproveAndRelease}
            className="bg-white rounded-md max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200"
          >
            {/* Dark Blue Header */}
            <div className="bg-[#1e3a8a] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-base">
                <ListChecks size={18} />
                <span>Release Payout Payment</span>
              </div>
              <button
                type="button"
                onClick={() => setModalRow(null)}
                className="text-white/80 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Cyan Info Bar */}
              <div className="bg-[#0ea5e9] text-white px-4 py-2 rounded flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs sm:text-sm font-semibold">
                <span>
                  Associate: {modalRow.associateName} ({modalRow.associateCode})
                </span>
                <span>
                  Due Balance: {Number(modalRow.payableAmount).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="NEFT/RTGS">NEFT/RTGS</option>
                    <option value="UPI">UPI</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Amount (Rs.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Debit From Bank
                  </label>
                  <select
                    value={debitBank}
                    onChange={(e) => handleDebitBankChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="">Select Bank</option>
                    {banks.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.bankName}
                        {b.accountNumber ? ` (${b.accountNumber})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Transaction Date *
                  </label>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cheque / Txn No *
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Txn / Cheque No"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Bank Name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank Branch
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="Bank Branch"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalRow(null)}
                  className="px-4 py-2 rounded bg-slate-500 hover:bg-slate-600 text-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#2e7d32] hover:bg-[#1b5e20] text-white text-xs font-semibold disabled:opacity-50"
                >
                  <CheckCircle2 size={14} />
                  {submitting ? "Processing..." : "Approve & Release Payment"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
