import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  X,
  RotateCcw,
  Plus,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit2,
  Landmark,
  User,
  CreditCard,
  Building2,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function BankList() {
  const navigate = useNavigate();

  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [copied, setCopied] = useState(false);

  // Pagination state (10 entries per page default)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Delete Confirmation Modal State
  const [deletingItem, setDeletingItem] = useState(null);
  const [savingDelete, setSavingDelete] = useState(false);

  // Fetch Banks live from MongoDB
  const fetchBanks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/banks");
      if (res.data?.success) {
        setBanks(Array.isArray(res.data.banks) ? res.data.banks : []);
      } else {
        setBanks([]);
      }
    } catch (err) {
      console.error("Failed to load banks from database:", err);
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load banks from database.",
      });
      setBanks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBanks();
  }, [fetchBanks]);

  // Handle Delete Confirmation from MongoDB
  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      setSavingDelete(true);
      const res = await api.delete(`/banks/${deletingItem.id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            `Bank "${deletingItem.bankName || deletingItem.name}" deleted successfully from MongoDB.`,
        });
        setDeletingItem(null);
        fetchBanks();
      } else {
        throw new Error(res.data?.message || "Failed to delete bank.");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Unable to delete bank from database.",
      });
    } finally {
      setSavingDelete(false);
    }
  };

  // Helper to get formatted KYC status label
  const getKycLabel = (item) => {
    if (!item.associateCode) return "Not Linked";
    if (
      item.isKycComplete ||
      item.kycStatus === "Verified" ||
      item.kycStatus === "Submitted" ||
      item.kycStatus === "Completed"
    ) {
      return "Complete";
    }
    return "Pending";
  };

  // Filtered dataset based on Search input
  const filtered = banks.filter((item) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const bName = String(item.bankName || item.name || "").toLowerCase();
    const acc = String(item.accountNumber || "").toLowerCase();
    const ifsc = String(item.ifscCode || "").toLowerCase();
    const branch = String(item.branch || "").toLowerCase();
    const assocCode = String(item.associateCode || "").toLowerCase();
    const assocName = String(item.associateName || "").toLowerCase();
    const mobile = String(item.registeredMobile || "").toLowerCase();
    const email = String(item.email || "").toLowerCase();
    const kycText = getKycLabel(item).toLowerCase();

    return (
      bName.includes(q) ||
      acc.includes(q) ||
      ifsc.includes(q) ||
      branch.includes(q) ||
      assocCode.includes(q) ||
      assocName.includes(q) ||
      mobile.includes(q) ||
      email.includes(q) ||
      kycText.includes(q)
    );
  });

  // Pagination calculation
  const totalEntries = filtered.length;
  const totalPages = Math.ceil(totalEntries / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedRows = filtered.slice(startIndex, startIndex + pageSize);

  // Copy table text to clipboard
  const handleCopy = () => {
    if (filtered.length === 0) return;
    const header = [
      "SR NO",
      "ASSOCIATE CODE",
      "ASSOCIATE NAME",
      "KYC STATUS",
      "BANK NAME",
      "ACCOUNT NO",
      "IFSC CODE",
      "BRANCH",
      "MOBILE",
      "EMAIL",
    ].join("\t");

    const rows = filtered.map((b, idx) =>
      [
        idx + 1,
        b.associateCode || "-",
        b.associateName || "-",
        getKycLabel(b),
        b.bankName || b.name || "-",
        b.accountNumber || "-",
        b.ifscCode || "-",
        b.branch || "-",
        b.registeredMobile || "-",
        b.email || "-",
      ].join("\t")
    );

    const fullText = [header, ...rows].join("\n");
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filtered.length === 0) return;
    const csvRows = [
      [
        "SR NO",
        "ASSOCIATE CODE",
        "ASSOCIATE NAME",
        "KYC STATUS",
        "BANK NAME",
        "ACCOUNT NO",
        "IFSC CODE",
        "BRANCH",
        "MOBILE",
        "EMAIL",
      ].join(","),
      ...filtered.map((b, idx) =>
        [
          idx + 1,
          `"${(b.associateCode || "").replace(/"/g, '""')}"`,
          `"${(b.associateName || "").replace(/"/g, '""')}"`,
          `"${getKycLabel(b)}"`,
          `"${(b.bankName || b.name || "").replace(/"/g, '""')}"`,
          `"${(b.accountNumber || "").replace(/"/g, '""')}"`,
          `"${(b.ifscCode || "").replace(/"/g, '""')}"`,
          `"${(b.branch || "").replace(/"/g, '""')}"`,
          `"${(b.registeredMobile || "").replace(/"/g, '""')}"`,
          `"${(b.email || "").replace(/"/g, '""')}"`,
        ].join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Bank_Master_List_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export to Excel (.xlsx)
  const handleExportExcel = () => {
    if (filtered.length === 0) return;
    const worksheetData = [
      [
        "SR NO",
        "ASSOCIATE CODE",
        "ASSOCIATE NAME",
        "KYC STATUS",
        "BANK NAME",
        "ACCOUNT NO",
        "IFSC CODE",
        "BRANCH",
        "MOBILE",
        "EMAIL",
      ],
      ...filtered.map((b, idx) => [
        idx + 1,
        b.associateCode || "-",
        b.associateName || "-",
        getKycLabel(b),
        b.bankName || b.name || "-",
        b.accountNumber || "-",
        b.ifscCode || "-",
        b.branch || "-",
        b.registeredMobile || "-",
        b.email || "-",
      ]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Banks");
    XLSX.writeFile(wb, `Bank_Master_List_${Date.now()}.xlsx`);
  };

  // Print view
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Step Numbers Navigation Bar */}
      <div className="print:hidden">
        <MasterStepsNav />
      </div>

      {/* Header with Title and Add Button */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Landmark className="text-[#5A0000]" size={24} />
            Bank List
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-0.5">
            Manage associate bank accounts and monitor live KYC verification status from MongoDB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/admin/master/bank")}
          className="px-4 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#700000] text-white text-xs sm:text-sm font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} />
          Create Bank Master
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`print:hidden flex items-center justify-between p-4 rounded-xl border text-sm font-semibold transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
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

      {/* Main White Card Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0">
        {/* TOP TOOLBAR: [Copy] [CSV] [Excel] [Print] [Refresh]  ... Search: */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopy}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              {copied ? "Copied!" : "Copy"}
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              CSV
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              Excel
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={filtered.length === 0}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            >
              Print
            </button>

            <button
              type="button"
              onClick={fetchBanks}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer"
              title="Refresh MongoDB Data"
            >
              <RotateCcw size={13} className={loading ? "animate-spin" : ""} />
            </button>
          </div>

          {/* Search Input */}
          <div className="flex items-center gap-2 ml-auto">
            <label className="text-xs sm:text-sm font-bold text-slate-700">
              Search:
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search associate, KYC, bank..."
                className="w-48 sm:w-64 px-3 py-1.5 pr-7 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Printable Heading */}
        <div className="hidden print:block mb-4">
          <div className="flex items-center justify-between border-b-2 border-slate-800 pb-2 mb-2">
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                ADI SHAKTI BUILDERS & DEVELOPERS
              </h1>
              <h2 className="text-sm font-bold text-slate-700">Bank List</h2>
            </div>
            <div className="text-right text-[11px] text-slate-600 font-semibold">
              <p>
                Generated:{" "}
                {new Date().toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
              <p>Total Records: {filtered.length}</p>
            </div>
          </div>
        </div>

        {/* Table (With KYC STATUS Column) */}
        <div className="w-full overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="bg-[#fcfdfd] text-slate-700 font-bold uppercase text-[11px] sm:text-xs tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200 w-14 text-center">
                  SR NO
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  ASSOCIATE
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200 text-center w-32">
                  KYC STATUS
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  BANK NAME
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  ACCOUNT NO
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  IFSC CODE
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  BRANCH
                </th>
                <th className="py-3.5 px-4 font-bold text-slate-700 border-r border-slate-200">
                  CONTACT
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
                    colSpan="9"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 size={18} className="animate-spin text-[#5A0000]" />
                      <span>Loading banks from MongoDB...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan="9"
                    className="py-12 text-center text-slate-400 font-semibold"
                  >
                    {banks.length === 0
                      ? "No bank records found in database. Create Bank Master to add one."
                      : `No bank records found matching "${searchTerm}".`}
                  </td>
                </tr>
              ) : (
                paginatedRows.map((item, idx) => {
                  const kycLabel = getKycLabel(item);
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/70 transition-colors border-b border-slate-200"
                    >
                      {/* SR NO */}
                      <td className="py-3.5 px-4 font-bold text-slate-900 border-r border-slate-200 text-center">
                        {startIndex + idx + 1}
                      </td>

                      {/* ASSOCIATE */}
                      <td className="py-3.5 px-4 border-r border-slate-200">
                        {item.associateCode ? (
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">
                                {item.associateName || "Associate"}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-50 text-[#5A0000] border border-rose-100">
                                {item.associateCode}
                              </span>
                              {item.associateType && (
                                <span className="text-[10px] text-slate-500">
                                  ({item.associateType})
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-medium italic">
                            Not Linked
                          </span>
                        )}
                      </td>

                      {/* KYC STATUS BADGE */}
                      <td className="py-3.5 px-4 border-r border-slate-200 text-center">
                        {!item.associateCode ? (
                          <span className="text-slate-400 text-xs italic font-medium">
                            —
                          </span>
                        ) : kycLabel === "Complete" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-2xs">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            Complete
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-300 shadow-2xs">
                            <AlertCircle size={13} className="text-amber-600" />
                            Pending
                          </span>
                        )}
                      </td>

                      {/* BANK NAME */}
                      <td className="py-3.5 px-4 font-bold text-slate-800 border-r border-slate-200">
                        {item.bankName || item.name}
                      </td>

                      {/* ACCOUNT NO */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-700 border-r border-slate-200">
                        {item.accountNumber || "—"}
                      </td>

                      {/* IFSC CODE */}
                      <td className="py-3.5 px-4 font-mono font-bold text-[#5A0000] border-r border-slate-200">
                        {item.ifscCode || "—"}
                      </td>

                      {/* BRANCH */}
                      <td className="py-3.5 px-4 text-slate-700 font-medium border-r border-slate-200">
                        {item.branch || "—"}
                      </td>

                      {/* CONTACT */}
                      <td className="py-3.5 px-4 text-xs text-slate-600 border-r border-slate-200">
                        {item.registeredMobile && (
                          <div>📱 {item.registeredMobile}</div>
                        )}
                        {item.email && (
                          <div className="text-slate-500 truncate max-w-[150px]">
                            ✉️ {item.email}
                          </div>
                        )}
                        {!item.registeredMobile && !item.email && (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>

                      {/* ACTION (Edit / Delete) */}
                      <td className="print:hidden py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/master/bank?edit=${item.id}`)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
                            title="Edit Bank"
                          >
                            <Edit2 size={13} className="text-slate-500" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingItem(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-rose-200 hover:border-rose-300 bg-rose-50/50 hover:bg-rose-100/70 text-rose-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-1 cursor-pointer"
                            title="Delete Bank"
                          >
                            <Trash2 size={13} className="text-rose-600" />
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

        {/* BOTTOM PAGINATION BAR */}
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pt-2 text-xs sm:text-sm text-slate-500 font-semibold">
          <div>
            {totalEntries === 0 ? (
              <span>Showing 0 to 0 of 0 entries</span>
            ) : (
              <span>
                Showing {startIndex + 1} to{" "}
                {Math.min(startIndex + pageSize, totalEntries)} of {totalEntries}{" "}
                entries
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="px-2 text-slate-800 font-bold">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* DELETE CONFIRMATION MODAL */}
      {deletingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-rose-600" size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Delete Bank Details?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Are you sure you want to delete bank record for{" "}
                  <span className="font-bold text-slate-800">
                    "{deletingItem.bankName || deletingItem.name}"
                  </span>
                  {deletingItem.associateCode ? (
                    <>
                      {" "}
                      linked to associate{" "}
                      <span className="font-bold text-[#5A0000]">
                        {deletingItem.associateCode}
                      </span>
                    </>
                  ) : null}
                  ?
                </p>
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 font-medium">
              ⚠️ This will remove the bank record from MongoDB.
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                disabled={savingDelete}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-800 hover:bg-slate-50 text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={savingDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingDelete ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Delete Record</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
