import React, { useEffect, useState } from "react";
import {
  UserCheck,
  Search,
  Filter,
  Download,
  Eye,
  EyeOff,
  Building,
  Calendar,
  Briefcase,
  X,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Percent,
  TrendingUp,
  IndianRupee,
  ShieldCheck,
  Copy,
  Check,
  CheckCircle2,
  Sparkles,
  User,
  Edit3,
  Trash2,
  Lock,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import api from "../../../../services/api";
import * as XLSX from "xlsx";
import TargetConfigSection from "../../../components/admin/TargetConfigSection";

const formatNumber = (value) => {
  const amount = Number(value || 0);

  return amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
};

const formatCurrency = (value) => {
  const amount = Number(value || 0);

  return amount.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
};

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const displayValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return String(value);
};

const getInitials = (name) => {
  if (!name) return "AS";
  const parts = String(name).trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return String(name).slice(0, 2).toUpperCase();
};

export default function DirectAssociateList() {
  const [associates, setAssociates] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedAssociate, setSelectedAssociate] = useState(null);
  const [copiedField, setCopiedField] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState({});

  // Edit Associate State
  const [editingAssociate, setEditingAssociate] = useState(null);
  const [editFormData, setEditFormData] = useState({
    fullName: "",
    designation: "",
    mobileNo: "",
    email: "",
    password: "",
    commissionPercentage: "",
    branch: "",
    status: "Active",
  });
  const [editLoading, setEditLoading] = useState(false);
  const [dbDesignations, setDbDesignations] = useState([]);
  const [designationsLoading, setDesignationsLoading] = useState(true);
  const [designationsError, setDesignationsError] = useState("");
  const [editTargetConfig, setEditTargetConfig] = useState({
    targetPeriod: "Monthly",
    designation: "",
    targetAmount: "",
    effectiveDate: new Date().toISOString().slice(0, 10),
    status: "Active",
  });

  // Delete Associate State
  const [deletingAssociate, setDeletingAssociate] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setDesignationsLoading(true);
    api
      .get("/club-performance/designations")
      .then((res) => {
        if (!active) return;
        const list = (res.data?.designations || []).filter(
          (d) => d.category === "Direct" || d.category === "Both"
        );
        setDbDesignations(list);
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

  const handleOpenEdit = (item) => {
    setEditingAssociate(item);
    setEditFormData({
      fullName: item.fullName || "",
      designation: item.designation || "",
      mobileNo: item.mobileNo || "",
      email: item.email || "",
      commissionPercentage:
        item.commissionPercentage !== undefined
          ? String(item.commissionPercentage)
          : "",
      branch: item.branch || "Head Office (Lucknow)",
      status: item.status || "Active",
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingAssociate) return;

    try {
      setEditLoading(true);
      const res = await api.put(
        `/associates/${editingAssociate.id}`,
        editFormData
      );

      if (res.data?.success) {
        const refreshedAssociates = await fetchAssociates();

        if (Array.isArray(refreshedAssociates)) {
          const refreshedSelected = refreshedAssociates.find(
            (associate) => associate.id === editingAssociate.id
          );

          if (selectedAssociate?.id === editingAssociate.id && refreshedSelected) {
            setSelectedAssociate(refreshedSelected);
          }
        }

        alert("Associate updated successfully!");
        setEditingAssociate(null);
      } else {
        alert(res.data?.message || "Failed to update associate.");
      }
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          "Failed to update associate. Please try again."
      );
    } finally {
      setEditLoading(false);
    }
  };

  const handleOpenDelete = (item) => {
    setDeletingAssociate(item);
  };

  const handleConfirmDelete = async () => {
    if (!deletingAssociate) return;

    try {
      setDeleteLoading(true);
      const res = await api.delete(`/associates/${deletingAssociate.id}`);

      if (res.data?.success) {
        setAssociates((prev) =>
          prev.filter(
            (a) =>
              a.id !== deletingAssociate.id &&
              a.associateCode !== deletingAssociate.associateCode
          )
        );

        if (
          selectedAssociate &&
          selectedAssociate.id === deletingAssociate.id
        ) {
          setSelectedAssociate(null);
        }

        alert("Associate deleted successfully!");
        setDeletingAssociate(null);
      } else {
        alert(res.data?.message || "Failed to delete associate.");
      }
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.message ||
          "Failed to delete associate. Please try again."
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  const [togglingStatusId, setTogglingStatusId] = useState(null);

  const handleToggleStatus = async (item) => {
    if (!item) return;
    const targetId = item.id || item._id;
    const currentStatus = item.status || "Active";
    const nextStatus = currentStatus === "Active" ? "Inactive" : "Active";

    try {
      setTogglingStatusId(targetId);

      // Optimistic state update across table and open modals
      setAssociates((prev) =>
        prev.map((a) =>
          (a.id === targetId || (item.associateCode && a.associateCode === item.associateCode))
            ? { ...a, status: nextStatus }
            : a
        )
      );

      if (
        selectedAssociate &&
        (selectedAssociate.id === targetId ||
          (item.associateCode && selectedAssociate.associateCode === item.associateCode))
      ) {
        setSelectedAssociate((prev) => ({ ...prev, status: nextStatus }));
      }

      if (
        editingAssociate &&
        (editingAssociate.id === targetId ||
          (item.associateCode && editingAssociate.associateCode === item.associateCode))
      ) {
        setEditingAssociate((prev) => ({ ...prev, status: nextStatus }));
        setEditFormData((prev) => ({ ...prev, status: nextStatus }));
      }

      const res = await api.put(`/associates/${targetId}`, { status: nextStatus });

      if (!res.data?.success) {
        throw new Error(res.data?.message || "Failed to update status.");
      }

      if (res.data?.associate) {
        const updatedDoc = res.data.associate;
        setAssociates((prev) =>
          prev.map((a) =>
            (a.id === targetId || (item.associateCode && a.associateCode === item.associateCode))
              ? { ...a, ...updatedDoc, id: updatedDoc._id || a.id }
              : a
          )
        );
      }
    } catch (err) {
      console.error("Toggle Status Error:", err);
      // Revert optimistic update
      setAssociates((prev) =>
        prev.map((a) =>
          (a.id === targetId || (item.associateCode && a.associateCode === item.associateCode))
            ? { ...a, status: currentStatus }
            : a
        )
      );
      if (
        selectedAssociate &&
        (selectedAssociate.id === targetId ||
          (item.associateCode && selectedAssociate.associateCode === item.associateCode))
      ) {
        setSelectedAssociate((prev) => ({ ...prev, status: currentStatus }));
      }
      alert(
        err.response?.data?.message ||
          err.message ||
          "Failed to update status. Please try again."
      );
    } finally {
      setTogglingStatusId(null);
    }
  };

  const exportToExcel = () => {
    if (!filtered.length) {
      alert("No Direct Associates available to export.");
      return;
    }

    const exportData = filtered.map((item) => ({
      "LoginID": item.associateCode || "",
      "Name": item.fullName || "",
      "Sponsor Detail": item.sponsorName
        ? `${item.sponsorName} (${item.sponsorCode || "ROOT"})`
        : "Company (Direct)",
      "Joining Date": item.createdAt ? formatDate(item.createdAt) : "",
      "Mobile": item.mobileNo || "",
      "Direct PERC": `${Number(item.commissionPercentage || 0)}%`,
      "Designation": item.designation || "",
      "Email": item.email || "",
      "Branch": item.branch || "",
      "City": item.city || "",
      "Status": item.status || "",
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    worksheet["!cols"] = Object.keys(exportData[0]).map((key) => ({
      wch: Math.max(
        key.length + 3,
        ...exportData.map((row) => String(row[key] ?? "").length + 2)
      ),
    }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Direct Associates");

    const date = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `Direct_Associates_${date}.xlsx`);
  };
  const copyToClipboard = (text, fieldKey) => {
    if (!text || text === "-" || text === "—") return;
    navigator.clipboard.writeText(String(text));
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const fetchAssociates = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/associates");

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "Unable to fetch Direct Associates."
        );
      }

      const nextAssociates = Array.isArray(response.data.associates)
        ? response.data.associates
        : [];

      setAssociates(nextAssociates);
      return nextAssociates;
    } catch (err) {
      console.error("Direct Associate List Error:", err);

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to load Direct Associates. Please try again."
      );
    
      return null;
} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssociates();
  }, []);

  const filtered = associates.filter((item) => {
    const search = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !search ||
      [
        item.fullName,
        item.associateCode,
        item.designation,
        item.mobileNo,
        item.email,
      ].some((value) =>
        String(value || "").toLowerCase().includes(search)
      );

    const branch = String(item.branch || "");

    const matchesBranch =
      selectedBranch === "All" || branch.includes(selectedBranch);

    return matchesSearch && matchesBranch;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-2xs border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-100 shadow-2xs">
            <UserCheck className="w-6 h-6" />
          </div>

          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Direct Associate Directory
            </h1>

            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Direct corporate partners, channel agents and internal sales team
            </p>

            {!loading && (
              <p className="text-xs text-emerald-700 font-semibold mt-1">
                Total Associates: {associates.length}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchAssociates}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-all shadow-2xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 shadow-2xs border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by ID, name, designation, mobile..."
            className="w-full bg-slate-50 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />

          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="w-full md:w-56 bg-slate-50 text-xs sm:text-sm text-slate-800 px-3.5 py-2.5 rounded-xl border border-slate-200 focus:bg-white focus:border-emerald-500 focus:outline-none transition-all"
          >
            <option value="All">All Branches</option>
            <option value="Head Office">Head Office (Lucknow)</option>
            <option value="Sultanpur Road">Sultanpur Road Branch</option>
            <option value="Kisan Path">Kisan Path Center</option>
            <option value="Ayodhya Highway">Ayodhya Highway Office</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-rose-700">{error}</p>

          <button
            type="button"
            onClick={fetchAssociates}
            className="text-sm font-semibold text-rose-700 hover:underline"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Associates Table */}
      <div className="bg-white rounded-2xl shadow-2xs border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[950px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 pl-6 pr-3">LoginID</th>
                <th className="py-3.5 px-3">Name</th>
                <th className="py-3.5 px-3">Password</th>
                <th className="py-3.5 px-3">Sponsor Detail</th>
                <th className="py-3.5 px-3">Joining Date</th>
                <th className="py-3.5 px-3">Mobile</th>
                <th className="py-3.5 px-3">Direct PERC</th>
                <th className="py-3.5 px-3 text-center">Status</th>
                <th className="py-3.5 px-3 text-center">Action</th>
                <th className="py-3.5 pr-6 text-right">View Detail</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    Loading Direct Associates...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500">
                    {error
                      ? "Unable to display records."
                      : "No Direct Associates found."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id || item.associateCode}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    {/* 1. LoginID */}
                    <td className="py-4 pl-6 pr-3 font-mono font-bold text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/70 inline-flex items-center gap-1 shadow-2xs">
                        {displayValue(item.associateCode)}
                      </span>
                    </td>

                    {/* 2. Name */}
                    <td className="py-4 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {getInitials(item.fullName)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 leading-tight truncate">
                            {displayValue(item.fullName)}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {displayValue(item.designation)}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* 3. Password */}
                    <td className="py-4 px-3">
                      <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700">
                        <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-200 font-medium">
                          {item.password ? (visiblePasswords[item.id || item.associateCode] ? item.password : "********") : "Not set"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            togglePassword(item.id || item.associateCode)
                          }
                          className="text-slate-400 hover:text-slate-700 p-1 rounded transition-colors cursor-pointer"
                          title={
                            visiblePasswords[item.id || item.associateCode]
                              ? "Hide password"
                              : "Show password"
                          }
                        >
                          {visiblePasswords[item.id || item.associateCode] ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* 4. Sponsor Detail */}
                    <td className="py-4 px-3">
                      <div>
                        <p className="font-semibold text-slate-800 text-xs leading-tight">
                          {item.sponsorName || "Company (Direct)"}
                        </p>
                        <span className="text-[10px] font-mono text-slate-400">
                          {item.sponsorCode || "ROOT"}
                        </span>
                      </div>
                    </td>

                    {/* 5. Joining Date */}
                    <td className="py-4 px-3 text-xs text-slate-600 font-medium whitespace-nowrap">
                      {formatDate(item.createdAt)}
                    </td>

                    {/* 6. Mobile */}
                    <td className="py-4 px-3">
                      <a
                        href={`tel:${item.mobileNo}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline whitespace-nowrap"
                      >
                        <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                        {displayValue(item.mobileNo)}
                      </a>
                    </td>

                    {/* 7. Direct PERC */}
                    <td className="py-4 px-3">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/70">
                        {displayValue(item.commissionPercentage)}%
                      </span>
                    </td>

                    {/* 8. Status (Interactive Toggle) */}
                    <td className="py-4 px-3 text-center">
                      <button
                        type="button"
                        disabled={togglingStatusId === (item.id || item._id)}
                        onClick={() => handleToggleStatus(item)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
                          item.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                            : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200"
                        }`}
                        title={`Status: ${item.status || "Active"}. Click to toggle status.`}
                      >
                        {togglingStatusId === (item.id || item._id) ? (
                          <Loader2 className="w-3 h-3 animate-spin text-slate-500" />
                        ) : (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              item.status === "Active"
                                ? "bg-emerald-500 animate-pulse"
                                : "bg-rose-500"
                            }`}
                          />
                        )}
                        <span>{item.status || "Active"}</span>
                      </button>
                    </td>

                    {/* 9. Action (Edit, Delete) */}
                    <td className="py-4 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          className="p-1.5 rounded-lg text-blue-600 hover:text-blue-800 hover:bg-blue-50 border border-blue-200/60 transition-colors cursor-pointer"
                          title="Edit Associate"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDelete(item)}
                          className="p-1.5 rounded-lg text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-rose-200/60 transition-colors cursor-pointer"
                          title="Delete Associate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    {/* 10. View Detail */}
                    <td className="py-4 pr-6 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedAssociate(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-semibold shadow-2xs hover:shadow-xs transition-all cursor-pointer whitespace-nowrap"
                        title="View Associate Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Detail</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Profile Modal */}
      {selectedAssociate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setSelectedAssociate(null)}
        >
          <div
            className="bg-white w-full max-w-4xl my-auto rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92vh] transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Hero Header Banner */}
            <div className="relative bg-gradient-to-r from-emerald-600 via-teal-700 to-cyan-800 text-white p-6 sm:p-7 overflow-hidden shrink-0">
              {/* Decorative Ambient Background Elements */}
              <div className="absolute -right-10 -top-10 w-52 h-52 bg-white/10 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute right-1/3 -bottom-10 w-48 h-48 bg-teal-300/10 rounded-full blur-xl pointer-events-none" />

              {/* Top Bar inside Banner */}
              <div className="flex items-center justify-between mb-4 relative z-10">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-bold tracking-wider uppercase text-emerald-100 border border-white/10 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                    Associate Profile
                  </span>
                  <span className="text-xs text-white/70 font-medium hidden sm:inline">
                    Channel Partner & Direct Sales Record
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedAssociate(null)}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center transition-all cursor-pointer backdrop-blur-md border border-white/10"
                  title="Close Profile"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Profile Identity Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 relative z-10">
                {/* Large Avatar with initials & status dot */}
                <div className="relative shrink-0">
                  <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-white/20 backdrop-blur-md border-2 border-white/30 text-white font-black text-2xl sm:text-3xl flex items-center justify-center shadow-xl shadow-black/10">
                    {getInitials(selectedAssociate.fullName)}
                  </div>
                  <span
                    className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center shadow-xs ${
                      selectedAssociate.status === "Active"
                        ? "bg-emerald-500"
                        : "bg-rose-500"
                    }`}
                    title={`Status: ${selectedAssociate.status}`}
                  >
                    <span className="w-2 h-2 rounded-full bg-white" />
                  </span>
                </div>

                {/* Identity Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {/* Associate Code with copy */}
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          selectedAssociate.associateCode,
                          "code"
                        )
                      }
                      className="group inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-black/30 hover:bg-black/40 backdrop-blur-md border border-white/20 text-emerald-200 text-xs font-mono font-bold tracking-wide transition-all"
                      title="Click to copy ID"
                    >
                      <span>{displayValue(selectedAssociate.associateCode)}</span>
                      {copiedField === "code" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-emerald-300/70 group-hover:text-emerald-200" />
                      )}
                    </button>

                    {/* Status Pill (Interactive Toggle) */}
                    <button
                      type="button"
                      disabled={togglingStatusId === (selectedAssociate.id || selectedAssociate._id)}
                      onClick={() => handleToggleStatus(selectedAssociate)}
                      className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border backdrop-blur-md transition-all cursor-pointer active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed ${
                        selectedAssociate.status === "Active"
                          ? "bg-emerald-500/25 text-emerald-100 border-emerald-400/40 hover:bg-rose-500/30 hover:border-rose-300/50"
                          : "bg-rose-500/25 text-rose-100 border-rose-400/40 hover:bg-emerald-500/30 hover:border-emerald-300/50"
                      }`}
                      title={`Status: ${selectedAssociate.status || "Active"}. Click to toggle status.`}
                    >
                      {togglingStatusId === (selectedAssociate.id || selectedAssociate._id) ? (
                        <Loader2 className="w-3 h-3 animate-spin text-white" />
                      ) : (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            selectedAssociate.status === "Active"
                              ? "bg-emerald-300 animate-pulse"
                              : "bg-rose-300"
                          }`}
                        />
                      )}
                      <span>{displayValue(selectedAssociate.status)}</span>
                      <span className="text-[10px] opacity-70 group-hover:opacity-100 transition-opacity">
                        (Toggle)
                      </span>
                    </button>

                    {/* Joined Date */}
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-xs text-white/90 font-medium backdrop-blur-md border border-white/10">
                      <Calendar className="w-3.5 h-3.5 text-emerald-200" />
                      Enrolled: {formatDate(selectedAssociate.createdAt)}
                    </span>
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight truncate">
                    {displayValue(selectedAssociate.fullName)}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-xs sm:text-sm text-white/90">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Briefcase className="w-4 h-4 text-emerald-200" />
                      {displayValue(selectedAssociate.designation)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white/15 backdrop-blur-md text-emerald-200 border border-white/20 text-xs font-bold">
                      <Percent className="w-3.5 h-3.5 text-emerald-300" />
                      {displayValue(selectedAssociate.commissionPercentage)}%
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Building className="w-4 h-4 text-emerald-200" />
                      {displayValue(selectedAssociate.branch)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">
              {/* Quick KPI Performance Tiles */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-gradient-to-br from-amber-50 to-orange-50/40 border border-amber-200/70 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
                    <Percent className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-amber-800/80 uppercase tracking-wider">
                      Commission Slab
                    </p>
                    <p className="text-lg font-black text-slate-900 mt-0.5 truncate">
                      {displayValue(selectedAssociate.commissionPercentage)}%
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-emerald-50 to-teal-50/40 border border-emerald-200/70 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-emerald-800/80 uppercase tracking-wider">
                      Direct Sales Count
                    </p>
                    <p className="text-lg font-black text-slate-900 mt-0.5 truncate">
                      {displayValue(selectedAssociate.directSalesCount)} Deals
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-cyan-50/40 border border-blue-200/70 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-blue-800/80 uppercase tracking-wider">
                      Sales Volume
                    </p>
                    <p className="text-lg font-black text-slate-900 mt-0.5 truncate">
                      {formatNumber(selectedAssociate.directSalesVolume)}
                    </p>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-teal-50 to-emerald-50/40 border border-teal-200/70 rounded-2xl p-3.5 flex items-center gap-3 shadow-2xs">
                  <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-teal-800/80 uppercase tracking-wider">
                      Commission Paid
                    </p>
                    <p className="text-lg font-black text-slate-900 mt-0.5 truncate">
                      {formatNumber(selectedAssociate.commissionPaid)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 1: Personal Information */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200/70 p-4 sm:p-5">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Personal Information
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Identity credentials and personal records
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-[10px] font-bold uppercase tracking-wider">
                    Identity
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {/* Full Name */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <User className="w-3 h-3 text-emerald-600" />
                      Full Name
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.fullName)}
                    </p>
                  </div>

                  {/* Designation */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Briefcase className="w-3 h-3 text-teal-600" />
                      Designation
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.designation)}
                    </p>
                  </div>

                  {/* Guardian Name */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-3 h-3 text-blue-600" />
                      Guardian Name
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.guardianName)}
                    </p>
                  </div>

                  {/* Date of Birth */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-indigo-600" />
                      Date of Birth
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {formatDate(selectedAssociate.dob)}
                    </p>
                  </div>

                  {/* Gender */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3 h-3 text-amber-600" />
                      Gender
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.gender)}
                    </p>
                  </div>

                  {/* PAN Number */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        PAN Number
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-900 mt-1 uppercase tracking-wide">
                        {displayValue(selectedAssociate.pan)}
                      </p>
                    </div>
                    {selectedAssociate.pan && selectedAssociate.pan !== "-" && selectedAssociate.pan !== "—" && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.pan, "pan")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                        title="Copy PAN"
                      >
                        {copiedField === "pan" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Aadhaar Number */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        Aadhaar Number
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-900 mt-1 tracking-wider">
                        {displayValue(selectedAssociate.aadharNo)}
                      </p>
                    </div>
                    {selectedAssociate.aadharNo && selectedAssociate.aadharNo !== "-" && selectedAssociate.aadharNo !== "—" && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.aadharNo, "aadhaar")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                        title="Copy Aadhaar"
                      >
                        {copiedField === "aadhaar" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Password */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-amber-600" />
                        Portal Password
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-900 mt-1">
                        {displayValue(selectedAssociate.password || "Not set")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(
                          selectedAssociate.password,
                          "pass"
                        )
                      }
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      title="Copy Password"
                    >
                      {copiedField === "pass" ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {/* Sponsor Detail */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Sponsor Detail
                    </p>
                    <p className="text-sm font-bold text-slate-900 mt-1 break-words">
                      {selectedAssociate.sponsorName || "Company (Direct)"}{" "}
                      <span className="text-xs font-mono font-normal text-slate-400">
                        ({selectedAssociate.sponsorCode || "ROOT"})
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 2: Contact & Address Details */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200/70 p-4 sm:p-5">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Contact & Address
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Communication channels, branch, and residential address
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {/* Mobile */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-emerald-600" />
                        Mobile Number
                      </p>
                      {selectedAssociate.mobileNo ? (
                        <a
                          href={`tel:${selectedAssociate.mobileNo}`}
                          className="text-sm font-bold text-emerald-700 hover:text-emerald-800 hover:underline mt-1 block truncate"
                        >
                          {selectedAssociate.mobileNo}
                        </a>
                      ) : (
                        <p className="text-sm font-bold text-slate-800 mt-1">-</p>
                      )}
                    </div>
                    {selectedAssociate.mobileNo && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.mobileNo, "mobile")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors shrink-0 cursor-pointer"
                        title="Copy Mobile"
                      >
                        {copiedField === "mobile" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Email */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <Mail className="w-3 h-3 text-blue-600" />
                        Email Address
                      </p>
                      {selectedAssociate.email ? (
                        <a
                          href={`mailto:${selectedAssociate.email}`}
                          className="text-sm font-bold text-blue-700 hover:text-blue-800 hover:underline mt-1 block truncate"
                        >
                          {selectedAssociate.email}
                        </a>
                      ) : (
                        <p className="text-sm font-bold text-slate-800 mt-1">-</p>
                      )}
                    </div>
                    {selectedAssociate.email && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.email, "email")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors shrink-0 cursor-pointer"
                        title="Copy Email"
                      >
                        {copiedField === "email" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* Branch */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <Building className="w-3 h-3 text-indigo-600" />
                      Branch
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.branch)}
                    </p>
                  </div>

                  {/* City */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-rose-600" />
                      City
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.city)}
                    </p>
                  </div>

                  {/* Pincode */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Pincode
                    </p>
                    <p className="text-sm font-mono font-bold text-slate-900 mt-1">
                      {displayValue(selectedAssociate.pincode)}
                    </p>
                  </div>

                  {/* Full Address */}
                  <div className="bg-white rounded-xl p-3 border border-slate-200/70 shadow-2xs sm:col-span-2 lg:col-span-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Full Address
                    </p>
                    <p className="text-sm text-slate-900 font-medium mt-1 break-words">
                      {displayValue(selectedAssociate.address)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section 3: Bank Information */}
              <div className="bg-slate-50/70 rounded-2xl border border-slate-200/70 p-4 sm:p-5">
                <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Bank Information
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Settlement and commission disbursement bank account
                      </p>
                    </div>
                  </div>
                  {(!selectedAssociate.bankName || selectedAssociate.bankName === "-" || selectedAssociate.bankName === "—") && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/70 text-[10px] font-bold uppercase tracking-wider">
                      Not Linked
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {/* Bank Name */}
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200/70 shadow-2xs">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Bank Name
                    </p>
                    <p className="text-sm text-slate-900 font-bold mt-1 break-words">
                      {displayValue(selectedAssociate.bankName)}
                    </p>
                  </div>

                  {/* Account Number */}
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        Account Number
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-900 mt-1 tracking-wider">
                        {displayValue(selectedAssociate.accountNo)}
                      </p>
                    </div>
                    {selectedAssociate.accountNo && selectedAssociate.accountNo !== "-" && selectedAssociate.accountNo !== "—" && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.accountNo, "acc")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                        title="Copy Account No"
                      >
                        {copiedField === "acc" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {/* IFSC Code */}
                  <div className="bg-white rounded-xl p-3.5 border border-slate-200/70 shadow-2xs flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                        IFSC Code
                      </p>
                      <p className="text-sm font-mono font-bold text-slate-900 mt-1 uppercase tracking-wide">
                        {displayValue(selectedAssociate.ifsc)}
                      </p>
                    </div>
                    {selectedAssociate.ifsc && selectedAssociate.ifsc !== "-" && selectedAssociate.ifsc !== "—" && (
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedAssociate.ifsc, "ifsc")}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                        title="Copy IFSC"
                      >
                        {copiedField === "ifsc" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="border-t border-slate-200/70 bg-slate-50/70 px-5 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Associate Code:{" "}
                  <strong className="text-slate-800 font-mono">
                    {displayValue(selectedAssociate.associateCode)}
                  </strong>{" "}
                  | Status:{" "}
                  <button
                    type="button"
                    disabled={togglingStatusId === (selectedAssociate.id || selectedAssociate._id)}
                    onClick={() => handleToggleStatus(selectedAssociate)}
                    className={`font-bold underline cursor-pointer transition-colors ${
                      selectedAssociate.status === "Active"
                        ? "text-emerald-700 hover:text-rose-600"
                        : "text-rose-700 hover:text-emerald-600"
                    }`}
                    title="Click to toggle status"
                  >
                    {displayValue(selectedAssociate.status)} (Toggle)
                  </button>
                </span>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedAssociate(null)}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs sm:text-sm font-semibold transition-all shadow-md shadow-slate-900/10 cursor-pointer"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Associate Modal */}
      {editingAssociate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setEditingAssociate(null)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Edit Associate</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Update details for {editingAssociate.associateCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAssociate(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    value={editFormData.fullName}
                    onChange={handleEditChange}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Designation
                  </label>
                  <select
                    name="designation"
                    value={editFormData.designation}
                    onChange={handleEditChange}
                    required
                    disabled={designationsLoading}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">
                      {designationsLoading ? "Loading..." : "Select Designation"}
                    </option>
                    {editFormData.designation &&
                      !dbDesignations.some((d) => d.name === editFormData.designation) && (
                        <option value={editFormData.designation}>
                          {editFormData.designation}
                        </option>
                      )}
                    {dbDesignations.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name} ({Number(d.commissionPercentage || 0).toFixed(2)}%)
                      </option>
                    ))}
                  </select>
                  {designationsError && (
                    <p className="text-[11px] text-rose-600 mt-1">{designationsError}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    name="mobileNo"
                    value={editFormData.mobileNo}
                    onChange={handleEditChange}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={editFormData.email}
                    onChange={handleEditChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Direct PERC (%)
                  </label>
                  <input
                    type="number"
                    value={
                      dbDesignations.find((d) => d.name === editFormData.designation)
                        ?.commissionPercentage ??
                      editFormData.commissionPercentage ??
                      ""
                    }
                    readOnly
                    className="w-full bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-600 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Branch
                  </label>
                  <select
                    name="branch"
                    value={editFormData.branch}
                    onChange={handleEditChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Head Office (Lucknow)">Head Office (Lucknow)</option>
                    <option value="Sultanpur Road Branch">Sultanpur Road Branch</option>
                    <option value="Kisan Path Center">Kisan Path Center</option>
                    <option value="Ayodhya Highway Office">Ayodhya Highway Office</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Status
                  </label>
                  <select
                    name="status"
                    value={editFormData.status}
                    onChange={handleEditChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-sm text-slate-800 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <TargetConfigSection
                associateCode={editingAssociate.associateCode}
                associateType="Direct"
                currentDesignation={editFormData.designation}
                value={editTargetConfig}
                onChange={setEditTargetConfig}
                mode="edit"
              />

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditingAssociate(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-sm font-semibold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {editLoading ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingAssociate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setDeletingAssociate(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-100 p-6 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-lg font-bold text-slate-900">
              Delete Associate
            </h3>

            <p className="text-sm text-slate-600 mt-2">
              Are you sure you want to delete associate{" "}
              <strong className="text-slate-900 font-semibold">
                {deletingAssociate.fullName}
              </strong>{" "}
              (
              <span className="font-mono text-xs font-bold text-emerald-800">
                {deletingAssociate.associateCode}
              </span>
              )? This action cannot be undone.
            </p>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingAssociate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteLoading}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-sm font-semibold shadow-xs transition-all disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{deleteLoading ? "Deleting..." : "Yes, Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




