import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  UserCheck,
  Search,
  RefreshCw,
  Download,
  Users,
  CheckCircle2,
  XCircle,
  IndianRupee,
  Copy,
  Check,
  Network,
  RotateCcw,
} from "lucide-react";
import api from "../../../../services/api";
import { formatCurrency, formatDate } from "./teamUtils";

export default function TeamDirect() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRoot = (searchParams.get("rootCode") || "ROOT").toUpperCase();

  const [rootCode, setRootCode] = useState(initialRoot);
  const [associates, setAssociates] = useState([]);
  const [associateOptions, setAssociateOptions] = useState([]);
  const [rootInfo, setRootInfo] = useState(null);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    totalBusiness: 0,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    const paramRoot = (searchParams.get("rootCode") || "ROOT").toUpperCase();
    if (paramRoot !== rootCode) {
      setRootCode(paramRoot);
    }
  }, [searchParams]);

  const fetchDirectTeam = useCallback(async (targetRoot = rootCode) => {
    try {
      setLoading(true);
      setError("");
      const res = await api.get("/associates/admin/team/direct", {
        params: { sponsorCode: targetRoot },
      });
      if (!res?.data?.success) {
        throw new Error(res?.data?.message || "Failed to load direct team.");
      }
      setAssociates(res.data.associates || []);
      setAssociateOptions(res.data.associateOptions || []);
      setRootInfo(res.data.rootInfo || null);
      setSummary(
        res.data.summary || {
          total: 0,
          active: 0,
          inactive: 0,
          totalBusiness: 0,
        }
      );
      setCurrentPage(1);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Unable to load direct team."
      );
      setAssociates([]);
    } finally {
      setLoading(false);
    }
  }, [rootCode]);

  useEffect(() => {
    fetchDirectTeam(rootCode);
  }, [rootCode, fetchDirectTeam]);

  const handleSelectRoot = (code) => {
    const nextCode = String(code || "ROOT").trim().toUpperCase() || "ROOT";
    setRootCode(nextCode);
    if (nextCode === "ROOT") {
      setSearchParams({});
    } else {
      setSearchParams({ rootCode: nextCode });
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(""), 1800);
    } catch {
      // Clipboard blocked fallback ignored
    }
  };

  const filteredAssociates = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return associates.filter((item) => {
      // Strictly Direct associates only (Direct registration type)
      const isDirect =
        item.registrationType === "Direct" ||
        String(item.associateCode || "").toUpperCase().startsWith("DIR");
      if (!isDirect) return false;

      if (
        statusFilter !== "ALL" &&
        String(item.status || "Active").toUpperCase() !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.associateCode || "").toLowerCase().includes(q) ||
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.mobileNo || "").toLowerCase().includes(q) ||
        String(item.designation || "").toLowerCase().includes(q) ||
        String(item.sponsorCode || "").toLowerCase().includes(q)
      );
    });
  }, [associates, searchTerm, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAssociates.length / itemsPerPage));
  const paginated = filteredAssociates.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleExportExcel = () => {
    const rows = filteredAssociates.map((item, idx) => ({
      "S No.": idx + 1,
      "Associate ID": item.associateCode,
      Name: item.name,
      Type: item.registrationType,
      Designation: item.designation,
      "Commission (%)": Number(item.commissionPercentage || 0),
      "Sponsor ID": item.sponsorCode,
      "Sponsor Name": item.sponsorName,
      Mobile: item.mobileNo || "-",
      "Direct Count": item.directCount || 0,
      "Downline Count": item.downlineCount || 0,
      "Total Business": Number(item.totalBusiness || 0),
      "Joining Date": formatDate(item.createdAt),
      Status: item.status || "Active",
    }));
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Direct Team");
    XLSX.writeFile(workbook, `Team_Direct_${rootCode}.xlsx`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans antialiased text-slate-800">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center border border-[#5A0000]/15 shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Direct Team List
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 font-medium flex items-center gap-2 flex-wrap">
              <span>
                Direct Level-1 associates sponsored under{" "}
                <span className="font-bold text-[#5A0000]">
                  {rootInfo?.name || "Adi Shakti (Company Root)"}
                </span>
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                Direct Associates Only
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDirectTeam(rootCode)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredAssociates.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold hover:bg-[#7A0000] disabled:opacity-50 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Directs
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">{summary.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center">
            <Users size={20} />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Active
            </p>
            <p className="text-2xl font-black text-emerald-700 mt-1">{summary.active}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Inactive
            </p>
            <p className="text-2xl font-black text-rose-600 mt-1">{summary.inactive}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle size={20} />
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Direct Business
            </p>
            <p className="text-xl font-black text-slate-900 mt-1 truncate">
              {formatCurrency(summary.totalBusiness)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <IndianRupee size={20} />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-2xs flex flex-wrap items-center gap-3">
        <div className="min-w-[230px] flex-1 max-w-sm">
          <select
            value={rootCode}
            onChange={(e) => handleSelectRoot(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
          >
            <option value="ROOT">Adi Shakti (Company Root Directs)</option>
            {associateOptions
              .filter(
                (opt) =>
                  opt.registrationType === "Direct" ||
                  String(opt.associateCode || "").toUpperCase().startsWith("DIR")
              )
              .map((opt) => (
                <option key={opt.associateCode} value={opt.associateCode}>
                  {opt.name} ({opt.associateCode}) — Direct: {opt.directCount}
                </option>
              ))}
          </select>
        </div>

        <div className="relative flex-1 min-w-[210px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search name, ID, mobile, rank..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20"
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>

        {rootCode !== "ROOT" && (
          <button
            type="button"
            onClick={() => handleSelectRoot("ROOT")}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold hover:bg-amber-100 cursor-pointer"
          >
            <RotateCcw size={13} />
            Company Root
          </button>
        )}
      </div>

      {/* Compact No-Scroller Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        {error ? (
          <div className="p-6 text-center text-rose-600 text-sm font-semibold">{error}</div>
        ) : (
          <div className="w-full overflow-x-auto lg:overflow-x-visible">
            <table className="w-full table-auto text-left text-xs sm:text-[13px]">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th className="py-3 px-3 w-12">S No.</th>
                  <th className="py-3 px-3">Associate & ID</th>
                  <th className="py-3 px-3">Rank & Comm.</th>
                  <th className="py-3 px-3">Sponsor</th>
                  <th className="py-3 px-3">Contact & Joined</th>
                  <th className="py-3 px-3">Team & Business</th>
                  <th className="py-3 px-3 text-right">Status & View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400 font-semibold">
                      Loading direct team from backend...
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400 font-semibold">
                      No direct associates found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  paginated.map((item, idx) => (
                    <tr key={item.id || item.associateCode} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-500">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-bold text-slate-900 capitalize leading-tight">
                            {item.name}
                          </span>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleCopyCode(item.associateCode)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#5A0000]/8 hover:bg-[#5A0000]/15 text-[#5A0000] font-mono text-[11px] font-bold cursor-pointer"
                              title="Click to copy ID"
                            >
                              <span>{item.associateCode}</span>
                              {copiedCode === item.associateCode ? (
                                <Check size={11} className="text-emerald-600" />
                              ) : (
                                <Copy size={11} className="opacity-70" />
                              )}
                            </button>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                              Direct Associate
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="leading-tight">
                          <p className="font-bold text-slate-800">{item.designation}</p>
                          <p className="text-[11px] text-amber-700 font-semibold mt-0.5">
                            {Number(item.commissionPercentage || 0).toFixed(2)}%
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="leading-tight">
                          <p className="font-mono font-bold text-slate-800 text-[11px]">
                            {item.sponsorCode || "ROOT"}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[140px]">
                            {item.sponsorName || "Adi Shakti"}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="leading-tight">
                          <p className="font-semibold text-slate-800">{item.mobileNo || "—"}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="leading-tight">
                          <p className="font-bold text-emerald-700">
                            {formatCurrency(item.totalBusiness)}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Direct: <strong>{item.directCount || 0}</strong> • Downline:{" "}
                            <strong>{item.downlineCount || 0}</strong>
                          </p>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              item.status === "Active"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-rose-50 text-rose-700 border-rose-200"
                            }`}
                          >
                            {item.status || "Active"}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/admin/team/tree?associateId=${encodeURIComponent(item.associateCode)}`)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#5A0000] hover:text-white text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                              title="View Associate Tree"
                            >
                              <Network size={12} />
                              View Tree
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && filteredAssociates.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-slate-50/50">
            <span>
              Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
              {Math.min(currentPage * itemsPerPage, filteredAssociates.length)} of{" "}
              {filteredAssociates.length} entries
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2.5 py-1 rounded-lg bg-[#5A0000] text-white font-bold">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 bg-white font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
