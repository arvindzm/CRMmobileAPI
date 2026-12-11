import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  FileBarChart2,
  Printer,
  Download,
  Search,
  Eye,
  X,
  AlertCircle,
} from "lucide-react";
import api from "../../../services/api";
import { formatInrAmount } from "./associateUtils";

const formatClosingDate = (isoString) => {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

// Prevent CSV formula injection when exporting financial cells to Excel
const escapeCsvCell = (value) => {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};

export default function AssociatePayoutReport() {
  const [filters, setFilters] = useState({
    payoutNo: "",
    fromDate: "",
    toDate: "",
  });
  const [payouts, setPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [selectedStatement, setSelectedStatement] = useState(null);

  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);

  const fetchReport = useCallback(async (activeFilters) => {
    try {
      setLoading(true);
      setErrorMsg("");
      const params = new URLSearchParams();
      if (activeFilters.payoutNo.trim()) {
        params.append("payoutNo", activeFilters.payoutNo.trim());
      }
      if (activeFilters.fromDate) {
        params.append("fromDate", activeFilters.fromDate);
      }
      if (activeFilters.toDate) {
        params.append("toDate", activeFilters.toDate);
      }
      const query = params.toString();
      const res = await api.get(
        query ? `/associates/me/payout-report?${query}` : "/associates/me/payout-report"
      );
      if (res.data?.success) {
        setPayouts(Array.isArray(res.data.payouts) ? res.data.payouts : []);
      }
    } catch (err) {
      setErrorMsg(
        err.response?.data?.message ||
          "Unable to load payout report from server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport({ payoutNo: "", fromDate: "", toDate: "" });
  }, [fetchReport]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedStatement && !dialog.open) {
      dialog.showModal();
    } else if (!selectedStatement && dialog.open) {
      dialog.close();
    }
  }, [selectedStatement]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchReport(filters);
  };

  const handleDownloadExcel = () => {
    const headers = [
      "Sr No.",
      "Login Id",
      "First Name",
      "Payout No",
      "Closing Date",
      "Direct Income",
      "Level Income",
      "Team Income",
      "Other Income",
      "Gross Amount",
      "Admin Charges (-2%)",
      "TDS Amount (-2%)",
      "NET Payable Amount",
      "Customers Count",
    ];

    const rows = payouts.map((row, idx) => [
      idx + 1,
      row.loginId || "",
      row.firstName || "",
      row.payoutNo || "",
      formatClosingDate(row.closingDate),
      Number(row.directIncome || 0).toFixed(2),
      Number(row.levelIncome || 0).toFixed(2),
      Number(row.teamIncome || 0).toFixed(2),
      Number(row.otherIncome || 0).toFixed(2),
      Number(row.grossAmount || 0).toFixed(2),
      Number(row.adminCharges || 0).toFixed(2),
      Number(row.tdsAmount || 0).toFixed(2),
      Number(row.netPayableAmount || 0).toFixed(2),
      Array.isArray(row.customers) ? row.customers.length : 0,
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((line) => line.map(escapeCsvCell).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], {
      type: "application/vnd.ms-excel;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `payout-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const isPointerOutsideDialog = (e, dialog) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <div className="space-y-5">
      <style>{`
        dialog.payout-customer-dialog:modal { overscroll-behavior: contain; }
        dialog.payout-customer-dialog::backdrop {
          overflow: hidden;
          overscroll-behavior: contain;
          background: rgba(15, 23, 42, 0.55);
        }
      `}</style>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Top Banner Header */}
        <div className="bg-[#580816] px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-rose-700 border-2 border-white/80 flex items-center justify-center shadow-xs shrink-0">
              <FileBarChart2 className="w-5 h-5 text-white" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="payout-report-heading"
                className="text-xl sm:text-2xl font-extrabold tracking-tight"
              >
                Payout Report
              </h2>
              <p className="text-sm text-white/85 mt-0.5">
                View and export your monthly payouts and commission breakdown
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Report</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#b88a38] hover:bg-[#a3782e] text-white text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download Excel</span>
            </button>
          </div>
        </div>

        {/* Filter Payouts Form */}
        <div className="p-5 border-b border-slate-200 bg-slate-50/70 space-y-4 print:hidden">
          <h3 className="text-base font-extrabold text-slate-800">
            Filter Payouts
          </h3>

          <search>
            <form
              onSubmit={handleSearchSubmit}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="payout-filter-no"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Payout No
                  </label>
                  <input
                    id="payout-filter-no"
                    name="payoutNo"
                    type="text"
                    autoComplete="off"
                    value={filters.payoutNo}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, payoutNo: e.target.value }))
                    }
                    placeholder="e.g. 102"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#580816]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="payout-filter-from"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    From Date
                  </label>
                  <input
                    id="payout-filter-from"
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
                    htmlFor="payout-filter-to"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    To Date
                  </label>
                  <input
                    id="payout-filter-to"
                    name="toDate"
                    type="date"
                    value={filters.toDate}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, toDate: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#580816]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#580816] hover:bg-[#480612] text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>{loading ? "Searching..." : "Search"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>Print</span>
                </button>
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

        {/* Payout Breakdown Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="payout-report-heading"
          className="overflow-auto max-h-[560px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#580816]"
        >
          <table className="w-full text-left text-sm border-separate border-spacing-0 min-w-[1250px]">
            <thead className="sticky top-0 z-10 bg-slate-100 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
              <tr>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  Sr No.
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  Login Id
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  First Name
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  Payout No
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap">
                  Closing Date
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Direct Income
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Level Income
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Team Income
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Other Income
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Gross Amount
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  Admin Charge
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  TDS Deduction
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-right">
                  NET Payable Amount
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-center">
                  Status
                </th>
                <th scope="col" className="py-3.5 px-3 border-b border-slate-200 whitespace-nowrap text-center print:hidden">
                  Action / Customer Details
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-10 text-center text-slate-400">
                    Loading payout records...
                  </td>
                </tr>
              ) : payouts.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-10 text-center text-slate-400">
                    No payout records found for the selected criteria.
                  </td>
                </tr>
              ) : (
                payouts.map((row, idx) => (
                  <tr key={row.payoutNo || idx} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-[#580816] whitespace-nowrap">
                      {row.loginId || "—"}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap capitalize">
                      {row.firstName || "—"}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                      {row.payoutNo}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {formatClosingDate(row.closingDate)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-slate-800">
                      Rs. {formatInrAmount(row.directIncome)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-slate-800">
                      Rs. {formatInrAmount(row.levelIncome)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-slate-800">
                      Rs. {formatInrAmount(row.teamIncome)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-slate-800">
                      Rs. {formatInrAmount(row.otherIncome)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-bold text-slate-900">
                      Rs. {formatInrAmount(row.grossAmount)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold text-rose-700">
                      -Rs. {formatInrAmount(row.adminCharges)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-semibold text-rose-700">
                      -Rs. {formatInrAmount(row.tdsAmount)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-black text-emerald-700">
                      Rs. {formatInrAmount(row.netPayableAmount)}
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          row.status === "Paid"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : row.status === "Approved"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {row.status || "Pending"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap print:hidden">
                      <button
                        type="button"
                        onClick={() => setSelectedStatement(row)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#580816]/10 hover:bg-[#580816]/20 text-[#580816] text-xs sm:text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#580816]"
                      >
                        <Eye className="w-4 h-4" aria-hidden="true" />
                        <span>
                          View ({Array.isArray(row.customers) ? row.customers.length : 0})
                        </span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Native Accessible Modal Dialog for Customer Commission Breakdown */}
      <dialog
        ref={dialogRef}
        closedBy="any"
        aria-labelledby="payout-customer-dialog-title"
        onClose={() => setSelectedStatement(null)}
        onPointerDown={(e) => {
          if (dialogRef.current) {
            pressedOutsideRef.current = isPointerOutsideDialog(e, dialogRef.current);
          }
        }}
        onPointerUp={(e) => {
          if (
            dialogRef.current &&
            !("closedBy" in HTMLDialogElement.prototype) &&
            pressedOutsideRef.current &&
            isPointerOutsideDialog(e, dialogRef.current)
          ) {
            setSelectedStatement(null);
          }
          pressedOutsideRef.current = false;
        }}
        className="payout-customer-dialog m-auto w-[calc(100%-2rem)] max-w-4xl rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl"
      >
        {selectedStatement && (
          <div className="flex flex-col max-h-[85vh]">
            <div className="bg-[#580816] px-5 py-4 flex items-center justify-between gap-3 text-white">
              <div>
                <h3
                  id="payout-customer-dialog-title"
                  className="text-lg sm:text-xl font-extrabold"
                >
                  Customer Details — Payout No {selectedStatement.payoutNo}
                </h3>
                <p className="text-sm text-white/85 mt-0.5">
                  Closing Date: {formatClosingDate(selectedStatement.closingDate)} | NET Payable: Rs.{" "}
                  {formatInrAmount(selectedStatement.netPayableAmount)}
                </p>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close customer details"
                  autoFocus
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="overflow-auto p-5">
              <table className="w-full text-left text-sm border-separate border-spacing-0 min-w-[850px]">
                <thead className="bg-slate-100 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
                  <tr>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200">Sr No.</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200">Booking / Date</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200">Customer & Plot</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-right">Sale Price</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-center">Desig. %</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-right">Gross Comm</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-right">TDS Ded.</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-right">Admin Ded.</th>
                    <th scope="col" className="py-2.5 px-3 border-b border-slate-200 text-right">Net Comm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!selectedStatement.customers || selectedStatement.customers.length === 0) ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-400">
                        No customer booking breakdown attached.
                      </td>
                    </tr>
                  ) : (
                    selectedStatement.customers.map((cust, idx) => (
                      <tr key={`${cust.bookingNo}-${idx}`} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-semibold text-slate-700">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-[#580816]">{cust.bookingNo}</div>
                          <div className="text-[11px] text-slate-400">
                            {cust.bookingDate ? new Date(cust.bookingDate).toLocaleDateString("en-IN") : "—"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{cust.customerName}</div>
                          <div className="text-xs text-slate-500">
                            Plot {cust.plotNumber || "N/A"}{cust.siteName ? ` • ${cust.siteName}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-800 font-medium">
                          Rs. {formatInrAmount(cust.plotSalePrice || cust.totalPaid || cust.netAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                          {cust.designationCommissionPct !== undefined ? `${cust.designationCommissionPct}%` : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-blue-900">
                          Rs. {formatInrAmount(cust.grossCommission || cust.incomeAmount)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-rose-700 font-medium">
                          -Rs. {formatInrAmount(cust.tdsAmount || 0)}
                          {cust.tdsPct !== undefined && <span className="block text-[10px] text-slate-400">({cust.tdsPct}%)</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-rose-700 font-medium">
                          -Rs. {formatInrAmount(cust.adminChargeAmount || 0)}
                          {cust.adminChargePct !== undefined && <span className="block text-[10px] text-slate-400">({cust.adminChargePct}%)</span>}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-black text-emerald-700">
                          Rs. {formatInrAmount(cust.netCommission || cust.incomeAmount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
