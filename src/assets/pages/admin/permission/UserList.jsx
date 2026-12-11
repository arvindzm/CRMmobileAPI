import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Users,
  UserPlus,
  ShieldCheck,
  Edit3,
  Trash2,
  Search,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Shield,
  Loader2,
  Copy,
  FileSpreadsheet,
  FileText,
  Printer,
  Check,
  Phone,
  Mail,
  Eye,
  EyeOff,
  KeyRound,
  Calendar,
  Lock,
  Building,
  CreditCard,
  X,
  ExternalLink,
} from "lucide-react";
import api, { API_ORIGIN } from "../../../../services/api";
import PermissionNav from "./PermissionNav";
import { getSessionCredentials } from "../../../../utils/sessionCredentialsStore";

const resolveUploadUrl = (path) => {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
};
import { USER_TYPES } from "./AddUser";

const ROLE_BADGE = {
  admin: "bg-purple-50 text-purple-700 border-purple-200",
  "sub-admin": "bg-indigo-50 text-indigo-700 border-indigo-200",
  manager: "bg-amber-50 text-amber-700 border-amber-200",
  staff: "bg-sky-50 text-sky-700 border-sky-200",
};

export default function UserList() {
  const navigate = useNavigate();
  const location = useLocation();
  const printRef = useRef(null);

  // In-memory-only session credentials state (never persisted to storage)
  const [sessionVisiblePasswords, setSessionVisiblePasswords] = useState({});
  const [copiedCredUserId, setCopiedCredUserId] = useState(null);
  const [newCredBanner, setNewCredBanner] = useState(
    () => location.state?.newCredentials || null
  );
  const [showBannerPassword, setShowBannerPassword] = useState(true);
  const [bannerCopied, setBannerCopied] = useState(false);

  const copySessionCredentials = async (cred, targetKey) => {
    if (!cred?.password) return;
    const credText = `AucTech Office Portal Login Credentials:\nEmployee Name: ${cred.name || ""}\nUser Type: ${cred.userType || ""}\nEmployee Code / Login ID: ${cred.employeeCode || cred.loginId}\nPassword: ${cred.password}`;
    try {
      await navigator.clipboard.writeText(credText);
      if (targetKey === "banner") {
        setBannerCopied(true);
        setTimeout(() => setBannerCopied(false), 2500);
      } else {
        setCopiedCredUserId(targetKey);
        setTimeout(() => setCopiedCredUserId(null), 2500);
      }
    } catch {
      // Clipboard write unavailable
    }
  };

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedUserType, setSelectedUserType] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [feedback, setFeedback] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // View User Details Modal state
  const [viewModal, setViewModal] = useState({
    isOpen: false,
    user: null,
  });

  // Change Password Modal state
  const [passwordModal, setPasswordModal] = useState({
    isOpen: false,
    user: null,
    newPassword: "",
    showPassword: true,
    saving: false,
    feedback: null,
  });

  // Delete Modal state
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    user: null,
    loading: false,
  });

  // Toggle Status loading state per user ID
  const [togglingStatusId, setTogglingStatusId] = useState(null);

  // Fetch Office Users from MongoDB (Strictly excludes Associates and Customers)
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await api.get("/users");
      if (res.data?.success) {
        setUsers(res.data.users || []);
      }
    } catch (err) {
      console.error("Fetch Users Error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to load office users from the database.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Filtered users calculation
  const filteredUsers = useMemo(() => {
    let list = [...users];

    // Filter by User Type
    if (selectedUserType !== "all") {
      list = list.filter((u) => u.userType === selectedUserType);
    }

    // Filter by Status
    if (selectedStatus !== "all") {
      const isActiveFilter = selectedStatus === "active";
      list = list.filter((u) => Boolean(u.isActive) === isActiveFilter);
    }

    // Search query matching
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.loginId?.toLowerCase().includes(q) ||
          u.employeeCode?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.toLowerCase().includes(q) ||
          u.userType?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [users, selectedUserType, selectedStatus, search]);

  // Pagination calculation
  const totalEntries = filteredUsers.length;
  const totalPages = Math.ceil(totalEntries / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalEntries);
  const currentEntries = filteredUsers.slice(startIndex, endIndex);

  // Reset to page 1 on search / filter
  useEffect(() => {
    setCurrentPage(1);
  }, [search, selectedUserType, selectedStatus, pageSize]);

  // Handle Quick Status Toggle
  const handleToggleStatus = async (user) => {
    if (user.loginId === "123654") {
      setFeedback({
        type: "error",
        message: "Cannot deactivate the primary system administrator account.",
      });
      return;
    }

    try {
      setTogglingStatusId(user.id || user._id);
      const res = await api.put(`/users/${user.id || user._id}/status`);
      if (res.data?.success) {
        setUsers((prev) =>
          prev.map((u) =>
            (u.id || u._id) === (user.id || user._id)
              ? { ...u, isActive: res.data.isActive }
              : u
          )
        );
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            `Status for ${user.name} updated to ${res.data.isActive ? "Active" : "Inactive"}.`,
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to update user status. Please try again.",
      });
    } finally {
      setTogglingStatusId(null);
    }
  };

  // Open Change Password Modal
  const openPasswordModal = (user) => {
    setPasswordModal({
      isOpen: true,
      user,
      newPassword: "",
      showPassword: true,
      saving: false,
      feedback: null,
    });
  };

  // Submit Password Change
  const submitPasswordChange = async (e) => {
    e.preventDefault();
    if (!passwordModal.user) return;

    if (!passwordModal.newPassword || passwordModal.newPassword.trim().length < 6) {
      setPasswordModal((p) => ({
        ...p,
        feedback: {
          type: "error",
          message: "New password must be at least 6 characters long.",
        },
      }));
      return;
    }

    try {
      setPasswordModal((p) => ({ ...p, saving: true, feedback: null }));
      const res = await api.put(
        `/users/${passwordModal.user.id || passwordModal.user._id}/change-password`,
        { newPassword: passwordModal.newPassword.trim() }
      );

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            `Password updated for ${passwordModal.user.name}.`,
        });
        setPasswordModal({
          isOpen: false,
          user: null,
          newPassword: "",
          showPassword: true,
          saving: false,
          feedback: null,
        });
      }
    } catch (err) {
      setPasswordModal((p) => ({
        ...p,
        saving: false,
        feedback: {
          type: "error",
          message:
            err.response?.data?.message ||
            "Failed to change password. Please try again.",
        },
      }));
    }
  };

  // Handle Delete Click
  const handleDeleteClick = (user) => {
    if (user.loginId === "123654") {
      setFeedback({
        type: "error",
        message: "Cannot delete the primary system administrator account.",
      });
      return;
    }
    setDeleteModal({ isOpen: true, user, loading: false });
  };

  const confirmDelete = async () => {
    if (!deleteModal.user) return;
    try {
      setDeleteModal((p) => ({ ...p, loading: true }));
      const res = await api.delete(`/users/${deleteModal.user.id || deleteModal.user._id}`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message || `User '${deleteModal.user.name}' deleted.`,
        });
        setDeleteModal({ isOpen: false, user: null, loading: false });
        fetchUsers();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to delete user. Please try again.",
      });
      setDeleteModal((p) => ({ ...p, loading: false }));
    }
  };

  // Export: Copy to Clipboard
  const handleCopy = () => {
    if (!filteredUsers.length) return;
    const header = [
      "SR NO",
      "EMP CODE / LOGIN ID",
      "FULL NAME",
      "USER TYPE",
      "MOBILE NO",
      "EMAIL ID",
      "JOINING DATE",
      "PASSWORD",
      "STATUS",
    ].join("\t");

    const rows = filteredUsers.map((u, i) =>
      [
        i + 1,
        u.employeeCode || u.loginId,
        u.name,
        u.userType || u.role?.toUpperCase(),
        u.phone || "-",
        u.email || "-",
        u.joiningDate || "-",
        "••••••••",
        u.isActive ? "ACTIVE" : "INACTIVE",
      ].join("\t")
    );
    const text = [header, ...rows].join("\n");
    navigator.clipboard.writeText(text);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  // Export: CSV
  const handleExportCSV = () => {
    if (!filteredUsers.length) return;
    const header = [
      "SR NO",
      "EMP CODE / LOGIN ID",
      "FULL NAME",
      "USER TYPE",
      "MOBILE NO",
      "EMAIL ID",
      "JOINING DATE",
      "PASSWORD",
      "STATUS",
    ];
    const rows = filteredUsers.map((u, i) => [
      i + 1,
      `"${u.employeeCode || u.loginId}"`,
      `"${u.name.replace(/"/g, '""')}"`,
      `"${u.userType || u.role?.toUpperCase()}"`,
      `"${u.phone || ""}"`,
      `"${u.email || ""}"`,
      `"${u.joiningDate || ""}"`,
      `"••••••••"`,
      `"${u.isActive ? "ACTIVE" : "INACTIVE"}"`,
    ]);
    const csvContent =
      "data:text/csv;charset=utf-8," +
      [header.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `office_users_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export: Excel (.xls HTML table)
  const handleExportExcel = () => {
    if (!filteredUsers.length) return;
    let tableHtml = `<table border="1"><thead><tr>
      <th>SR NO</th><th>EMP CODE / LOGIN ID</th><th>FULL NAME</th><th>USER TYPE</th><th>MOBILE NO</th><th>EMAIL ID</th><th>JOINING DATE</th><th>PASSWORD</th><th>STATUS</th>
    </tr></thead><tbody>`;
    filteredUsers.forEach((u, i) => {
      tableHtml += `<tr>
        <td>${i + 1}</td>
        <td>${u.employeeCode || u.loginId}</td>
        <td>${u.name}</td>
        <td>${u.userType || u.role?.toUpperCase()}</td>
        <td>${u.phone || "-"}</td>
        <td>${u.email || "-"}</td>
        <td>${u.joiningDate || "-"}</td>
        <td>••••••••</td>
        <td>${u.isActive ? "ACTIVE" : "INACTIVE"}</td>
      </tr>`;
    });
    tableHtml += `</tbody></table>`;
    const blob = new Blob([tableHtml], {
      type: "application/vnd.ms-excel;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `office_users_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Export: Print
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Submodule Navigation */}
      <PermissionNav />

      {/* Top Title & Header Actions (Hidden during print) */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Users className="text-[#5A0000]" size={28} />
            Office User List
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Database records of all registered office staff, managers, and system users. (Direct and Level Associates & Customers managed separately).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/permission/set-permission"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
          >
            <ShieldCheck size={14} className="text-[#5A0000]" />
            Set Permissions
          </Link>

          <Link
            to="/admin/permission/add-user"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-bold shadow-md shadow-[#5A0000]/25 transition-all cursor-pointer"
          >
            <UserPlus size={14} />
            Add User
          </Link>
        </div>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`print:hidden p-4 rounded-xl flex items-start gap-3 text-xs sm:text-sm font-semibold transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
              : "bg-rose-50 text-rose-800 border border-rose-200/80"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2
              size={18}
              className="text-emerald-600 shrink-0 mt-0.5"
            />
          ) : (
            <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Newly Created User Session Credentials Banner (In-memory only) */}
      {newCredBanner && (
        <div className="print:hidden bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <div>
                <h2 className="text-sm font-black text-emerald-950">
                  Generated Login Credentials — {newCredBanner.name || newCredBanner.employeeCode}
                </h2>
                <p className="text-[11px] text-emerald-800 font-medium">
                  Available only during this browser session. Passwords remain bcrypt-hashed in MongoDB.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNewCredBanner(null)}
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              title="Dismiss"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 bg-white rounded-xl p-3 border border-emerald-200/80 text-xs">
            <div>
              <span className="text-slate-500 font-bold mr-1.5">Login ID:</span>
              <span className="font-mono font-black text-[#5A0000]">
                {newCredBanner.employeeCode || newCredBanner.loginId}
              </span>
            </div>
            <span className="text-slate-300">|</span>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-bold">Password:</span>
              <span className="font-mono font-black text-emerald-700">
                {showBannerPassword ? newCredBanner.password : "••••••••"}
              </span>
              <button
                type="button"
                onClick={() => setShowBannerPassword((p) => !p)}
                className="p-1 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
                title={showBannerPassword ? "Hide password" : "Show password"}
              >
                {showBannerPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => copySessionCredentials(newCredBanner, "banner")}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {bannerCopied ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-600">Credentials Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={13} className="text-slate-500" />
                  <span>Copy Credentials</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        {/* DataTables Action Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
          {/* Export Buttons Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Copy table to clipboard"
            >
              {copySuccess ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-600">Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={13} className="text-slate-500" />
                  Copy
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Export as CSV"
            >
              <FileText size={13} className="text-slate-500" />
              CSV
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Export as Excel"
            >
              <FileSpreadsheet size={13} className="text-emerald-600" />
              Excel
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Print Table"
            >
              <Printer size={13} className="text-slate-500" />
              Print
            </button>

            <button
              type="button"
              onClick={fetchUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Reload from MongoDB"
            >
              <RotateCcw size={13} className="text-slate-500" />
              Refresh
            </button>
          </div>

          {/* Filter Dropdowns & Search */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* User Type Filter (11 options) */}
            <select
              value={selectedUserType}
              onChange={(e) => setSelectedUserType(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/15 focus:border-[#5A0000] bg-white cursor-pointer"
            >
              <option value="all">All User Types ({users.length})</option>
              {USER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/15 focus:border-[#5A0000] bg-white cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            {/* Search Input */}
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                <Search size={14} />
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by code, name, mobile..."
                className="w-full sm:w-60 pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-[#5A0000]/15 focus:border-[#5A0000] transition-all bg-white"
              />
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div ref={printRef} className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] sm:text-xs font-black text-slate-700 uppercase tracking-wider">
                <th className="py-3 px-3.5 w-12 text-center">S.No.</th>
                <th className="py-3 px-3.5">EMP CODE / LOGIN ID</th>
                <th className="py-3 px-3.5">FULL NAME</th>
                <th className="py-3 px-3.5">USER TYPE</th>
                <th className="py-3 px-3.5">MOBILE NO</th>
                <th className="py-3 px-3.5">EMAIL ID</th>
                <th className="py-3 px-3.5">JOINING DATE</th>
                <th className="py-3 px-3.5">PASSWORD</th>
                <th className="py-3 px-3.5 text-center">STATUS</th>
                <th className="py-3 px-3.5 text-center print:hidden w-44">
                  ACTIONS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2
                        className="animate-spin text-[#5A0000]"
                        size={26}
                      />
                      <span className="text-xs font-semibold">
                        Loading office users from MongoDB...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : currentEntries.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="py-12 text-center text-xs font-bold text-slate-400 uppercase tracking-wider"
                  >
                    No office users found matching the filter
                  </td>
                </tr>
              ) : (
                currentEntries.map((user, idx) => {
                  const srNo = startIndex + idx + 1;
                  const isTogglingThis =
                    togglingStatusId === (user.id || user._id);

                  return (
                    <tr
                      key={user.id || user._id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      {/* 1. S.No. */}
                      <td className="py-3 px-3.5 text-center font-bold text-slate-500">
                        {srNo}
                      </td>

                      {/* 2. Employee Code / Login ID */}
                      <td className="py-3 px-3.5">
                        <span className="font-mono text-xs font-black text-[#6B1D2F] bg-[#6B1D2F]/5 px-2 py-0.5 rounded border border-[#6B1D2F]/15">
                          {user.employeeCode || user.loginId}
                        </span>
                      </td>

                      {/* 3. Full Name with photo */}
                      <td className="py-3 px-3.5">
                        <div className="flex items-center gap-2.5">
                          {user.identity?.photo ? (
                            <img
                              src={resolveUploadUrl(user.identity.photo)}
                              alt={user.name}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                if (e.currentTarget.nextSibling) {
                                  e.currentTarget.nextSibling.style.display = "flex";
                                }
                              }}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : null}
                          <div
                            style={{ display: user.identity?.photo ? "none" : "flex" }}
                            className="w-8 h-8 rounded-full bg-[#6B1D2F]/10 text-[#6B1D2F] font-black text-xs items-center justify-center shrink-0"
                          >
                            {(user.name || "U").charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-extrabold text-slate-900">
                              {user.name}
                            </div>
                            {user.qualification && (
                              <div className="text-[10px] text-slate-400">
                                {user.qualification}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 4. User Type */}
                      <td className="py-3 px-3.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {user.userType || user.role}
                        </span>
                      </td>

                      {/* 5. Mobile No */}
                      <td className="py-3 px-3.5 font-medium text-slate-700">
                        {user.phone ? (
                          <div className="flex items-center gap-1.5">
                            <Phone size={12} className="text-slate-400 shrink-0" />
                            <span>{user.phone}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>

                      {/* 6. Email ID */}
                      <td className="py-3 px-3.5 text-slate-600">
                        {user.email ? (
                          <div className="flex items-center gap-1.5">
                            <Mail size={12} className="text-slate-400 shrink-0" />
                            <span className="truncate max-w-[170px]">{user.email}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>

                      {/* 7. Joining Date */}
                      <td className="py-3 px-3.5 font-medium text-slate-700 whitespace-nowrap">
                        {user.joiningDate ? (
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <Calendar size={12} className="text-slate-400 shrink-0" />
                            <span>{user.joiningDate}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">-</span>
                        )}
                      </td>

                      {/* 8. Password (Masked; session-created users show generated password in-memory only) */}
                      <td className="py-3 px-3.5">
                        {(() => {
                          const uid = user.id || user._id;
                          const sessionCred = getSessionCredentials(uid);
                          const isVisible = Boolean(sessionVisiblePasswords[uid]);
                          return (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-slate-600 tracking-wider">
                                {sessionCred && isVisible
                                  ? sessionCred.password
                                  : "••••••••"}
                              </span>
                              {sessionCred && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSessionVisiblePasswords((prev) => ({
                                        ...prev,
                                        [uid]: !prev[uid],
                                      }))
                                    }
                                    className="p-1 rounded text-slate-400 hover:text-[#5A0000] hover:bg-slate-100 transition-colors cursor-pointer"
                                    title={
                                      isVisible
                                        ? "Hide generated password"
                                        : "Show generated password (current session only)"
                                    }
                                  >
                                    {isVisible ? (
                                      <EyeOff size={13} />
                                    ) : (
                                      <Eye size={13} />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copySessionCredentials(sessionCred, uid)
                                    }
                                    className="p-1 rounded text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                                    title="Copy generated credentials"
                                  >
                                    {copiedCredUserId === uid ? (
                                      <Check size={13} className="text-emerald-600" />
                                    ) : (
                                      <Copy size={13} />
                                    )}
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => openPasswordModal(user)}
                                className="p-1 rounded text-slate-400 hover:text-[#5A0000] hover:bg-slate-100 transition-colors cursor-pointer"
                                title="Change password"
                              >
                                <KeyRound size={13} />
                              </button>
                            </div>
                          );
                        })()}
                      </td>

                      {/* 9. Status (Active/Inactive toggle) */}
                      <td className="py-3 px-3.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(user)}
                          disabled={isTogglingThis || user.loginId === "123654"}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                            user.isActive
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                          }`}
                          title={
                            user.loginId === "123654"
                              ? "Primary Admin cannot be deactivated"
                              : "Click to toggle status"
                          }
                        >
                          {isTogglingThis ? (
                            <Loader2 size={10} className="animate-spin" />
                          ) : (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                user.isActive ? "bg-emerald-600" : "bg-rose-600"
                              }`}
                            />
                          )}
                          <span>{user.isActive ? "Active" : "Inactive"}</span>
                        </button>
                      </td>

                      {/* 10. Actions: View, Edit, Change Password, Delete */}
                      <td className="py-3 px-3.5 text-center print:hidden">
                        <div className="flex items-center justify-center gap-1">
                          {/* View button */}
                          <button
                            type="button"
                            onClick={() =>
                              setViewModal({ isOpen: true, user })
                            }
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-700 transition-all cursor-pointer"
                            title="View Full Profile"
                          >
                            <Eye size={13} />
                          </button>

                          {/* Edit button */}
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/admin/permission/add-user?edit=${user.id || user._id}`
                              )
                            }
                            className="p-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 active:scale-95 text-sky-700 transition-all cursor-pointer"
                            title="Edit User"
                          >
                            <Edit3 size={13} />
                          </button>

                          {/* Change Password button */}
                          <button
                            type="button"
                            onClick={() => openPasswordModal(user)}
                            className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 active:scale-95 text-amber-700 transition-all cursor-pointer"
                            title="Change Password"
                          >
                            <Lock size={13} />
                          </button>

                          {/* Set Permission button */}
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/admin/permission/set-permission?user=${user.id || user._id}`
                              )
                            }
                            className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 active:scale-95 text-emerald-700 transition-all cursor-pointer"
                            title="Set Permissions"
                          >
                            <ShieldCheck size={13} />
                          </button>

                          {/* Delete button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(user)}
                            disabled={user.loginId === "123654"}
                            className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 active:scale-95 text-rose-700 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            title={
                              user.loginId === "123654"
                                ? "Primary Admin cannot be deleted"
                                : "Delete User"
                            }
                          >
                            <Trash2 size={13} />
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

        {/* DataTables Bottom Pagination & Counter */}
        <div className="p-4 sm:p-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-bold text-slate-500 print:hidden">
          <div>
            {totalEntries > 0 ? (
              <span>
                Showing {startIndex + 1} to {endIndex} of {totalEntries} entries
              </span>
            ) : (
              <span>Showing 0 to 0 of 0 entries</span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Previous
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setCurrentPage(num)}
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg font-black text-xs transition-colors cursor-pointer ${
                  currentPage === num
                    ? "bg-[#5A0000] text-white shadow-xs"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {num}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* VIEW USER DETAILS MODAL */}
      {viewModal.isOpen && viewModal.user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="sticky top-0 bg-[#6B1D2F] px-6 py-4 flex items-center justify-between text-white z-10">
              <div className="flex items-center gap-3">
                {viewModal.user.identity?.photo ? (
                  <img
                    src={resolveUploadUrl(viewModal.user.identity.photo)}
                    alt={viewModal.user.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-white/50 shadow-sm"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-white/20 text-white font-black text-lg flex items-center justify-center">
                    {(viewModal.user.name || "U").charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h3 className="text-base font-extrabold tracking-wide">
                    {viewModal.user.name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-white/80">
                    <span className="font-mono font-bold bg-white/15 px-1.5 py-0.2 rounded">
                      {viewModal.user.employeeCode || viewModal.user.loginId}
                    </span>
                    <span>•</span>
                    <span>{viewModal.user.userType || viewModal.user.role}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewModal({ isOpen: false, user: null })}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6 text-xs text-slate-700">
              {/* Section 1: Personal Information */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3">
                  Personal Information
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Joining Date
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.joiningDate || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Date of Birth
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.dob || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Qualification
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.qualification || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Mobile Number
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.phone || "Not Provided"}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Email Address
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.email || "Not Provided"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 2: Bank Details */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Building size={13} className="text-[#B4832C]" />
                  Bank Details
                </h4>
                <div className="grid grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Bank Name
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.bankDetails?.bankName || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Account Number
                    </span>
                    <span className="font-semibold text-slate-800 font-mono">
                      {viewModal.user.bankDetails?.accountNumber ||
                        "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      IFSC Code
                    </span>
                    <span className="font-semibold text-slate-800 font-mono uppercase">
                      {viewModal.user.bankDetails?.ifscCode || "Not Provided"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 3: Emergency Contact */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <Phone size={13} className="text-[#B4832C]" />
                  Emergency Contact
                </h4>
                <div className="grid grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Contact Person
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.emergencyContact?.contactPerson ||
                        "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Contact Number
                    </span>
                    <span className="font-semibold text-slate-800 font-mono">
                      {viewModal.user.emergencyContact?.contactNo ||
                        "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Blood Group
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.emergencyContact?.bloodGroup ||
                        "Not Provided"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Section 4: Identity & Document Scans */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                  <CreditCard size={13} className="text-[#B4832C]" />
                  Identity & Scans
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Document Type
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.identity?.documentType || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Document Number
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.identity?.documentNo || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      Expiry Date
                    </span>
                    <span className="font-semibold text-slate-800">
                      {viewModal.user.identity?.expiryDate || "Not Provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold block">
                      PAN Number
                    </span>
                    <span className="font-semibold text-slate-800 uppercase font-mono">
                      {viewModal.user.identity?.panNo || "Not Provided"}
                    </span>
                  </div>
                </div>

                {/* Profile Photo Large Preview if uploaded */}
                {viewModal.user.identity?.photo && (
                  <div className="mt-3 p-4 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={resolveUploadUrl(viewModal.user.identity.photo)}
                        alt={viewModal.user.name}
                        className="w-28 h-28 rounded-xl object-cover border-2 border-slate-200 shadow-sm bg-white"
                      />
                      <div>
                        <span className="text-xs font-extrabold text-slate-800 block">
                          User Profile Photo
                        </span>
                        <span className="text-[11px] text-slate-500 block mt-0.5">
                          {viewModal.user.name} ({viewModal.user.employeeCode || viewModal.user.loginId})
                        </span>
                      </div>
                    </div>
                    <a
                      href={resolveUploadUrl(viewModal.user.identity.photo)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#6B1D2F] hover:underline"
                    >
                      <span>Open Full Image</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                )}

                {/* Scanned Document Preview Link if uploaded */}
                {viewModal.user.identity?.documentScan && (
                  <div className="mt-3 p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold">
                      <FileText size={15} className="text-emerald-600" />
                      <span>Uploaded Identity Document Scan</span>
                    </div>
                    <a
                      href={resolveUploadUrl(viewModal.user.identity.documentScan)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 underline"
                    >
                      <span>Open Document</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/admin/permission/add-user?edit=${viewModal.user.id || viewModal.user._id}`
                  )
                }
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Edit3 size={13} />
                Edit User
              </button>
              <button
                type="button"
                onClick={() => setViewModal({ isOpen: false, user: null })}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHANGE PASSWORD MODAL */}
      {passwordModal.isOpen && passwordModal.user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150 space-y-5">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    Change Password
                  </h3>
                  <p className="text-xs text-slate-500">
                    For {passwordModal.user.name} (
                    {passwordModal.user.employeeCode ||
                      passwordModal.user.loginId}
                    )
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPasswordModal({
                    isOpen: false,
                    user: null,
                    newPassword: "",
                    showPassword: true,
                    saving: false,
                    feedback: null,
                  })
                }
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {passwordModal.feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
                  passwordModal.feedback.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-800 border border-rose-200"
                }`}
              >
                <AlertCircle size={15} />
                <span>{passwordModal.feedback.message}</span>
              </div>
            )}

            <form onSubmit={submitPasswordChange} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  New Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={passwordModal.showPassword ? "text" : "password"}
                    value={passwordModal.newPassword}
                    onChange={(e) =>
                      setPasswordModal((p) => ({
                        ...p,
                        newPassword: e.target.value,
                      }))
                    }
                    placeholder="Enter at least 6 characters"
                    required
                    minLength={6}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] bg-white transition-all pr-10"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPasswordModal((p) => ({
                        ...p,
                        showPassword: !p.showPassword,
                      }))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {passwordModal.showPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  The password is encrypted with bcrypt cost 12. The employee must use this password on their next login.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setPasswordModal({
                      isOpen: false,
                      user: null,
                      newPassword: "",
                      showPassword: true,
                      saving: false,
                      feedback: null,
                    })
                  }
                  disabled={passwordModal.saving}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={passwordModal.saving}
                  className="px-5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-bold shadow-md shadow-[#5A0000]/25 transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  {passwordModal.saving ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      Updating...
                    </>
                  ) : (
                    "Save New Password"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 size={20} />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900">
                  Delete Office User Account
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to permanently delete user{" "}
                  <strong className="text-slate-800">
                    "{deleteModal.user?.name}" (
                    {deleteModal.user?.employeeCode ||
                      deleteModal.user?.loginId}
                    )
                  </strong>{" "}
                  from the database? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() =>
                  setDeleteModal({ isOpen: false, user: null, loading: false })
                }
                disabled={deleteModal.loading}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleteModal.loading}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-600/20 transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                {deleteModal.loading ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete User"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
