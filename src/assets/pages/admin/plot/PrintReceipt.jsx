import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  Filter,
  Printer,
  FileDown,
  Eye,
  RotateCcw,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import { jsPDF } from "jspdf";
import api from "../../../../services/api";

function fmtMoney(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "₹ 0";
  return "₹ " + Number(val).toLocaleString("en-IN");
}

function fmtMoneyPdf(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "Rs. 0";
  return "Rs. " + Number(val).toLocaleString("en-IN");
}

function fmtDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(val);
  }
}

// Convert integer amount to Indian Rupees in words
function numberToIndianWords(num) {
  const n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  const twoDigits = (val) => {
    if (val < 20) return ones[val];
    return tens[Math.floor(val / 10)] + (val % 10 ? " " + ones[val % 10] : "");
  };

  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ones[hundred]} Hundred`);
  if (rest) parts.push(twoDigits(rest));

  return `Rupees ${parts.join(" ")} Only`;
}

export default function PrintReceipt() {
  // ── Search & Filter State (Card 1: Search Allotments to Print) ────────────
  const [filters, setFilters] = useState({
    customerId: "",
    associateId: "",
    fromDate: "",
    toDate: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
    bookingNo: "",
  });

  const [appliedFilters, setAppliedFilters] = useState({
    customerId: "",
    associateId: "",
    fromDate: "",
    toDate: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
    bookingNo: "",
  });

  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);

  // ── Table State (Card 2: Allotment Receipts) ──────────────────────────────
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 15;

  // ── Receipt Modal & Company Header Info ───────────────────────────────────
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState(null);
  const [companyInfo, setCompanyInfo] = useState({
    companyName: "AucTech RealEstate Pvt. Ltd.",
    companyAddress: "",
  });

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Fetch Location Meta & Company Info ────────────────────────────────────
  const fetchLocationMeta = useCallback(async (selectedSite = "", selectedSector = "") => {
    try {
      const res = await api.get("/plots/filters-meta", {
        params: { site: selectedSite, sector: selectedSector },
      });
      if (res.data?.filtersMeta) {
        const m = res.data.filtersMeta;
        setSiteOptions(m.sites || []);
        setSectorOptions(m.sectors || []);
        setBlockOptions(m.blocks || []);
      }
    } catch {
      // silent
    }
  }, []);

  const fetchCompanyInfo = useCallback(async () => {
    try {
      const res = await api.get("/plot-registries/template");
      if (res.data?.template) {
        setCompanyInfo({
          companyName: res.data.template.companyName || "AucTech RealEstate Pvt. Ltd.",
          companyAddress: res.data.template.companyAddress || "",
        });
      }
    } catch {
      // silent fallback
    }
  }, []);

  // ── Fetch Receipts from Backend ───────────────────────────────────────────
  const fetchReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: currentPage,
        limit: pageSize,
      };
      if (tableSearch.trim()) params.search = tableSearch.trim();
      if (appliedFilters.customerId) params.customer = appliedFilters.customerId;
      if (appliedFilters.associateId) params.associate = appliedFilters.associateId;
      if (appliedFilters.fromDate) params.fromDate = appliedFilters.fromDate;
      if (appliedFilters.toDate) params.toDate = appliedFilters.toDate;
      if (appliedFilters.site) params.site = appliedFilters.site;
      if (appliedFilters.sector) params.sector = appliedFilters.sector;
      if (appliedFilters.block) params.block = appliedFilters.block;
      if (appliedFilters.plotNumber) params.plotNumber = appliedFilters.plotNumber;
      if (appliedFilters.bookingNo) params.bookingNo = appliedFilters.bookingNo;

      const res = await api.get("/plot-payments", { params });
      if (res.data?.success) {
        setReceipts(res.data.payments || []);
        setTotalCount(res.data.totalCount || 0);
        setTotalPages(Math.max(1, res.data.totalPages || 1));
      } else {
        setReceipts([]);
      }
    } catch (err) {
      console.error("Failed to fetch receipts:", err);
      showToast("error", err.response?.data?.message || "Failed to load receipt records.");
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, tableSearch, appliedFilters, showToast]);

  useEffect(() => {
    fetchLocationMeta();
    fetchCompanyInfo();
  }, [fetchLocationMeta, fetchCompanyInfo]);

  useEffect(() => {
    fetchReceipts();
  }, [fetchReceipts]);

  // ── Filter Handlers ───────────────────────────────────────────────────────
  const handleSiteChange = (e) => {
    const val = e.target.value;
    setFilters((p) => ({ ...p, site: val, sector: "", block: "" }));
    fetchLocationMeta(val, "");
  };

  const handleSectorChange = (e) => {
    const val = e.target.value;
    setFilters((p) => ({ ...p, sector: val, block: "" }));
    fetchLocationMeta(filters.site, val);
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleResetFilters = () => {
    const empty = {
      customerId: "",
      associateId: "",
      fromDate: "",
      toDate: "",
      site: "",
      sector: "",
      block: "",
      plotNumber: "",
      bookingNo: "",
    };
    setFilters(empty);
    setAppliedFilters(empty);
    setTableSearch("");
    setCurrentPage(1);
    fetchLocationMeta("", "");
  };

  // ── Fetch Full Populated Receipt for View / Print / PDF ───────────────────
  const openReceiptDetail = async (rec, mode = "view") => {
    const id = rec._id || rec.id;
    setLoadingReceiptId(id);
    try {
      const res = await api.get(`/plot-payments/${id}`);
      if (res.data?.success && res.data.payment) {
        const full = res.data.payment;
        if (mode === "pdf") {
          downloadReceiptPDF(full);
        } else {
          setActiveReceipt(full);
          if (mode === "print") {
            setTimeout(() => window.print(), 250);
          }
        }
      } else {
        showToast("error", "Unable to load receipt details.");
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to load receipt details.");
    } finally {
      setLoadingReceiptId(null);
    }
  };

  // ── Download Receipt as A4 PDF (jsPDF) ────────────────────────────────────
  const downloadReceiptPDF = (rec) => {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const margin = 15;
    const cw = pw - margin * 2;
    let y = 18;

    const totalPlotAmt = Number(rec.totalPlotAmount || rec.plotDetails?.totalAmount || 0);
    const bookingAmt = Number(rec.bookingDetails?.bookingAmount || 0);
    const prevPaid = Number(rec.previouslyPaid || 0);
    const currPaid = Number(rec.amount || 0);
    const totalPaid = prevPaid + currPaid;
    const outstanding = Number(rec.balanceRemaining ?? Math.max(0, totalPlotAmt - totalPaid));

    // Company Crest & Header
    doc.setFillColor(112, 26, 40);
    doc.roundedRect(margin, y - 3, 13, 13, 1.5, 1.5, "F");
    doc.setFont("times", "bold");
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    const initials = (companyInfo.companyName || "AT")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("");
    doc.text(initials || "AT", margin + 6.5, y + 5, { align: "center" });

    doc.setFont("times", "bold");
    doc.setFontSize(14);
    doc.setTextColor(112, 26, 40);
    doc.text(companyInfo.companyName || "AucTech RealEstate", pw / 2 + 4, y + 2, {
      align: "center",
    });
    y += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    if (companyInfo.companyAddress) {
      doc.text(companyInfo.companyAddress, pw / 2 + 4, y, { align: "center" });
      y += 4.5;
    }

    doc.setDrawColor(197, 154, 63);
    doc.setLineWidth(0.7);
    doc.line(margin, y + 1, pw - margin, y + 1);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("OFFICIAL PAYMENT RECEIPT", pw / 2, y, { align: "center" });
    y += 8;

    const addPair = (l1, v1, l2, v2) => {
      const half = cw / 2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`${l1}:`, margin, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      doc.text(String(v1 || "—"), margin + 35, y);

      if (l2) {
        doc.setFont("helvetica", "bold");
        doc.setTextColor(71, 85, 105);
        doc.text(`${l2}:`, margin + half, y);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(15, 23, 42);
        doc.text(String(v2 || "—"), margin + half + 35, y);
      }
      y += 5.5;
    };

    const addSection = (title) => {
      doc.setFillColor(112, 26, 40);
      doc.rect(margin, y, cw, 6.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(title, margin + 3, y + 4.5);
      y += 10;
    };

    addSection("RECEIPT INFORMATION");
    addPair("Receipt No", rec.receiptNo, "Receipt Date", fmtDate(rec.paymentDate || rec.createdAt));
    addPair("Payment Mode", rec.paymentMode, "Payment Type", rec.paymentType || "Payment");
    addPair("Transaction ID", rec.transactionRef || "—", "Bank Name", rec.bankName || "—");

    addSection("CUSTOMER & PLOT INFORMATION");
    addPair("Customer Name", rec.customerName, "Customer ID", rec.customerCode || "—");
    addPair(
      "Mobile No",
      rec.customerDetails?.mobileNo || "—",
      "Address",
      rec.customerDetails?.address || "—"
    );
    addPair("Site / Project", rec.siteName, "Plot Number", rec.plotNumber);
    addPair(
      "Sector / Block",
      `${rec.sectorName || "—"} / ${rec.blockName || "—"}`,
      "Plot Size / Area",
      rec.plotDetails?.plotSize || `${rec.plotDetails?.areaSqFt || 0} ${rec.plotDetails?.unit || "Sq/Ft"}`
    );
    addPair("Booking No", rec.bookingNo || "—", "Associate", `${rec.associateName || "—"} (${rec.associateCode || "—"})`);

    addSection("PAYMENT BREAKDOWN");
    addPair("Total Plot Amt", fmtMoneyPdf(totalPlotAmt), "Booking Amount", fmtMoneyPdf(bookingAmt));
    addPair("Previous Paid", fmtMoneyPdf(prevPaid), "Current Paid", fmtMoneyPdf(currPaid));
    addPair("Total Paid", fmtMoneyPdf(totalPaid), "Outstanding Bal.", fmtMoneyPdf(outstanding));
    addPair("Remarks", rec.remarks || "—", "Received By", rec.receivedByName || "Authorized Receiver");

    y += 2;
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, cw, 10, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(`Amount Received (In Words): ${numberToIndianWords(currPaid)}`, margin + 3, y + 6.3);
    y += 24;

    doc.setDrawColor(148, 163, 184);
    doc.line(margin, y, margin + 50, y);
    doc.line(pw - margin - 50, y, pw - margin, y);
    y += 4.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Customer Signature", margin, y);
    doc.text("Authorized Signatory & Stamp", pw - margin - 50, y);

    doc.save(`${rec.receiptNo || "Plot_Receipt"}.pdf`);
  };

  // ── Export Toolbar (Copy, CSV, Excel, Print) ──────────────────────────────
  const handleCopy = () => {
    if (!receipts.length) {
      showToast("error", "No data to copy");
      return;
    }
    const headers = [
      "S NO.",
      "CUSTOMER DETAILS",
      "ASSOCIATE DETAILS",
      "ALLOTMENT DATE",
      "AMOUNT PAID",
      "BOOKING INFO",
      "PAYMENT MODE",
    ];
    const rows = receipts.map((r, i) => [
      (currentPage - 1) * pageSize + i + 1,
      `${r.customerName} (${r.customerCode || "—"})`,
      `${r.associateName || "—"} (${r.associateCode || "—"})`,
      fmtDate(r.paymentDate || r.createdAt),
      r.amount || 0,
      `${r.receiptNo} | BK:${r.bookingNo || "—"} | Plot:${r.plotNumber}`,
      `${r.paymentMode}${r.transactionRef ? " / " + r.transactionRef : ""}`,
    ]);
    const tsv = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(tsv);
    showToast("success", "Receipts copied to clipboard!");
  };

  const handleExportCSV = () => {
    if (!receipts.length) {
      showToast("error", "No data to export");
      return;
    }
    const headers = [
      "S NO.",
      "RECEIPT NO",
      "CUSTOMER NAME",
      "CUSTOMER ID",
      "ASSOCIATE NAME",
      "ASSOCIATE ID",
      "ALLOTMENT DATE",
      "AMOUNT PAID",
      "BOOKING NO",
      "SITE",
      "PLOT NO",
      "PAYMENT MODE",
    ];
    const rows = receipts.map((r, i) => [
      (currentPage - 1) * pageSize + i + 1,
      `"${r.receiptNo || ""}"`,
      `"${(r.customerName || "").replace(/"/g, '""')}"`,
      `"${r.customerCode || ""}"`,
      `"${(r.associateName || "").replace(/"/g, '""')}"`,
      `"${r.associateCode || ""}"`,
      `"${fmtDate(r.paymentDate || r.createdAt)}"`,
      r.amount || 0,
      `"${r.bookingNo || ""}"`,
      `"${r.siteName || ""}"`,
      `"${r.plotNumber || ""}"`,
      `"${r.paymentMode || ""}"`,
    ]);
    const csv =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csv));
    link.setAttribute("download", `allotment_receipts_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("success", "CSV downloaded!");
  };

  const handleExportExcel = () => {
    if (!receipts.length) {
      showToast("error", "No data to export");
      return;
    }
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="utf-8"></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background-color:#c59a3f;color:#ffffff;">
              <th>S NO.</th><th>CUSTOMER DETAILS</th><th>ASSOCIATE DETAILS</th>
              <th>ALLOTMENT DATE</th><th>AMOUNT PAID</th><th>BOOKING INFO</th><th>PAYMENT MODE</th>
            </tr>
          </thead>
          <tbody>
            ${receipts
              .map(
                (r, i) => `
              <tr>
                <td>${(currentPage - 1) * pageSize + i + 1}</td>
                <td>${r.customerName} (${r.customerCode || "—"})</td>
                <td>${r.associateName || "—"} (${r.associateCode || "—"})</td>
                <td>${fmtDate(r.paymentDate || r.createdAt)}</td>
                <td>${r.amount || 0}</td>
                <td>${r.receiptNo} | ${r.bookingNo || "—"} | ${r.siteName} #${r.plotNumber}</td>
                <td>${r.paymentMode}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </body>
      </html>`;
    const blob = new Blob([html], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `allotment_receipts_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("success", "Excel file downloaded!");
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-8 font-sans">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-xl text-white font-medium text-sm ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── Page Header (Matching Reference Image) ───────────────────────────── */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
          Receipt Printing Hub
        </h1>
      </div>

      {/* ── CARD 1: Search Allotments to Print (#701a28 Maroon Banner) ───────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#701a28] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-white font-semibold text-base sm:text-lg">
            <Filter className="w-5 h-5 text-white/90" />
            <span>Search Allotments to Print</span>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white transition px-2.5 py-1 rounded bg-white/10 hover:bg-white/20"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>

        <form onSubmit={handleFilterSubmit} className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {/* Customer ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Customer ID
              </label>
              <input
                type="text"
                placeholder="Enter Customer ID"
                value={filters.customerId}
                onChange={(e) => setFilters((p) => ({ ...p, customerId: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white placeholder-slate-400"
              />
            </div>

            {/* Associate ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Associate ID
              </label>
              <input
                type="text"
                placeholder="Enter Associate ID"
                value={filters.associateId}
                onChange={(e) => setFilters((p) => ({ ...p, associateId: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white placeholder-slate-400"
              />
            </div>

            {/* From Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                From Date
              </label>
              <input
                type="date"
                value={filters.fromDate}
                onChange={(e) => setFilters((p) => ({ ...p, fromDate: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                To Date
              </label>
              <input
                type="date"
                value={filters.toDate}
                onChange={(e) => setFilters((p) => ({ ...p, toDate: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              />
            </div>

            {/* Select Site */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Site
              </label>
              <select
                value={filters.site}
                onChange={handleSiteChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Site</option>
                {siteOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Sector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Sector
              </label>
              <select
                value={filters.sector}
                onChange={handleSectorChange}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Sector</option>
                {sectorOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Block */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Select Block
              </label>
              <select
                value={filters.block}
                onChange={(e) => setFilters((p) => ({ ...p, block: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
              >
                <option value="">Select Block</option>
                {blockOptions.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            {/* Plot Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Plot Number
              </label>
              <input
                type="text"
                placeholder="Plot Number"
                value={filters.plotNumber}
                onChange={(e) => setFilters((p) => ({ ...p, plotNumber: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white placeholder-slate-400"
              />
            </div>

            {/* Booking Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Booking Number
              </label>
              <input
                type="text"
                placeholder="Booking No"
                value={filters.bookingNo}
                onChange={(e) => setFilters((p) => ({ ...p, bookingNo: e.target.value }))}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white placeholder-slate-400"
              />
            </div>

            {/* Filter Records Button */}
            <div className="flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="bg-[#701a28] hover:bg-[#5a1520] text-white font-medium text-xs sm:text-sm px-7 py-2.5 rounded-lg flex items-center gap-2 transition shadow-md active:scale-95 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Filter Records</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* ── CARD 2: Allotment Receipts (#c59a3f Gold Banner) ─────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#c59a3f] px-6 py-3.5 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5 font-bold text-base sm:text-lg">
            <Printer className="w-5 h-5 text-white/95" />
            <span>Allotment Receipts</span>
          </div>
          <button
            type="button"
            onClick={fetchReceipts}
            disabled={loading}
            className="text-xs text-white/90 hover:text-white px-2.5 py-1.5 rounded-lg bg-black/15 hover:bg-black/25 flex items-center gap-1 transition"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {/* Export Toolbar & Search */}
        <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition shadow-sm"
            >
              Print
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">Search:</label>
            <input
              type="text"
              placeholder="Receipt, Customer, Plot, Booking..."
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="text-xs px-3 py-1.5 rounded border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#c59a3f]/40 focus:border-[#c59a3f] w-48 sm:w-64"
            />
          </div>
        </div>

        {/* Horizontally Scrollable Table (Exact 8 Columns) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[1000px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                <th className="px-4 py-3.5 whitespace-nowrap">CUSTOMER DETAILS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">ASSOCIATE DETAILS</th>
                <th className="px-4 py-3.5 whitespace-nowrap">ALLOTMENT DATE</th>
                <th className="px-4 py-3.5 whitespace-nowrap">AMOUNT PAID</th>
                <th className="px-4 py-3.5 whitespace-nowrap">BOOKING INFO</th>
                <th className="px-4 py-3.5 whitespace-nowrap">PAYMENT MODE</th>
                <th className="px-4 py-3.5 text-center whitespace-nowrap">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="px-4 py-10 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#c59a3f]" />
                    <span>Loading payment receipts from MongoDB...</span>
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No data available in table
                  </td>
                </tr>
              ) : (
                receipts.map((r, idx) => {
                  const sNo = (currentPage - 1) * pageSize + idx + 1;
                  const id = r._id || r.id;
                  const busy = loadingReceiptId === id;

                  return (
                    <tr key={id} className="hover:bg-slate-50/80 transition">
                      <td className="px-4 py-3.5 text-slate-500 font-medium">{sNo}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{r.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.customerCode || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {r.associateName || "—"}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {r.associateCode || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {fmtDate(r.paymentDate || r.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 font-bold text-emerald-700 whitespace-nowrap">
                        {fmtMoney(r.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold text-[#701a28]">{r.receiptNo}</div>
                        <div className="text-[11px] text-slate-600">
                          {r.siteName} — Plot #{r.plotNumber}
                        </div>
                        {r.bookingNo && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            BK: {r.bookingNo}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">{r.paymentMode}</div>
                        {r.transactionRef && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            Ref: {r.transactionRef}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openReceiptDetail(r, "view")}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openReceiptDetail(r, "print")}
                            className="px-2.5 py-1 bg-[#c59a3f] hover:bg-[#b08732] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Print</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openReceiptDetail(r, "pdf")}
                            className="px-2.5 py-1 bg-[#701a28] hover:bg-[#5a1520] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
          <div>
            Showing{" "}
            {totalCount === 0
              ? "0 to 0 of 0 entries"
              : `${(currentPage - 1) * pageSize + 1} to ${Math.min(
                  currentPage * pageSize,
                  totalCount
                )} of ${totalCount} entries`}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 transition font-medium"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 transition font-medium"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL: Professional A4 Payment Receipt ───────────────────────────── */}
      {activeReceipt && (
        <div className="receipt-preview-overlay fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm overflow-y-auto print:static print:bg-white print:overflow-visible">
          <style>{`
            @page { size: A4 portrait; margin: 14mm; }
            @media print {
              body * { visibility: hidden !important; }
              .receipt-preview-overlay { position: static !important; overflow: visible !important; background: #fff !important; }
              .no-print { display: none !important; }
              #official-receipt-sheet, #official-receipt-sheet * { visibility: visible !important; }
              #official-receipt-sheet { position: static !important; width: 100% !important; max-width: 100% !important; margin: 0 !important; box-shadow: none !important; border: none !important; }
            }
          `}</style>

          {/* Sticky Toolbar */}
          <div className="no-print sticky top-0 z-10 bg-slate-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700">
            <div className="font-bold text-sm">
              Official Payment Receipt — {activeReceipt.receiptNo}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-1.5 bg-[#c59a3f] hover:bg-[#b08732] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => downloadReceiptPDF(activeReceipt)}
                className="px-3.5 py-1.5 bg-[#701a28] hover:bg-[#5a1520] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <FileDown className="w-4 h-4" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveReceipt(null)}
                className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* A4 Receipt Sheet */}
          <div className="py-6 px-4 flex justify-center print:p-0">
            <div
              id="official-receipt-sheet"
              className="bg-white w-full max-w-[200mm] shadow-2xl border border-slate-300 p-8 sm:p-10 text-slate-900 text-xs space-y-6"
            >
              {/* Company Header */}
              <div className="border-b-2 border-[#701a28] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-lg bg-[#701a28] border-2 border-[#c59a3f] text-white flex items-center justify-center font-serif font-extrabold text-lg">
                    {(companyInfo.companyName || "AT")
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase())
                      .join("") || "AT"}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#701a28]">
                      {companyInfo.companyName}
                    </h2>
                    <p className="text-[11px] text-slate-500">{companyInfo.companyAddress}</p>
                  </div>
                </div>
                <div className="sm:text-right space-y-0.5">
                  <div className="font-bold text-sm text-slate-900">PAYMENT RECEIPT</div>
                  <div className="font-mono font-bold text-[#701a28]">
                    {activeReceipt.receiptNo}
                  </div>
                  <div className="text-slate-600">
                    Date: {fmtDate(activeReceipt.paymentDate || activeReceipt.createdAt)}
                  </div>
                </div>
              </div>

              {/* Customer & Plot Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-slate-300 rounded-lg p-3.5 space-y-1">
                  <div className="font-bold text-[#701a28] uppercase text-[11px] border-b border-slate-200 pb-1 mb-1.5">
                    Customer Information
                  </div>
                  <div>
                    <span className="text-slate-500">Customer Name:</span>{" "}
                    <strong>{activeReceipt.customerName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Customer ID:</span>{" "}
                    <span className="font-mono">{activeReceipt.customerCode || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Mobile No:</span>{" "}
                    <span>{activeReceipt.customerDetails?.mobileNo || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Address:</span>{" "}
                    <span>{activeReceipt.customerDetails?.address || "—"}</span>
                  </div>
                </div>

                <div className="border border-slate-300 rounded-lg p-3.5 space-y-1">
                  <div className="font-bold text-[#701a28] uppercase text-[11px] border-b border-slate-200 pb-1 mb-1.5">
                    Plot &amp; Booking Information
                  </div>
                  <div>
                    <span className="text-slate-500">Project / Site:</span>{" "}
                    <strong>{activeReceipt.siteName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Plot Number:</span>{" "}
                    <strong className="text-[#701a28]">#{activeReceipt.plotNumber}</strong> (
                    {activeReceipt.sectorName || "—"} / {activeReceipt.blockName || "—"})
                  </div>
                  <div>
                    <span className="text-slate-500">Plot Size / Area:</span>{" "}
                    <span>
                      {activeReceipt.plotDetails?.plotSize ||
                        `${activeReceipt.plotDetails?.areaSqFt || 0} ${
                          activeReceipt.plotDetails?.unit || "Sq/Ft"
                        }`}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Booking No:</span>{" "}
                    <span className="font-mono">{activeReceipt.bookingNo || "—"}</span> |{" "}
                    <span className="text-slate-500">Assoc:</span>{" "}
                    <span>
                      {activeReceipt.associateName || "—"} ({activeReceipt.associateCode || "—"})
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Breakdown */}
              <div className="border border-slate-300 rounded-lg overflow-hidden">
                <div className="bg-[#701a28] text-white font-bold px-4 py-2 text-[11px] uppercase">
                  Payment Breakdown &amp; Reference
                </div>
                <table className="w-full text-xs">
                  <tbody className="divide-y divide-slate-200">
                    <tr>
                      <th className="bg-slate-50 px-4 py-2 text-left w-1/4">Payment Mode</th>
                      <td className="px-4 py-2 w-1/4 font-semibold">
                        {activeReceipt.paymentMode}
                      </td>
                      <th className="bg-slate-50 px-4 py-2 text-left w-1/4">Transaction ID / Ref</th>
                      <td className="px-4 py-2 w-1/4 font-mono">
                        {activeReceipt.transactionRef || "—"}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2 text-left">Total Plot Amount</th>
                      <td className="px-4 py-2 font-bold">
                        {fmtMoney(
                          activeReceipt.totalPlotAmount || activeReceipt.plotDetails?.totalAmount
                        )}
                      </td>
                      <th className="bg-slate-50 px-4 py-2 text-left">Booking Amount</th>
                      <td className="px-4 py-2">
                        {fmtMoney(activeReceipt.bookingDetails?.bookingAmount || 0)}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2 text-left">Previous Paid</th>
                      <td className="px-4 py-2">{fmtMoney(activeReceipt.previouslyPaid || 0)}</td>
                      <th className="bg-slate-50 px-4 py-2 text-left">Current Payment</th>
                      <td className="px-4 py-2 font-extrabold text-emerald-700 text-sm">
                        {fmtMoney(activeReceipt.amount)}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2 text-left">Total Paid Amount</th>
                      <td className="px-4 py-2 font-bold">
                        {fmtMoney(
                          Number(activeReceipt.previouslyPaid || 0) +
                            Number(activeReceipt.amount || 0)
                        )}
                      </td>
                      <th className="bg-slate-50 px-4 py-2 text-left">Outstanding Balance</th>
                      <td className="px-4 py-2 font-bold text-red-600">
                        {fmtMoney(activeReceipt.balanceRemaining || 0)}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-slate-50 px-4 py-2 text-left">Payment Remarks</th>
                      <td className="px-4 py-2">{activeReceipt.remarks || "—"}</td>
                      <th className="bg-slate-50 px-4 py-2 text-left">Received By</th>
                      <td className="px-4 py-2 font-semibold">
                        {activeReceipt.receivedByName || "Authorized Receiver"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Amount in Words */}
              <div className="bg-slate-50 border border-slate-300 rounded-lg px-4 py-3 font-semibold text-slate-800">
                Amount Received (In Words):{" "}
                <span className="text-[#701a28] font-bold">
                  {numberToIndianWords(activeReceipt.amount)}
                </span>
              </div>

              {/* Signature & Stamp */}
              <div className="pt-10 grid grid-cols-2 gap-8 text-center">
                <div>
                  <div className="h-12 border-b border-slate-400 mb-1.5 w-48 mx-auto"></div>
                  <div className="font-bold">Customer / Payer Signature</div>
                </div>
                <div>
                  <div className="h-12 border-b border-slate-400 mb-1.5 w-48 mx-auto"></div>
                  <div className="font-bold">Authorized Signatory &amp; Company Stamp</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
