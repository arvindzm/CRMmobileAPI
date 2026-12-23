import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { jsPDF } from "jspdf";
import {
  AlertCircle,
  ArrowDownUp,
  BadgeIndianRupee,
  BookOpen,
  Building2,
  CreditCard,
  Download,
  FileText,
  Info,
  Loader2,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import api from "../../../services/api";
import adiShaktiLogo from "../../adi-shakti-logo.png";

const loadImageDataUrl = (src) =>
  new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 200;
        canvas.height = img.naturalHeight || 200;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL("image/png"),
          width: canvas.width,
          height: canvas.height,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

const TABS = [
  { id: "employee", label: "Employee Ledger" },
  { id: "associate", label: "Associate Ledger" },
  { id: "customer", label: "Customer Ledger" },
];

const PAGE_META = {
  employee: {
    title: "Employee Financial Ledger",
    label: "Employee ID / Code",
    placeholder: "Enter Employee Code (e.g., EMP-590492)",
    button: "View Ledger",
    paramKey: "employeeId",
  },
  associate: {
    title: "Associate Financial Ledger",
    label: "Associate ID / Code",
    placeholder: "Enter Associate Code (e.g., DIR-3568)",
    button: "View Ledger",
    paramKey: "associateId",
  },
  customer: {
    title: "Customer Financial Ledger",
    label: "Customer ID / Code",
    placeholder: "Enter Customer Code (e.g., AJIC75354)",
    button: "View Ledger",
    paramKey: "customerId",
  },
};

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const formatPdfRs = (val) =>
  `Rs. ${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getCompanyInitials = (name) =>
  String(name || "AT")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "AT";

const cleanCompanyAddress = (addr) => {
  const val = String(addr || "").trim();
  if (!val || (val.startsWith("[") && val.endsWith("]"))) return "";
  return val;
};

const statusBadgeClass = (status) => {
  const s = String(status || "").toLowerCase();
  if (["paid", "success", "verified", "credited", "active", "recovered"].includes(s)) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (["approved", "partially recovered"].includes(s)) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (["pending", "draft"].includes(s)) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (["cancelled", "canceled", "rejected", "reversed"].includes(s)) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  if (s === "refunded") {
    return "bg-purple-50 text-purple-700 border-purple-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default function Ledger() {
  const { tab: urlTab } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const resolveTab = () => {
    const seg = urlTab || location.pathname.split("/").pop();
    return TABS.some((t) => t.id === seg) ? seg : "employee";
  };

  const [activeTab, setActiveTab] = useState(resolveTab);
  const [searchValue, setSearchValue] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");

  const [entity, setEntity] = useState(null);
  const [projectDetails, setProjectDetails] = useState(null);
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [plotProgress, setPlotProgress] = useState([]);
  const [availabilityNote, setAvailabilityNote] = useState("");
  const lastRefreshRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const [companyInfo, setCompanyInfo] = useState({
    companyName: "",
    companyAddress: "",
    companyLogo: "",
  });
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [receiptNotice, setReceiptNotice] = useState("");
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [showStatementModal, setShowStatementModal] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadCompanyInfo = async () => {
      try {
        const res = await api.get("/plot-registries/template");
        const tpl = res?.data?.template;
        if (mounted && tpl) {
          const rawName = String(tpl.companyName || "").trim();
          setCompanyInfo({
            companyName: !rawName || /auctech/i.test(rawName) ? "Adi Shakti" : rawName,
            companyAddress: cleanCompanyAddress(tpl.companyAddress),
            companyLogo: tpl.companyLogo || tpl.logoUrl || adiShaktiLogo,
          });
        }
      } catch {
        // Keep clean fallback if template settings are unavailable
      }
    };
    loadCompanyInfo();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setActiveTab(resolveTab());
    setSearchValue("");
    setFromDate("");
    setToDate("");
    setSortOrder("desc");
    setEntity(null);
    setProjectDetails(null);
    setSummary(null);
    setTransactions([]);
    setPlotProgress([]);
    setAvailabilityNote("");
    setError("");
    setHasSearched(false);
    setSelectedTransaction(null);
    setReceiptNotice("");
    setActiveReceipt(null);
    setShowStatementModal(false);
  }, [location.pathname, urlTab]);

  const meta = PAGE_META[activeTab];
  const displayCompanyName = companyInfo.companyName || "Adi Shakti";

  const fetchLedger = useCallback(async (override = {}) => {
    const trimmed = searchValue.trim();
    const silent = Boolean(override.silent);
    if (!trimmed) {
      setError(`Please enter a valid ${meta.label}.`);
      setEntity(null);
      setProjectDetails(null);
      setSummary(null);
      setTransactions([]);
      setPlotProgress([]);
      setAvailabilityNote("");
      setHasSearched(true);
      return;
    }

    const nextFrom = override.fromDate !== undefined ? override.fromDate : fromDate;
    const nextTo = override.toDate !== undefined ? override.toDate : toDate;
    const nextSort = override.sort !== undefined ? override.sort : sortOrder;

    if (nextFrom && nextTo && nextFrom > nextTo) {
      setError("From Date must not be after To Date.");
      return;
    }

    if (!silent) {
      setLoading(true);
      setError("");
      setEntity(null);
      setProjectDetails(null);
      setSummary(null);
      setTransactions([]);
      setPlotProgress([]);
      setAvailabilityNote("");
      setSelectedTransaction(null);
      setReceiptNotice("");
      setActiveReceipt(null);
      setShowStatementModal(false);
    }
    try {
      const params = {
        [meta.paramKey]: trimmed,
        sort: nextSort,
      };
      if (nextFrom) params.fromDate = nextFrom;
      if (nextTo) params.toDate = nextTo;

      const res = await api.get(`/ledger/${activeTab}`, { params });
      const payload = res?.data || {};
      setEntity(payload.entity || null);
      setProjectDetails(payload.projectDetails || null);
      setSummary(payload.summary || null);
      setTransactions(Array.isArray(payload.data) ? payload.data : []);
      setPlotProgress(Array.isArray(payload.plotProgress) ? payload.plotProgress : []);
      setAvailabilityNote(payload.dataAvailabilityNote || "");
      setHasSearched(true);
      lastRefreshRef.current = Date.now();
    } catch (err) {
      if (!silent) {
        setError(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load ledger details."
        );
        setEntity(null);
        setProjectDetails(null);
        setSummary(null);
        setTransactions([]);
        setPlotProgress([]);
        setAvailabilityNote("");
        setHasSearched(true);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [activeTab, fromDate, meta.label, meta.paramKey, searchValue, sortOrder, toDate]);

  useEffect(() => {
    if (!entity || !searchValue.trim()) return undefined;
    if (activeTab !== "customer" && activeTab !== "associate") return undefined;

    const triggerRefresh = () => {
      if (document.visibilityState && document.visibilityState !== "visible") {
        return;
      }
      const now = Date.now();
      if (now - lastRefreshRef.current < 1500) return;
      lastRefreshRef.current = now;
      fetchLedger({ silent: true });
    };

    window.addEventListener("focus", triggerRefresh);
    document.addEventListener("visibilitychange", triggerRefresh);
    window.addEventListener("auctech:payment-updated", triggerRefresh);

    return () => {
      window.removeEventListener("focus", triggerRefresh);
      document.removeEventListener("visibilitychange", triggerRefresh);
      window.removeEventListener("auctech:payment-updated", triggerRefresh);
    };
  }, [activeTab, entity, fetchLedger, searchValue]);

  const handleResetFilters = () => {
    setFromDate("");
    setToDate("");
    setSortOrder("desc");
    if (searchValue.trim() && entity) {
      fetchLedger({ fromDate: "", toDate: "", sort: "desc" });
    }
  };

  const activeLogoSrc = companyInfo.companyLogo || adiShaktiLogo;

  const downloadReceiptPDF = async (row) => {
    if (!row || !entity) return;
    const logoImg = await loadImageDataUrl(activeLogoSrc);
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const margin = 16;
    const cw = pw - margin * 2;
    let y = 18;

    // Blue-and-white invoice-style header
    let textOffsetX = margin;
    let logoH = 16;
    if (logoImg?.dataUrl) {
      const ratio = logoImg.width && logoImg.height ? logoImg.width / logoImg.height : 1;
      const logoW = Math.min(28, logoH * ratio);
      doc.addImage(logoImg.dataUrl, "PNG", margin, y - 2, logoW, logoH);
      textOffsetX = margin + logoW + 4;
    } else {
      doc.setFillColor(43, 91, 132);
      doc.roundedRect(margin, y, 13, 13, 1.5, 1.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text(getCompanyInitials(displayCompanyName), margin + 6.5, y + 8, {
        align: "center",
      });
      textOffsetX = margin + 17;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(43, 91, 132);
    doc.text(displayCompanyName, textOffsetX, y + 6);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(43, 91, 132);
    doc.text("PAYMENT RECEIPT", pw - margin, y + 6, { align: "right" });

    if (companyInfo.companyAddress) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);
      const addrLines = doc.splitTextToSize(companyInfo.companyAddress, cw - 70);
      doc.text(addrLines, textOffsetX, y + 11);
      y += Math.max(logoH + 2, 12 + addrLines.length * 4);
    } else {
      y += logoH + 2;
    }

    doc.setDrawColor(43, 91, 132);
    doc.setLineWidth(0.7);
    doc.line(margin, y, pw - margin, y);
    y += 8;

    // Left: Received From / Person Block | Right: Blue Metadata Grid
    const leftW = cw * 0.46;
    const rightX = margin + leftW + 8;
    const rightW = cw - leftW - 8;

    doc.setFillColor(102, 145, 184);
    doc.rect(margin, y, leftW, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(255, 255, 255);
    doc.text("PARTY INFORMATION", margin + 3, y + 4.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(entity.name || "—"), margin + 2, y + 12.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Category: ${entity.type || "—"} Ledger`, margin + 2, y + 18);
    doc.text(`ID / Code: ${entity.code || entity.id || "—"}`, margin + 2, y + 23);

    // Right Metadata 2x2 Blue Grid
    const colW = rightW / 2;
    doc.setFillColor(102, 145, 184);
    doc.rect(rightX, y, colW - 1, 6.5, "F");
    doc.rect(rightX + colW + 1, y, colW - 1, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("PAYMENT DATE", rightX + colW / 2, y + 4.5, { align: "center" });
    doc.text("CATEGORY", rightX + colW + 1 + colW / 2, y + 4.5, { align: "center" });

    doc.setFillColor(237, 242, 247);
    doc.rect(rightX, y + 6.5, colW - 1, 6.5, "F");
    doc.rect(rightX + colW + 1, y + 6.5, colW - 1, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(formatDate(row.paymentDate), rightX + colW / 2, y + 11, { align: "center" });
    doc.text(String(entity.type || "—"), rightX + colW + 1 + colW / 2, y + 11, { align: "center" });

    const y2 = y + 15;
    doc.setFillColor(102, 145, 184);
    doc.rect(rightX, y2, colW - 1, 6.5, "F");
    doc.rect(rightX + colW + 1, y2, colW - 1, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("RECEIPT / TXN #", rightX + colW / 2, y2 + 4.5, { align: "center" });
    doc.text("STATUS", rightX + colW + 1 + colW / 2, y2 + 4.5, { align: "center" });

    doc.setFillColor(237, 242, 247);
    doc.rect(rightX, y2 + 6.5, colW - 1, 6.5, "F");
    doc.rect(rightX + colW + 1, y2 + 6.5, colW - 1, 6.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(String(row.transactionId || "—"), rightX + colW / 2, y2 + 11, { align: "center" });
    doc.text(String(row.status || "Paid"), rightX + colW + 1 + colW / 2, y2 + 11, { align: "center" });

    y += 36;

    // Invoice-style Blue Table Header
    doc.setFillColor(168, 179, 191);
    doc.rect(margin, y, cw, 7.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("DESCRIPTION / PARTICULARS", margin + 3, y + 5);
    doc.text("PAYMENT MODE", margin + cw * 0.56, y + 5);
    doc.text("AMOUNT", pw - margin - 3, y + 5, { align: "right" });
    y += 7.5;

    // Row 1: Payment Details
    const remarkText = String(row.remarks || `${entity.type} Ledger Payment`);
    const remarkLines = doc.splitTextToSize(remarkText, cw * 0.52);
    const rowH = Math.max(10, remarkLines.length * 4.5 + 5);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.line(margin, y + rowH, pw - margin, y + rowH);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(remarkLines, margin + 3, y + 5.5);
    doc.text(String(row.paymentMode || "—"), margin + cw * 0.56, y + 5.5);
    doc.setFont("helvetica", "bold");
    doc.text(formatPdfRs(row.amount), pw - margin - 3, y + 5.5, { align: "right" });
    y += rowH + 6;

    // Highlighted Total Amount Received Bar
    const totalBoxW = cw * 0.48;
    const totalBoxX = pw - margin - totalBoxW;
    doc.setFillColor(203, 213, 225);
    doc.rect(totalBoxX, y, totalBoxW * 0.55, 9, "F");
    doc.setFillColor(125, 138, 151);
    doc.rect(totalBoxX + totalBoxW * 0.55, y, totalBoxW * 0.45, 9, "F");
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.4);
    doc.line(totalBoxX, y, pw - margin, y);
    doc.line(totalBoxX, y + 9, pw - margin, y + 9);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("AMOUNT RECEIVED", totalBoxX + 4, y + 6);
    doc.setTextColor(255, 255, 255);
    doc.text(formatPdfRs(row.amount), pw - margin - 4, y + 6, { align: "right" });
    y += 18;

    // Bottom-Right Unsigned Admin Signature Area
    const sigY = Math.max(y + 24, 232);
    const sigWidth = 62;
    const sigX = pw - margin - sigWidth;

    // Blank physical signing space above line (no fabricated signature)
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.4);
    doc.line(sigX, sigY, pw - margin, sigY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text("Authorized Signatory", sigX + sigWidth / 2, sigY + 5.5, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Admin Signature", sigX + sigWidth / 2, sigY + 10.5, {
      align: "center",
    });

    const safeId = String(row.transactionId || "receipt").replace(/[^a-zA-Z0-9_-]/g, "_");
    doc.save(`Payment_Receipt_${safeId}.pdf`);
  };

  const downloadStatementPDF = async () => {
    if (!entity) return;
    const logoImg = await loadImageDataUrl(activeLogoSrc);
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const margin = 14;
    const cw = pw - margin * 2;
    const pageBottom = ph - 16;

    // 1. Top Header (Left: AucTech Name & Info, Right: Full Logo without circle crop)
    let y = 18;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.setTextColor(153, 27, 27);
    doc.text(displayCompanyName, margin, y);

    const logoCx = pw - margin - 11;
    const logoCy = y + 4;
    let logoBottom = logoCy + 16;
    if (logoImg?.dataUrl) {
      const ratio = logoImg.width && logoImg.height ? logoImg.width / logoImg.height : 1;
      const logoH = 22;
      const logoW = Math.min(36, logoH * ratio);
      doc.addImage(logoImg.dataUrl, "PNG", pw - margin - logoW, y - 6, logoW, logoH);
      logoBottom = y - 6 + logoH + 4;
    } else {
      doc.setFillColor(153, 27, 27);
      doc.circle(logoCx, logoCy, 11, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text(getCompanyInitials(displayCompanyName), logoCx, logoCy + 4, {
        align: "center",
      });
    }

    let leftY = y + 6;
    if (companyInfo.companyAddress) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(55, 65, 81);
      const addrLines = doc.splitTextToSize(companyInfo.companyAddress, cw - 36);
      doc.text(addrLines, margin, leftY);
      leftY += addrLines.length * 4;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    doc.text(`${entity.type} Financial Ledger Statement`, margin, leftY);

    y = Math.max(leftY + 8, logoCy + 16);

    // 2. Three-Column Info Section (Reference Image Layout)
    const col1X = margin;
    const col2X = margin + cw * 0.36;
    const col3X = pw - margin;
    const colW = cw * 0.31;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(153, 27, 27);
    doc.text("STATEMENT TO", col1X, y);
    doc.text(projectDetails ? "PROJECT DETAILS" : "LEDGER DETAILS", col2X, y);

    doc.setDrawColor(156, 163, 175);
    doc.setLineWidth(0.3);
    doc.line(col1X, y + 2, col1X + colW, y + 2);
    doc.line(col2X, y + 2, col2X + colW, y + 2);

    const infoStartY = y + 7;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(17, 24, 39);
    doc.text(String(entity.name || "—"), col1X, infoStartY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(55, 65, 81);
    doc.text(`ID: ${entity.code || entity.id || "—"}`, col1X, infoStartY + 5);
    doc.text(`Category: ${entity.type || "—"} Ledger`, col1X, infoStartY + 10);
    if (entity.mobile || entity.email) {
      doc.text(
        String(entity.mobile || entity.email),
        col1X,
        infoStartY + 15
      );
    }

    if (projectDetails) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(17, 24, 39);
      doc.text(
        String(projectDetails.projectName || projectDetails.siteName || "—"),
        col2X,
        infoStartY
      );
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(55, 65, 81);
      doc.text(`Plot: ${projectDetails.plotNumber || "—"}`, col2X, infoStartY + 5);
      const bkText = doc.splitTextToSize(
        `Booking: ${projectDetails.bookingNo || "—"}`,
        colW
      );
      doc.text(bkText, col2X, infoStartY + 10);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(55, 65, 81);
      doc.text(
        `Designation: ${entity.designation || "—"}`,
        col2X,
        infoStartY
      );
      doc.text(`Status: ${entity.status || "Active"}`, col2X, infoStartY + 5);
    }

    // Column 3: Right-aligned Statement Meta
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(17, 24, 39);
    doc.text(
      `Statement Date: ${formatDate(new Date().toISOString())}`,
      col3X,
      infoStartY,
      { align: "right" }
    );
    doc.setFont("helvetica", "normal");
    doc.text(
      `Period: ${fromDate || "Start"} to ${toDate || "Latest"}`,
      col3X,
      infoStartY + 5,
      { align: "right" }
    );
    doc.text(
      `Sort: ${sortOrder === "desc" ? "Newest First" : "Oldest First"}`,
      col3X,
      infoStartY + 10,
      { align: "right" }
    );

    y = infoStartY + 24;

    // 3. Crimson Table Header Helper (repeated on subsequent pages)
    const cols = [
      { label: "DATE", x: margin + 2, w: 23, align: "left" },
      { label: "RECEIPT / TXN ID", x: margin + 26, w: 32, align: "left" },
      { label: "DESCRIPTION / REMARKS", x: margin + 59, w: 58, align: "left" },
      { label: "MODE", x: margin + 118, w: 20, align: "left" },
      { label: "STATUS", x: margin + 139, w: 20, align: "left" },
      { label: "AMOUNT", x: pw - margin - 2, w: 24, align: "right" },
    ];

    const drawTableHeader = (topY) => {
      doc.setFillColor(153, 27, 27);
      doc.rect(margin, topY, cw, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);
      for (const c of cols) {
        doc.text(c.label, c.x, topY + 5.2, { align: c.align });
      }
      return topY + 8;
    };

    y = drawTableHeader(y);

    // 4. Transaction Rows (No row splitting, alternating white / #F3F4F6)
    if (transactions.length === 0) {
      doc.setDrawColor(209, 213, 219);
      doc.rect(margin, y, cw, 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(107, 114, 128);
      doc.text("No transactions found for the selected criteria.", pw / 2, y + 6.5, {
        align: "center",
      });
      y += 10;
    } else {
      transactions.forEach((row, idx) => {
        const remarkLines = doc.splitTextToSize(
          String(row.remarks || "—"),
          cols[2].w - 2
        );
        const txnLines = doc.splitTextToSize(
          String(row.transactionId || "—"),
          cols[1].w - 2
        );
        const lineCount = Math.max(remarkLines.length, txnLines.length, 1);
        const rowH = Math.max(7.5, lineCount * 4 + 3.5);

        if (y + rowH > pageBottom) {
          doc.addPage();
          y = 16;
          y = drawTableHeader(y);
        }

        if (idx % 2 === 1) {
          doc.setFillColor(243, 244, 246);
          doc.rect(margin, y, cw, rowH, "F");
        }
        doc.setDrawColor(209, 213, 219);
        doc.setLineWidth(0.2);
        doc.rect(margin, y, cw, rowH);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(17, 24, 39);
        doc.text(formatDate(row.paymentDate), cols[0].x, y + 4.8);
        doc.text(txnLines, cols[1].x, y + 4.8);
        doc.text(remarkLines, cols[2].x, y + 4.8);
        doc.text(String(row.paymentMode || "—").slice(0, 14), cols[3].x, y + 4.8);
        doc.text(String(row.status || "Paid"), cols[4].x, y + 4.8);
        doc.setFont("helvetica", "bold");
        doc.text(formatPdfRs(row.amount), cols[5].x, y + 4.8, { align: "right" });

        y += rowH;
      });
    }

    // 5. Summary & Unsigned Signature Block (keep together, never clip)
    if (y + 68 > pageBottom) {
      doc.addPage();
      y = 18;
    } else {
      y += 8;
    }

    const leftNoteW = cw * 0.52;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(17, 24, 39);
    doc.text("Thank you for your business!", margin, y + 4);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(153, 27, 27);
    doc.text("Notes & Instructions", margin, y + 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(75, 85, 99);
    const noteText =
      availabilityNote ||
      "This statement reflects verified ledger records from the Adi Shakti system.";
    doc.text(doc.splitTextToSize(noteText, leftNoteW), margin, y + 18);

    // Right-side Financial Summary (Reference Image style)
    const sumX = margin + cw * 0.58;
    const sumW = cw * 0.42;
    const sumRows = [
      ["TOTAL PAYMENT", formatPdfRs(summary?.totalPayment)],
      ["TOTAL RECEIVED", formatPdfRs(summary?.totalReceived)],
      ["TOTAL PAID (FILTERED)", formatPdfRs(summary?.totalPaidAmount)],
      ["TOTAL TRANSACTIONS", String(summary?.totalTransactions || 0)],
    ];

    let sy = y;
    doc.setFontSize(8);
    for (const [label, val] of sumRows) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(55, 65, 81);
      doc.text(label, sumX, sy + 4);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(17, 24, 39);
      doc.text(val, pw - margin - 2, sy + 4, { align: "right" });
      doc.setDrawColor(229, 231, 235);
      doc.line(sumX, sy + 5.5, pw - margin, sy + 5.5);
      sy += 6.5;
    }

    // Highlighted Remaining Balance Box (Salmon Pink + Crimson Label + Black Top/Bottom Borders)
    sy += 1.5;
    const balLabelW = sumW * 0.45;
    const balBoxX = sumX + balLabelW;
    const balBoxW = sumW - balLabelW;
    doc.setFillColor(252, 165, 165);
    doc.rect(balBoxX, sy, balBoxW, 9, "F");
    doc.setDrawColor(17, 24, 39);
    doc.setLineWidth(0.5);
    doc.line(balBoxX, sy, pw - margin, sy);
    doc.line(balBoxX, sy + 9, pw - margin, sy + 9);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(153, 27, 27);
    doc.text("Remaining Balance", sumX, sy + 6);
    doc.setTextColor(17, 24, 39);
    doc.text(formatPdfRs(summary?.remainingBalance), pw - margin - 2, sy + 6, {
      align: "right",
    });

    // Unsigned Admin Signature Area (Bottom-Right)
    const sigY = sy + 28;
    const sigW = 54;
    const sigX = pw - margin - sigW;
    doc.setDrawColor(75, 85, 99);
    doc.setLineWidth(0.4);
    doc.line(sigX, sigY, pw - margin, sigY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(17, 24, 39);
    doc.text("Authorized Signatory", sigX + sigW / 2, sigY + 4.5, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(107, 114, 128);
    doc.text("Admin Signature", sigX + sigW / 2, sigY + 8.5, {
      align: "center",
    });

    // Page Numbers on All Pages
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p += 1) {
      doc.setPage(p);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(107, 114, 128);
      doc.text(`Page ${p} of ${totalPages}`, pw - margin, ph - 8, {
        align: "right",
      });
    }

    const safeCode = String(entity.code || entity.id || "ledger").replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );
    doc.save(`Ledger_Statement_${safeCode}.pdf`);
  };

  return (
    <>
      <div
        className={`p-4 sm:p-6 space-y-6 max-w-[1440px] mx-auto ${
          activeReceipt || showStatementModal ? "print:hidden" : ""
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#5A0000] text-white flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                {meta.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Employee, Associate & Customer financial ledger from verified records
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 print:hidden">
            {entity && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedTransaction) {
                      setReceiptNotice("Please select a transaction first.");
                      return;
                    }
                    setReceiptNotice("");
                    setActiveReceipt(selectedTransaction);
                  }}
                  title={
                    selectedTransaction
                      ? "Print or download receipt for selected transaction"
                      : "Please select a transaction first."
                  }
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    selectedTransaction
                      ? "bg-[#5A0000] text-white hover:bg-[#470000]"
                      : "border border-slate-300 bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  <Receipt className="w-4 h-4" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptNotice("");
                    setShowStatementModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print Statement
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => fetchLedger()}
              disabled={loading || !searchValue.trim()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Ledger Type Tabs */}
        <div className="bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm flex flex-wrap gap-1.5 print:hidden">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigate(`/admin/ledger/${tab.id}`)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-[#5A0000] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Filter Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                {meta.label}
              </label>
              <input
                type="text"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") fetchLedger();
                }}
                placeholder={meta.placeholder}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Sort Order
              </label>
              <select
                value={sortOrder}
                onChange={(e) => {
                  const next = e.target.value;
                  setSortOrder(next);
                  if (searchValue.trim() && entity) {
                    fetchLedger({ sort: next });
                  }
                }}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
              >
                <option value="desc">Newest First</option>
                <option value="asc">Oldest First</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-2 flex gap-2">
              <button
                type="button"
                onClick={() => fetchLedger()}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#5A0000] text-white text-sm font-semibold hover:bg-[#470000] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                {meta.button}
              </button>
              {(fromDate || toDate || sortOrder !== "desc") && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  disabled={loading}
                  className="px-3 py-2.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 shadow-sm">
            <Loader2 className="w-7 h-7 text-[#5A0000] animate-spin" />
            <p className="text-sm text-slate-500">
              Loading {meta.title.toLowerCase()}...
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-5 flex items-start gap-3 text-rose-800">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">Unable to load ledger</h3>
              <p className="text-sm mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Initial Empty State */}
        {!loading && !error && !hasSearched && (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center">
            <Search className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <h3 className="text-sm font-bold text-slate-800">
              Search {TABS.find((t) => t.id === activeTab)?.label}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Enter a valid {meta.label} above and click {meta.button} to inspect
              verified payment history.
            </p>
          </div>
        )}

        {/* Loaded Ledger Content */}
        {!loading && !error && entity && (
          <div className="space-y-6">
            {/* Person & Project Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {entity.name || "—"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {entity.type} Ledger · ID:{" "}
                      <span className="font-semibold text-slate-700">
                        {entity.code || entity.id}
                      </span>
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusBadgeClass(
                    entity.status
                  )}`}
                >
                  {entity.status || "Active"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">
                    Person Name
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {entity.name || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">
                    Selected Type
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {entity.type || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">
                    {meta.label}
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {entity.code || entity.id || "—"}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[11px] uppercase tracking-wide text-slate-500">
                    {entity.designation ? "Designation" : "Contact"}
                  </div>
                  <div className="font-semibold text-slate-800 mt-1">
                    {entity.designation || entity.mobile || entity.email || "—"}
                  </div>
                </div>

                {projectDetails && (
                  <>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5" /> Project / Site
                      </div>
                      <div className="font-semibold text-slate-800 mt-1">
                        {projectDetails.projectName || projectDetails.siteName || "—"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">
                        Plot Number
                      </div>
                      <div className="font-semibold text-slate-800 mt-1">
                        {projectDetails.plotNumber || "—"}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
                      <div className="text-[11px] uppercase tracking-wide text-slate-500">
                        Booking Reference
                      </div>
                      <div className="font-semibold text-slate-800 mt-1">
                        {projectDetails.bookingNo || "—"}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Summary Cards */}
            {summary && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  {
                    label: "Total Payment",
                    value: formatINR(summary.totalPayment),
                    icon: BadgeIndianRupee,
                    tone: "text-indigo-700 bg-indigo-50",
                  },
                  {
                    label: "Total Received",
                    value: formatINR(summary.totalReceived),
                    icon: Wallet,
                    tone: "text-emerald-700 bg-emerald-50",
                  },
                  {
                    label: "Remaining Balance",
                    value: formatINR(summary.remainingBalance),
                    icon: CreditCard,
                    tone: "text-amber-700 bg-amber-50",
                  },
                  {
                    label: "Total Transactions",
                    value: String(summary.totalTransactions || 0),
                    icon: ArrowDownUp,
                    tone: "text-sky-700 bg-sky-50",
                  },
                  {
                    label: "Total Paid Amount",
                    value: formatINR(summary.totalPaidAmount),
                    icon: FileText,
                    tone: "text-[#5A0000] bg-[#5A0000]/10",
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-500">
                          {card.label}
                        </div>
                        <div className="text-lg font-bold text-slate-900 mt-1">
                          {card.value}
                        </div>
                      </div>
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${card.tone}`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(activeTab === "customer" || activeTab === "associate") &&
              plotProgress.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Plot-wise Payment Progress
                      </h3>
                      <p className="text-xs text-slate-500">
                        Lifetime verified plot payment progress per unique booking reference
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">
                      {plotProgress.length} Booking{plotProgress.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {plotProgress.map((item) => {
                      const pct = Math.max(0, Math.min(100, Number(item.paidPercentage || 0)));
                      const barColor = item.isCancelled
                        ? "bg-rose-400"
                        : item.isFullyPaid
                        ? "bg-emerald-600"
                        : "bg-blue-600";

                      return (
                        <div
                          key={item.bookingNo || item.bookingId}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-slate-900">
                                  Plot {item.plotNumber || "—"}
                                </span>
                                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                  {item.bookingNo}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-1 truncate">
                                {[item.siteName, item.sectorName, item.blockName]
                                  .filter(Boolean)
                                  .join(" · ") || "Project Details N/A"}
                              </p>
                              {item.customerName && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  Customer:{" "}
                                  <span className="font-semibold text-slate-700">
                                    {item.customerName}
                                  </span>
                                  {item.customerCode ? ` (${item.customerCode})` : ""}
                                </p>
                              )}
                            </div>

                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadgeClass(
                                item.bookingStatus
                              )}`}
                            >
                              {item.bookingStatus}
                            </span>
                          </div>

                          {!item.progressAvailable ? (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                              Progress Unavailable (missing booking cost or reference)
                            </div>
                          ) : item.isCancelled ? (
                            <div className="space-y-1.5">
                              <div className="w-full h-4 rounded-full bg-rose-100 overflow-hidden border border-rose-200 flex items-center px-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                  Cancelled Booking
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                                <span>
                                  Total Cost:{" "}
                                  <strong className="text-slate-800">
                                    {formatINR(item.totalPlotCost)}
                                  </strong>
                                </span>
                                <span>
                                  Net Retained:{" "}
                                  <strong className="text-slate-800">
                                    {formatINR(item.amountReceived)}
                                  </strong>
                                </span>
                                {item.refundAmount > 0 && (
                                  <span>
                                    Refunded:{" "}
                                    <strong className="text-purple-700">
                                      {formatINR(item.refundAmount)}
                                    </strong>
                                  </span>
                                )}
                                <span>
                                  Remaining:{" "}
                                  <strong className="text-slate-800">₹0</strong>
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-slate-600">
                                  Total Plot Cost:{" "}
                                  <strong className="text-slate-900">
                                    {formatINR(item.totalPlotCost)}
                                  </strong>
                                </span>
                                <span
                                  className={
                                    item.isFullyPaid
                                      ? "text-emerald-700 font-bold"
                                      : "text-blue-700 font-bold"
                                  }
                                >
                                  {pct.toFixed(pct % 1 === 0 ? 0 : 2)}% Paid
                                </span>
                              </div>

                              {/* Cylindrical Horizontal Progress Bar */}
                              <div
                                className="w-full h-4 rounded-full bg-slate-200 overflow-hidden shadow-inner"
                                role="progressbar"
                                aria-valuenow={pct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                              >
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="text-slate-600">
                                  Received:{" "}
                                  <strong className="text-emerald-700">
                                    {formatINR(item.amountReceived)}
                                  </strong>
                                </span>
                                <span className="text-slate-600">
                                  Remaining:{" "}
                                  <strong className="text-amber-700">
                                    {formatINR(item.remainingAmount)}
                                  </strong>
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

            {availabilityNote && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <Info className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
                <span>{availabilityNote}</span>
              </div>
            )}

            {receiptNotice && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 print:hidden">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span className="font-medium">{receiptNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptNotice("")}
                  className="text-rose-500 hover:text-rose-700 cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Payment History Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">Payment History</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Showing {transactions.length} transaction
                    {transactions.length === 1 ? "" : "s"} (
                    {sortOrder === "desc" ? "Newest First" : "Oldest First"})
                  </p>
                </div>
                {transactions.length > 0 && (
                  <div className="text-xs font-semibold text-slate-600">
                    Total Paid (Filtered):{" "}
                    <span className="text-emerald-700 font-bold">
                      {formatINR(summary?.totalPaidAmount)}
                    </span>
                  </div>
                )}
              </div>

              {transactions.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  {availabilityNote ||
                    "No payment transactions match the selected ID or date range."}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm min-w-[960px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                        <th className="p-4 text-center w-14 print:hidden">Select</th>
                        <th className="p-4 text-center w-16">Sr No</th>
                        <th className="p-4">Payment Date</th>
                        <th className="p-4">Transaction / Receipt ID</th>
                        <th className="p-4 text-right">Payment Amount</th>
                        <th className="p-4">Payment Mode</th>
                        <th className="p-4">Payment Status</th>
                        <th className="p-4">Remarks / Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((row, idx) => {
                        const rowKey = row.id || `${row.transactionId}-${idx}`;
                        const selectedKey =
                          selectedTransaction &&
                          (selectedTransaction.id || selectedTransaction.transactionId);
                        const isSelected = Boolean(
                          selectedTransaction &&
                            (selectedTransaction === row ||
                              (row.id && selectedKey === row.id))
                        );
                        return (
                          <tr
                            key={rowKey}
                            onClick={() => {
                              setSelectedTransaction(row);
                              setReceiptNotice("");
                            }}
                            className={`cursor-pointer transition-colors ${
                              isSelected
                                ? "bg-[#5A0000]/[0.05]"
                                : "hover:bg-slate-50/70"
                            }`}
                          >
                            <td
                              className="p-4 text-center print:hidden"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="radio"
                                name="selectedLedgerTransaction"
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedTransaction(row);
                                  setReceiptNotice("");
                                }}
                                aria-label={`Select transaction ${row.transactionId || idx + 1}`}
                                className="w-4 h-4 accent-[#5A0000] cursor-pointer"
                              />
                            </td>
                            <td className="p-4 text-center text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="p-4 whitespace-nowrap font-medium text-slate-700">
                              {formatDate(row.paymentDate)}
                            </td>
                            <td className="p-4 font-mono text-xs font-semibold text-slate-800">
                              {row.transactionId || "—"}
                            </td>
                            <td className="p-4 text-right font-bold text-slate-900 whitespace-nowrap">
                              {formatINR(row.amount)}
                            </td>
                            <td className="p-4 whitespace-nowrap text-slate-700">
                              {row.paymentMode || "—"}
                            </td>
                            <td className="p-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadgeClass(
                                  row.status
                                )}`}
                              >
                                {row.status || "Paid"}
                              </span>
                            </td>
                            <td className="p-4 text-slate-600">
                              {row.remarks || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Individual Branded Payment Receipt Modal (A4 Print & PDF Ready) */}
      {activeReceipt && entity && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[780px] overflow-hidden print:shadow-none print:border-0 print:rounded-none print:max-w-none print:w-full">
            {/* Modal Action Bar (Hidden in Print) */}
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <Receipt className="w-4 h-4 text-[#5A0000]" />
                Payment Receipt Preview
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadReceiptPDF(activeReceipt)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#5A0000] text-white text-xs font-semibold hover:bg-[#470000] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReceipt(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                  aria-label="Close receipt"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable A4 Receipt Body (Blue-and-White Invoice Style + AucTech Branding) */}
            <div className="p-6 sm:p-10 bg-white text-slate-900 print:p-6">
              <div className="border border-slate-300 p-6 sm:p-8 bg-white">
                {/* Company Branding Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-2 border-[#2B5B84]">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {activeLogoSrc && !logoLoadFailed ? (
                      <img
                        src={activeLogoSrc}
                        alt={displayCompanyName}
                        onError={() => setLogoLoadFailed(true)}
                        className="h-16 w-auto max-w-[140px] object-contain bg-white shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded bg-[#2B5B84] text-white flex items-center justify-center font-bold text-base tracking-wide shrink-0">
                        {getCompanyInitials(displayCompanyName)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-xl sm:text-2xl font-bold text-[#2B5B84] leading-tight">
                        {displayCompanyName}
                      </h2>
                      {companyInfo.companyAddress && (
                        <p className="text-xs text-slate-600 mt-1 break-words">
                          {companyInfo.companyAddress}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <h3 className="text-lg sm:text-xl font-extrabold tracking-wide uppercase text-[#2B5B84]">
                      PAYMENT RECEIPT
                    </h3>
                  </div>
                </div>

                {/* Party Information & Blue Metadata Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-6">
                  <div>
                    <div className="bg-[#6691B8] text-white text-[11px] font-bold uppercase tracking-wider px-3 py-1.5">
                      Party Information
                    </div>
                    <div className="pt-3 px-1 space-y-1">
                      <div className="text-base font-bold text-slate-900">
                        {entity.name || "—"}
                      </div>
                      <div className="text-xs text-slate-600">
                        Ledger Category:{" "}
                        <span className="font-semibold text-slate-800">
                          {entity.type} Ledger
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        Person ID / Code:{" "}
                        <span className="font-mono font-semibold text-slate-800">
                          {entity.code || entity.id || "—"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-center self-start">
                    <div className="border border-slate-200">
                      <div className="bg-[#6691B8] text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-2">
                        Payment Date
                      </div>
                      <div className="bg-[#EDF2F7] text-xs font-bold text-slate-900 py-2 px-2">
                        {formatDate(activeReceipt.paymentDate)}
                      </div>
                    </div>
                    <div className="border border-slate-200">
                      <div className="bg-[#6691B8] text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-2">
                        Category
                      </div>
                      <div className="bg-[#EDF2F7] text-xs font-bold text-slate-900 py-2 px-2">
                        {entity.type || "—"}
                      </div>
                    </div>
                    <div className="border border-slate-200">
                      <div className="bg-[#6691B8] text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-2">
                        Receipt / Txn #
                      </div>
                      <div className="bg-[#EDF2F7] text-xs font-mono font-bold text-slate-900 py-2 px-2 break-all">
                        {activeReceipt.transactionId || "—"}
                      </div>
                    </div>
                    <div className="border border-slate-200">
                      <div className="bg-[#6691B8] text-white text-[10px] font-bold uppercase tracking-wider py-1.5 px-2">
                        Status
                      </div>
                      <div className="bg-[#EDF2F7] text-xs font-bold text-slate-900 py-2 px-2">
                        {activeReceipt.status || "Paid"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Invoice-Style Transaction Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-300/80 text-slate-900 text-xs uppercase tracking-wider">
                        <th className="py-2.5 px-3 font-bold">
                          Description / Remarks
                        </th>
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                          Payment Mode
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-300">
                        <td className="py-3.5 px-3 text-slate-800 break-words whitespace-pre-wrap">
                          {activeReceipt.remarks || `${entity.type} Ledger Payment`}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap align-top">
                          {activeReceipt.paymentMode || "—"}
                        </td>
                        <td className="py-3.5 px-3 text-right font-bold text-slate-900 whitespace-nowrap align-top">
                          {formatINR(activeReceipt.amount)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Highlighted Amount Received Total Bar */}
                <div className="mt-5 flex justify-end">
                  <div className="w-full sm:w-80 grid grid-cols-2 border-t-2 border-b-2 border-slate-600 text-sm font-bold">
                    <div className="bg-slate-200 text-slate-900 py-2.5 px-4 uppercase tracking-wide">
                      Amount Received
                    </div>
                    <div className="bg-slate-500 text-white py-2.5 px-4 text-right">
                      {formatINR(activeReceipt.amount)}
                    </div>
                  </div>
                </div>

                {/* Unsigned Admin Signature Area (Bottom-Right) */}
                <div className="mt-14 flex justify-end break-inside-avoid">
                  <div className="w-56 text-center">
                    <div className="h-16" aria-hidden="true" />
                    <div className="border-t border-slate-600 pt-2">
                      <div className="text-sm font-bold text-slate-900">
                        Authorized Signatory
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Admin Signature
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Complete Ledger Statement Modal (Reference Image Design + AucTech Branding) */}
      {showStatementModal && entity && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-start justify-center p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-[900px] my-4 overflow-hidden print:my-0 print:shadow-none print:border-0 print:rounded-none print:max-w-none print:w-full">
            {/* Modal Toolbar (Hidden in Print) */}
            <div className="flex items-center justify-between px-6 py-3.5 bg-slate-50 border-b border-slate-200 print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FileText className="w-4 h-4 text-[#991B1B]" />
                Ledger Statement Preview
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={downloadStatementPDF}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-xs font-semibold hover:bg-[#7F1D1D] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Statement
                </button>
                <button
                  type="button"
                  onClick={() => setShowStatementModal(false)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                  aria-label="Close statement"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable A4 Statement Body */}
            <div className="p-6 sm:p-10 bg-white text-slate-900 print:p-6">
              {/* Top Header: Left AucTech Info | Right Circular Logo */}
              <div className="flex items-start justify-between gap-6 pb-6">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-2xl font-bold text-[#991B1B] leading-tight">
                    {displayCompanyName}
                  </h2>
                  {companyInfo.companyAddress && (
                    <p className="text-xs italic text-slate-600 break-words">
                      {companyInfo.companyAddress}
                    </p>
                  )}
                  <p className="text-xs text-slate-600">
                    {entity.type} Financial Ledger Statement
                  </p>
                </div>

                {activeLogoSrc && !logoLoadFailed ? (
                  <img
                    src={activeLogoSrc}
                    alt={displayCompanyName}
                    onError={() => setLogoLoadFailed(true)}
                    className="h-20 w-auto max-w-[180px] object-contain bg-white shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-[#991B1B] text-white flex items-center justify-center font-bold text-xl tracking-wide shrink-0">
                    {getCompanyInitials(displayCompanyName)}
                  </div>
                )}
              </div>

              {/* Three-Column Info Section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 my-4 text-xs">
                <div>
                  <div className="font-bold uppercase text-[#991B1B] pb-1 border-b border-slate-400">
                    Statement To
                  </div>
                  <div className="pt-2 space-y-1 text-slate-700">
                    <div className="font-bold text-sm text-slate-900">
                      {entity.name || "—"}
                    </div>
                    <div>ID: {entity.code || entity.id || "—"}</div>
                    <div>Category: {entity.type} Ledger</div>
                    {(entity.mobile || entity.email) && (
                      <div>{entity.mobile || entity.email}</div>
                    )}
                  </div>
                </div>

                <div>
                  <div className="font-bold uppercase text-[#991B1B] pb-1 border-b border-slate-400">
                    {projectDetails ? "Project Details" : "Ledger Details"}
                  </div>
                  <div className="pt-2 space-y-1 text-slate-700">
                    {projectDetails ? (
                      <>
                        <div className="font-bold text-sm text-slate-900">
                          {projectDetails.projectName ||
                            projectDetails.siteName ||
                            "—"}
                        </div>
                        <div>Plot: {projectDetails.plotNumber || "—"}</div>
                        <div className="break-words">
                          Booking: {projectDetails.bookingNo || "—"}
                        </div>
                      </>
                    ) : (
                      <>
                        <div>Designation: {entity.designation || "—"}</div>
                        <div>Status: {entity.status || "Active"}</div>
                      </>
                    )}
                  </div>
                </div>

                <div className="sm:text-right pt-1 space-y-1 text-slate-700">
                  <div>
                    <span className="font-bold text-slate-900">
                      Statement Date:
                    </span>{" "}
                    {formatDate(new Date().toISOString())}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">Period:</span>{" "}
                    {fromDate || "Start"} to {toDate || "Latest"}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">Sort:</span>{" "}
                    {sortOrder === "desc" ? "Newest First" : "Oldest First"}
                  </div>
                </div>
              </div>

              {/* Crimson Table */}
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse border border-slate-300">
                  <thead className="print:table-header-group">
                    <tr className="bg-[#991B1B] text-white uppercase tracking-wider">
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B] whitespace-nowrap">
                        Payment Date
                      </th>
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B] whitespace-nowrap">
                        Receipt / Txn ID
                      </th>
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B]">
                        Description / Remarks
                      </th>
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B] whitespace-nowrap">
                        Mode
                      </th>
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B] whitespace-nowrap">
                        Status
                      </th>
                      <th className="py-2.5 px-3 font-bold border border-[#991B1B] text-right whitespace-nowrap">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-6 px-4 text-center text-slate-500 border border-slate-300"
                        >
                          No transactions found for the selected criteria.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((row, idx) => (
                        <tr
                          key={row.id || `${row.transactionId}-${idx}`}
                          className={`break-inside-avoid ${
                            idx % 2 === 1 ? "bg-slate-100" : "bg-white"
                          }`}
                        >
                          <td className="py-2 px-3 border border-slate-300 whitespace-nowrap">
                            {formatDate(row.paymentDate)}
                          </td>
                          <td className="py-2 px-3 border border-slate-300 font-mono font-semibold">
                            {row.transactionId || "—"}
                          </td>
                          <td className="py-2 px-3 border border-slate-300 break-words">
                            {row.remarks || "—"}
                          </td>
                          <td className="py-2 px-3 border border-slate-300 whitespace-nowrap">
                            {row.paymentMode || "—"}
                          </td>
                          <td className="py-2 px-3 border border-slate-300 whitespace-nowrap">
                            {row.status || "Paid"}
                          </td>
                          <td className="py-2 px-3 border border-slate-300 text-right font-bold whitespace-nowrap">
                            {formatINR(row.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Bottom Notes + Financial Summary + Salmon Remaining Balance + Signature */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-8 items-start break-inside-avoid">
                <div className="space-y-4">
                  <p className="text-sm text-slate-900">
                    Thank you for your business!
                  </p>
                  <div>
                    <div className="text-xs font-bold text-[#991B1B]">
                      Notes & Instructions
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {availabilityNote ||
                        "This statement reflects verified ledger records from the Adi Shakti system."}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="font-semibold text-slate-600 uppercase">
                      Total Payment
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatINR(summary?.totalPayment)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="font-semibold text-slate-600 uppercase">
                      Total Received
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatINR(summary?.totalReceived)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="font-semibold text-slate-600 uppercase">
                      Total Paid (Filtered)
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatINR(summary?.totalPaidAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="font-semibold text-slate-600 uppercase">
                      Total Transactions
                    </span>
                    <span className="font-semibold text-slate-900">
                      {String(summary?.totalTransactions || 0)}
                    </span>
                  </div>

                  {/* Highlighted Salmon-Pink Remaining Balance Box */}
                  <div className="grid grid-cols-2 items-center pt-1">
                    <span className="text-sm font-bold text-[#991B1B]">
                      Remaining Balance
                    </span>
                    <div className="bg-[#FCA5A5] border-t-2 border-b-2 border-slate-900 py-2 px-3 flex items-center justify-between font-bold text-slate-900 text-sm">
                      <span>₹</span>
                      <span>
                        {Number(summary?.remainingBalance || 0).toLocaleString(
                          "en-IN",
                          { minimumFractionDigits: 0, maximumFractionDigits: 2 }
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Unsigned Admin Signature Area */}
                  <div className="pt-10 flex justify-end">
                    <div className="w-52 text-center">
                      <div className="h-14" aria-hidden="true" />
                      <div className="border-t border-slate-600 pt-1.5">
                        <div className="text-xs font-bold text-slate-900">
                          Authorized Signatory
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Admin Signature
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
