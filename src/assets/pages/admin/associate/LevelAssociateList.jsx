import React, { useState, useEffect, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  Users,
  Search,
  RefreshCw,
  Copy,
  Check,
  FileText,
  FileSpreadsheet,
  Printer,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Eye,
  EyeOff,
  Filter,
  AlertTriangle,
  Loader2,
  Network,
} from "lucide-react";
import api from "../../../../services/api";
import TargetConfigSection from "../../../components/admin/TargetConfigSection";

export default function LevelAssociateList() {
  const [levelDesignations, setLevelDesignations] = useState([]);
  const [designationsLoading, setDesignationsLoading] = useState(true);
  const [designationsError, setDesignationsError] = useState("");
  const [associates, setAssociates] = useState([]);
  const [editTargetConfig, setEditTargetConfig] = useState({
    targetPeriod: "Monthly",
    designation: "",
    targetAmount: "",
    effectiveDate: new Date().toISOString().slice(0, 10),
    status: "Active",
  });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDesignation, setSelectedDesignation] = useState("All");
  const [copied, setCopied] = useState(false);
  const [copiedField, setCopiedField] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState({});

  // Edit Modal State
  const [editingItem, setEditingItem] = useState(null);
  const [editFormData, setEditFormData] = useState({
    fullName: "",
    designation: "",
    commissionPercentage: "",
    mobileNo: "",
    address: "",
    aadharNo: "",
    status: "Active",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Modal State
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  // Fetch Level Associates from MongoDB
  const fetchAssociates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/level-associates");
      if (res?.data?.success && Array.isArray(res.data.data)) {
        setAssociates(res.data.data);
      } else {
        setAssociates([]);
      }
    } catch (err) {
      console.error("Failed to load Level Associates:", err);
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to load Level Associates from database.",
      });
      setAssociates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAssociates();
  }, [fetchAssociates]);

  useEffect(() => {
    let active = true;
    setDesignationsLoading(true);
    api
      .get("/club-performance/designations")
      .then((res) => {
        if (!active) return;
        const list = (res.data?.designations || [])
          .filter((d) => d.category === "Level" || d.category === "Both")
          .map((d) => ({
            value: d.name,
            label: `${d.name} (${Number(d.commissionPercentage || 0).toFixed(2)}%)`,
            pct: Number(d.commissionPercentage || 0),
          }));
        setLevelDesignations(list);
        setDesignationsError("");
      })
      .catch(() => {
        if (!active) return;
        setDesignationsError("Failed to load designations.");
      })
      .finally(() => {
        if (active) setDesignationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const togglePassword = (key) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleCopyText = async (text, fieldKey) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldKey);
      setTimeout(() => setCopiedField(""), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  // Filter dataset based on Search Term & Designation
  const filtered = associates.filter((item) => {
    const fullName = `${item.firstName || ""} ${item.lastName || ""}`.trim();
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      fullName.toLowerCase().includes(q) ||
      String(item.associateCode || "").toLowerCase().includes(q) ||
      String(item.mobileNo || "").includes(q) ||
      String(item.address || "").toLowerCase().includes(q) ||
      String(item.sponsorCode || "").toLowerCase().includes(q) ||
      String(item.designation || "").toLowerCase().includes(q);

    const matchesDesignation =
      selectedDesignation === "All" ||
      String(item.designation || "")
        .toLowerCase()
        .includes(selectedDesignation.toLowerCase());

    return matchesSearch && matchesDesignation;
  });

  // Action 1: Copy to clipboard (TSV format for Excel/Sheets)
  const handleCopy = async () => {
    try {
      const headers = [
        "S NO.",
        "ASSOCIATE CODE",
        "NAME",
        "LOGIN ID",
        "SPONSOR CODE",
        "SPONSOR NAME",
        "DESIGNATION",
        "COMMISSION (%)",
        "MOBILE NO",
        "ADDRESS",
        "JOINED DATE",
        "STATUS",
      ];
      const rows = filtered.map((item, idx) => [
        idx + 1,
        item.associateCode || "",
        `${item.firstName || ""} ${item.lastName || ""}`.trim(),
        item.associateCode || "",
        item.sponsorCode || "ROOT",
        item.sponsorName || "Adi Shakti",
        item.designation || "",
        `${Number(item.commissionPercentage || 0).toFixed(2)}%`,
        item.mobileNo || "",
        item.address || "",
        item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN") : "",
        item.status || "Active",
      ]);

      const tsvContent = [
        headers.join("\t"),
        ...rows.map((r) => r.join("\t")),
      ].join("\n");

      await navigator.clipboard.writeText(tsvContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy table:", err);
    }
  };

  // Action 2: Export CSV
  const handleExportCSV = () => {
    const headers = [
      "S NO.",
      "ASSOCIATE CODE",
      "NAME",
      "LOGIN ID",
      "SPONSOR CODE",
      "SPONSOR NAME",
      "DESIGNATION",
      "COMMISSION (%)",
      "MOBILE NO",
      "ADDRESS",
      "JOINED DATE",
      "STATUS",
    ];
    const rows = filtered.map((item, idx) => [
      idx + 1,
      `"${item.associateCode || ""}"`,
      `"${(`${item.firstName || ""} ${item.lastName || ""}`).trim()}"`,
      `"${item.associateCode || ""}"`,
      `"${item.sponsorCode || "ROOT"}"`,
      `"${item.sponsorName || "Adi Shakti"}"`,
      `"${item.designation || ""}"`,
      `"${Number(item.commissionPercentage || 0).toFixed(2)}%"`,
      `"${item.mobileNo || ""}"`,
      `"${(item.address || "").replace(/"/g, '""')}"`,
      `"${item.createdAt ? new Date(item.createdAt).toLocaleDateString("en-IN") : ""}"`,
      `"${item.status || "Active"}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `Level_Associate_List_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Action 3: Export Excel (.xlsx)
  const handleExportExcel = () => {
    const exportData = filtered.map((item, idx) => ({
      "S NO.": idx + 1,
      "ASSOCIATE CODE": item.associateCode || "",
      NAME: `${item.firstName || ""} ${item.lastName || ""}`.trim(),
      "LOGIN ID": item.associateCode || "",
      "SPONSOR CODE": item.sponsorCode || "ROOT",
      "SPONSOR NAME": item.sponsorName || "Adi Shakti",
      DESIGNATION: item.designation || "",
      "COMMISSION (%)": `${Number(item.commissionPercentage || 0).toFixed(2)}%`,
      "MOBILE NO": item.mobileNo || "",
      ADDRESS: item.address || "",
      "JOINED DATE": item.createdAt
        ? new Date(item.createdAt).toLocaleDateString("en-IN")
        : "",
      STATUS: item.status || "Active",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Level Associates");
    XLSX.writeFile(
      workbook,
      `Level_Associate_List_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  // Action 4: Print
  const handlePrint = () => {
    window.print();
  };

  // Quick Status Toggle (Active <-> Inactive)
  const handleToggleStatus = async (item) => {
    const nextStatus = item.status === "Active" ? "Inactive" : "Active";
    try {
      const res = await api.put(`/level-associates/${item._id || item.associateCode}`, {
        status: nextStatus,
      });
      if (res.data?.success) {
        setAssociates((prev) =>
          prev.map((a) =>
            a._id === item._id || a.associateCode === item.associateCode
              ? { ...a, status: nextStatus }
              : a
          )
        );
        setFeedback({
          type: "success",
          text: `Status for ${item.associateCode} updated to ${nextStatus}.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update associate status.",
      });
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setEditFormData({
      fullName: `${item.firstName || ""} ${item.lastName || ""}`.trim(),
      designation: item.designation || "",
      commissionPercentage:
        item.commissionPercentage !== undefined
          ? String(item.commissionPercentage)
          : "",
      mobileNo: item.mobileNo || "",
      address: item.address || "",
      aadharNo: item.aadharNo || "",
      status: item.status || "Active",
    });
  };

  // Handle Designation Change in Edit Modal (auto-update commission %)
  const handleDesignationChange = (val) => {
    const found = levelDesignations.find((d) => d.value === val);
    setEditFormData((prev) => ({
      ...prev,
      designation: val,
      commissionPercentage: found ? String(found.pct) : prev.commissionPercentage,
    }));
  };

  // Save Edit to MongoDB
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingItem) return;

    if (!editFormData.fullName.trim()) {
      setFeedback({ type: "error", text: "Please enter Full Name." });
      return;
    }
    if (!/^\d{10}$/.test(editFormData.mobileNo.trim())) {
      setFeedback({
        type: "error",
        text: "Please enter a valid 10-digit Mobile Number.",
      });
      return;
    }

    try {
      setSavingEdit(true);
      const res = await api.put(
        `/level-associates/${editingItem._id || editingItem.associateCode}`,
        editFormData
      );

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: `Level Associate ${editingItem.associateCode} updated successfully.`,
        });
        setEditingItem(null);
        fetchAssociates();
      } else {
        throw new Error(res.data?.message || "Failed to update Level Associate.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Failed to update Level Associate.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Delete Modal
  const handleOpenDelete = (item) => {
    setDeletingItem(item);
  };

  // Confirm Delete in MongoDB
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;

    try {
      setSavingDelete(true);
      const res = await api.delete(
        `/level-associates/${deletingItem._id || deletingItem.associateCode}`
      );

      if (res.data?.success) {
        setAssociates((prev) =>
          prev.filter(
            (a) =>
              a._id !== deletingItem._id &&
              a.associateCode !== deletingItem.associateCode
          )
        );
        setFeedback({
          type: "success",
          text: `Level Associate ${deletingItem.associateCode} deleted successfully.`,
        });
        setDeletingItem(null);
      } else {
        throw new Error(res.data?.message || "Failed to delete Level Associate.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Failed to delete Level Associate.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Top Header Card (Hidden during print) */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0b4da2] flex items-center justify-center border border-blue-200/50 shrink-0">
            <Users size={22} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Level Associate List
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Standard level network associates, login credentials, and hierarchy details
            </p>
          </div>
        </div>

        {/* Total Records Badge */}
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">
            <Network size={13} className="text-blue-600" />
            <span>Total Records: {associates.length}</span>
          </span>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`print:hidden p-4 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-semibold shadow-xs animate-in fade-in duration-200 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* DATATABLE TOOLBAR: [Copy] [CSV] [Excel] [Print] [Refresh] Search */}
      {/* ============================================================== */}
      <div className="print:hidden bg-white rounded-2xl border border-slate-200/90 p-3.5 sm:p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Left Export Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Copy table data to clipboard"
          >
            {copied ? (
              <Check size={13} className="text-emerald-600" />
            ) : (
              <Copy size={13} className="text-slate-500" />
            )}
            <span>{copied ? "Copied!" : "Copy"}</span>
          </button>

          {/* CSV Button */}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Download CSV"
          >
            <FileText size={13} className="text-slate-500" />
            <span>CSV</span>
          </button>

          {/* Excel Button */}
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Download Excel spreadsheet"
          >
            <FileSpreadsheet size={13} className="text-emerald-600" />
            <span>Excel</span>
          </button>

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title="Print table"
          >
            <Printer size={13} className="text-slate-500" />
            <span>Print</span>
          </button>

          {/* Refresh button */}
          <button
            type="button"
            onClick={fetchAssociates}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right: Designation Filter & Search */}
        <div className="flex items-center gap-3 ml-auto flex-wrap">
          {/* Designation Filter */}
          <div className="flex items-center gap-1.5">
            <Filter size={13} className="text-slate-400 shrink-0" />
            <select
              value={selectedDesignation}
              onChange={(e) => setSelectedDesignation(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] cursor-pointer"
            >
              <option value="All">All Designations</option>
              {levelDesignations.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          {/* Search Input */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-700">Search:</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ID, name, mobile..."
                className="w-44 sm:w-56 px-3 py-1.5 pr-7 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear Search"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Heading (Only visible when printing) */}
      <div className="hidden print:block mb-4">
        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-2">
          <div>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              ADI SHAKTI BUILDERS & DEVELOPERS
            </h1>
            <h2 className="text-sm font-bold text-slate-700">
              Level Associate Directory / Master List
            </h2>
          </div>
          <div className="text-right text-[11px] text-slate-600 font-semibold">
            <p>Generated on: {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
            <p>Total Records: {filtered.length}</p>
          </div>
        </div>
      </div>

      {/* Table Card (Matches the Exact Master Style) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none">
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#f8f9fa] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 text-center font-bold text-slate-700 border-r border-slate-200 w-14">
                  S NO.
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  ASSOCIATE
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  LOGIN ID
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  PASSWORD
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  SPONSOR INFO
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  DESIGNATION
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  MOBILE NO
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  ADDRESS
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  JOINED DATE
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200 text-center">
                  STATUS
                </th>
                <th className="print:hidden py-3.5 px-4 font-bold text-slate-700 text-center w-28">
                  ACTION
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan="11"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                      <span>Loading Level Associates from MongoDB...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="11"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {associates.length === 0
                      ? "No level associates found in database. Register associates via Level Registration to view them here."
                      : `No level associates found matching "${searchTerm}".`}
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => {
                  const fullName = `${item.firstName || ""} ${item.lastName || ""}`.trim();
                  const initials =
                    fullName.length >= 2
                      ? (fullName.split(/\s+/)[0][0] + (fullName.split(/\s+/)[1]?.[0] || "")).toUpperCase()
                      : "LA";
                  const isPwVisible = visiblePasswords[item._id || item.associateCode];

                  return (
                    <tr
                      key={item._id || item.associateCode}
                      className="hover:bg-slate-50/70 transition-colors border-b border-slate-200"
                    >
                      {/* S NO. */}
                      <td className="py-4 px-4 text-center font-bold text-slate-800 border-r border-slate-200">
                        {idx + 1}
                      </td>

                      {/* ASSOCIATE IDENTITY */}
                      <td className="py-4 px-4 border-r border-slate-200">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0b4da2] font-black text-xs flex items-center justify-center border border-blue-200/50 shrink-0 shadow-2xs">
                            {initials}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 leading-tight">
                              {fullName || "—"}
                            </div>
                            <div className="text-[11px] font-mono font-bold text-blue-700 mt-0.5">
                              {item.associateCode}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* LOGIN ID */}
                      <td className="py-4 px-4 border-r border-slate-200">
                        <div className="flex items-center gap-1.5 print:block">
                          <span className="font-mono text-xs font-bold text-slate-800">
                            {item.associateCode}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyText(
                                item.associateCode,
                                `login-${item.associateCode}`
                              )
                            }
                            className="print:hidden p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                            title="Copy Login ID"
                          >
                            {copiedField === `login-${item.associateCode}` ? (
                              <Check size={12} className="text-emerald-600" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* PASSWORD */}
                      <td className="py-4 px-4 border-r border-slate-200">
                        <div className="flex items-center gap-1.5 print:block">
                          <span className="font-mono text-xs font-semibold text-slate-700 select-all print:hidden">
                            {isPwVisible
                              ? item.password || "••••••••"
                              : "••••••••"}
                          </span>
                          <span className="hidden print:inline font-mono text-xs font-bold text-slate-900">
                            {item.password || "—"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              togglePassword(item._id || item.associateCode)
                            }
                            className="print:hidden p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                            title={isPwVisible ? "Hide Password" : "Show Password"}
                          >
                            {isPwVisible ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                          {item.password && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  item.password,
                                  `pwd-${item.associateCode}`
                                )
                              }
                              className="print:hidden p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                              title="Copy Password"
                            >
                              {copiedField === `pwd-${item.associateCode}` ? (
                                <Check size={12} className="text-emerald-600" />
                              ) : (
                                <Copy size={12} />
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* SPONSOR INFO */}
                      <td className="py-4 px-4 border-r border-slate-200">
                        <div className="text-xs">
                          <p className="font-bold text-slate-900 leading-tight">
                            {item.sponsorName || "Adi Shakti"}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                            {item.sponsorCode || "ROOT"}
                          </p>
                        </div>
                      </td>

                      {/* DESIGNATION */}
                      <td className="py-4 px-4 border-r border-slate-200">
                        <div>
                          <span className="inline-block px-2.5 py-1 rounded-md bg-blue-50 text-blue-900 border border-blue-200/60 text-xs font-bold shadow-2xs">
                            {item.designation || "Level"}
                          </span>
                          {item.commissionPercentage !== undefined && (
                            <div className="text-[11px] font-bold text-amber-700 mt-1">
                              {Number(item.commissionPercentage).toFixed(2)}% Comm.
                            </div>
                          )}
                        </div>
                      </td>

                      {/* MOBILE NO */}
                      <td className="py-4 px-4 font-semibold text-slate-800 border-r border-slate-200 text-xs">
                        {item.mobileNo || "—"}
                      </td>

                      {/* ADDRESS */}
                      <td className="py-4 px-4 text-xs font-medium text-slate-600 border-r border-slate-200 max-w-[180px] truncate">
                        <span title={item.address}>{item.address || "—"}</span>
                      </td>

                      {/* JOINED DATE */}
                      <td className="py-4 px-4 text-xs font-medium text-slate-600 border-r border-slate-200 whitespace-nowrap">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>

                      {/* STATUS (Interactive Toggle) */}
                      <td className="py-4 px-4 border-r border-slate-200 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-2xs cursor-pointer transition-all ${
                            item.status === "Active"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100"
                          }`}
                          title="Click to toggle status"
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.status === "Active"
                                ? "bg-emerald-600"
                                : "bg-rose-600"
                            }`}
                          />
                          <span>{item.status || "Active"}</span>
                        </button>
                      </td>

                      {/* ACTION (Stacked Cyan Edit & Red Delete Buttons) */}
                      <td className="print:hidden py-4 px-4 text-center">
                        <div className="flex flex-col items-center justify-center gap-1.5">
                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="w-20 px-2.5 py-1.5 rounded-lg bg-[#48cae4] hover:bg-[#00b4d8] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                            title="Edit this Level Associate"
                          >
                            <Edit3 size={12} />
                            <span>Edit</span>
                          </button>

                          {/* Delete Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenDelete(item)}
                            className="w-20 px-2.5 py-1.5 rounded-lg bg-[#ff5a5f] hover:bg-[#e03a3e] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                            title="Delete this Level Associate"
                          >
                            <Trash2 size={12} />
                            <span>Delete</span>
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
      </div>

      {/* ============================================================== */}
      {/* EDIT LEVEL ASSOCIATE MODAL                                     */}
      {/* ============================================================== */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Edit Level Associate
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  ID: {editingItem.associateCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg hover:bg-slate-200/50"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.fullName}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      fullName: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                />
              </div>

              {/* Designation & Commission % */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Designation
                  </label>
                  <select
                    value={editFormData.designation}
                    onChange={(e) => handleDesignationChange(e.target.value)}
                    disabled={designationsLoading}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] cursor-pointer"
                  >
                    {editFormData.designation &&
                      !levelDesignations.some((d) => d.value === editFormData.designation) && (
                        <option value={editFormData.designation}>
                          {editFormData.designation}
                        </option>
                      )}
                    {levelDesignations.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  {designationsError && (
                    <p className="text-[11px] text-rose-600 mt-1">{designationsError}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Commission (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={editFormData.commissionPercentage}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        commissionPercentage: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
              </div>

              {/* Mobile Number & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mobile Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={editFormData.mobileNo}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        mobileNo: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Account Status
                  </label>
                  <select
                    value={editFormData.status}
                    onChange={(e) =>
                      setEditFormData((prev) => ({
                        ...prev,
                        status: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={editFormData.address}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      address: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] resize-none"
                />
              </div>

              {/* Aadhar Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Aadhar Number
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={editFormData.aadharNo}
                  onChange={(e) =>
                    setEditFormData((prev) => ({
                      ...prev,
                      aadharNo: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                />
              </div>

              <TargetConfigSection
                associateCode={editingItem.associateCode}
                associateType="Level"
                currentDesignation={editFormData.designation}
                value={editTargetConfig}
                onChange={setEditTargetConfig}
                mode="edit"
              />

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#7A0000] text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {savingEdit && <Loader2 size={13} className="animate-spin" />}
                  <span>{savingEdit ? "Saving..." : "Save Changes"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* DELETE CONFIRMATION MODAL                                      */}
      {/* ============================================================== */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200/60 mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Delete Level Associate?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to permanently delete associate{" "}
                <strong className="text-slate-900 font-bold">
                  {deletingItem.associateCode} (
                  {`${deletingItem.firstName || ""} ${
                    deletingItem.lastName || ""
                  }`.trim()}
                  )
                </strong>
                ? This will also remove their associate login account from MongoDB.
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDelete}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {savingDelete && <Loader2 size={13} className="animate-spin" />}
                <span>{savingDelete ? "Deleting..." : "Delete Permanently"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
