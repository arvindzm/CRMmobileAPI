import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Filter,
  BookOpen,
  Search,
  Calendar,
  Phone,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  UserPlus,
  RefreshCw,
  X,
  Check,
  AlertCircle,
  FileSpreadsheet,
  Printer,
  Copy,
} from "lucide-react";
import api from "../../../../services/api";

export default function CustomerList() {
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      return {};
    }
  })();

  const isAdmin = currentUser.role === "admin";
  // Filter form state (Top card)
  const [filters, setFilters] = useState({
    loginId: "",
    customerName: "",
    associateId: "",
    associateName: "",
    fromDate: "",
    toDate: "",
  });

  // Table directory state
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [copiedKey, setCopiedKey] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Edit Modal State
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    mobileNo: "",
    email: "",
    pan: "",
    relation: "",
    relationName: "",
    address: "",
    status: "Active",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 3500);
  };

  const handleCopyValue = (value, key, label) => {
    if (!value || value === "—") return;
    navigator.clipboard
      ?.writeText(String(value))
      .then(() => {
        setCopiedKey(key);
        showToast(`${label} copied: ${value}`);
        setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? "" : prev));
        }, 1800);
      })
      .catch(() => showToast(`Unable to copy ${label}.`));
  };

  // Fetch customers from backend
  const fetchCustomers = async (searchParams = filters) => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (searchParams.loginId) query.append("loginId", searchParams.loginId);
      if (searchParams.customerName) query.append("customerName", searchParams.customerName);
      if (searchParams.associateId) query.append("associateId", searchParams.associateId);
      if (searchParams.associateName) query.append("associateName", searchParams.associateName);
      if (searchParams.fromDate) query.append("fromDate", searchParams.fromDate);
      if (searchParams.toDate) query.append("toDate", searchParams.toDate);

      const res = await api.get(`/customers?${query.toString()}`);
      if (res.data?.success && Array.isArray(res.data.customers)) {
        setCustomers(res.data.customers);
      } else {
        setCustomers([]);
      }
    } catch (err) {
      console.error("Error fetching customers:", err);
      showToast("Failed to load customer list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchCustomers(filters);
  };

  const handleFilterReset = () => {
    const cleared = {
      loginId: "",
      customerName: "",
      associateId: "",
      associateName: "",
      fromDate: "",
      toDate: "",
    };
    setFilters(cleared);
    setCurrentPage(1);
    fetchCustomers(cleared);
  };

  // Table Search Filter
  const filteredCustomers = useMemo(() => {
    if (!tableSearch.trim()) return customers;
    const q = tableSearch.toLowerCase().trim();
    return customers.filter((c) => {
      const id = (c.customerCode || "").toLowerCase();
      const name = `${c.firstName || ""} ${c.lastName || ""}`.toLowerCase();
      const aCode = (c.associateCode || "").toLowerCase();
      const aName = (c.associateName || "").toLowerCase();
      const mobile = (c.mobileNo || "").toLowerCase();
      const email = (c.email || "").toLowerCase();
      const pan = (c.pan || "").toLowerCase();
      return (
        id.includes(q) ||
        name.includes(q) ||
        aCode.includes(q) ||
        aName.includes(q) ||
        mobile.includes(q) ||
        email.includes(q) ||
        pan.includes(q)
      );
    });
  }, [customers, tableSearch]);

  // Pagination
  const totalEntries = filteredCustomers.length;
  const totalPages = Math.ceil(totalEntries / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentCustomers = filteredCustomers.slice(startIndex, startIndex + itemsPerPage);

  const togglePasswordVisibility = (id) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Format date helper: 16/10/2026
  const formatDate = (dateVal) => {
    if (!dateVal) return "—";
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "—";
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Export & Action Tools
  const handleCopy = () => {
    if (!filteredCustomers.length) {
      showToast("No data to copy.");
      return;
    }
    const headers = [
      "S NO.",
      "CUSTOMER ID",
      "CUSTOMER NAME",
      "PASSWORD",
      "ASSOCIATE ID",
      "ASSOCIATE NAME",
      "JOINING DATE",
      "MOBILE NUMBER",
      "EMAIL",
      "PAN",
    ];
    const rows = filteredCustomers.map((c, idx) => [
      idx + 1,
      c.customerCode || "—",
      `${c.firstName || ""} ${c.lastName || ""}`.trim() || "—",
      c.password || "—",
      c.associateCode || "—",
      c.associateName || "—",
      formatDate(c.createdAt),
      c.mobileNo || "—",
      c.email || "—",
      c.pan || "—",
    ]);
    const tsv = [headers.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(tsv);
    showToast("Customer table copied to clipboard!");
  };

  const handleExportCSV = () => {
    if (!filteredCustomers.length) {
      showToast("No data to export.");
      return;
    }
    const headers = [
      "S NO.",
      "CUSTOMER ID",
      "CUSTOMER NAME",
      "PASSWORD",
      "ASSOCIATE ID",
      "ASSOCIATE NAME",
      "JOINING DATE",
      "MOBILE NUMBER",
      "EMAIL",
      "PAN",
    ];
    const rows = filteredCustomers.map((c, idx) => [
      idx + 1,
      `"${c.customerCode || ""}"`,
      `"${(c.firstName || "" + " " + (c.lastName || "")).trim()}"`,
      `"${c.password || ""}"`,
      `"${c.associateCode || ""}"`,
      `"${c.associateName || ""}"`,
      `"${formatDate(c.createdAt)}"`,
      `"${c.mobileNo || ""}"`,
      `"${c.email || ""}"`,
      `"${c.pan || ""}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `customer_directory_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("CSV file exported successfully!");
  };

  const handleExportExcel = () => {
    handleExportCSV();
  };

  const handlePrint = () => {
    window.print();
  };

  // Delete Customer
  const handleDeleteCustomer = async (id, code) => {
    if (!window.confirm(`Are you sure you want to delete customer ${code || id}?`)) return;
    try {
      const res = await api.delete(`/customers/${id}`);
      if (res.data?.success) {
        showToast("Customer deleted successfully.");
        setCustomers((prev) => prev.filter((c) => c._id !== id));
      } else {
        showToast(res.data?.message || "Failed to delete customer.");
      }
    } catch (err) {
      console.error("Delete customer error:", err);
      showToast(err.response?.data?.message || "Failed to delete customer.");
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (customer) => {
    setEditingCustomer(customer);
    setEditForm({
      firstName: customer.firstName || "",
      lastName: customer.lastName || "",
      mobileNo: customer.mobileNo || "",
      email: customer.email || "",
      pan: customer.pan || "",
      relation: customer.relation || "",
      relationName: customer.relationName || "",
      address: customer.address || "",
      status: customer.status || "Active",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingCustomer) return;
    try {
      setSavingEdit(true);
      const res = await api.put(`/customers/${editingCustomer._id}`, editForm);
      if (res.data?.success) {
        showToast("Customer updated successfully!");
        setCustomers((prev) =>
          prev.map((c) => (c._id === editingCustomer._id ? { ...c, ...res.data.customer } : c))
        );
        setEditingCustomer(null);
      } else {
        showToast(res.data?.message || "Failed to update customer.");
      }
    } catch (err) {
      console.error("Update error:", err);
      showToast(err.response?.data?.message || "Failed to update customer.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 font-sans antialiased text-slate-800">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-5 py-3 rounded-lg shadow-xl text-sm font-medium flex items-center gap-2 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customer Management
          </h1>
        </div>
        <Link
          to="/admin/customer/registration"
          className="inline-flex items-center gap-2 bg-[#580816] hover:bg-[#430611] text-white px-5 py-2.5 rounded-lg text-sm font-semibold shadow transition duration-150 self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>New Customer Registration</span>
        </Link>
      </div>

      {/* SECTION 1: SEARCH & FILTER CARD */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Maroon Header Banner */}
        <div className="bg-[#580816] px-5 py-3.5 flex items-center gap-2 text-white">
          <Filter className="w-5 h-5 fill-white text-white" />
          <h2 className="font-semibold text-base tracking-wide">Search &amp; Filter</h2>
        </div>

        {/* Filter Inputs Grid */}
        <form onSubmit={handleFilterSubmit} className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Customer LoginId */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Customer LoginId
              </label>
              <input
                type="text"
                name="loginId"
                value={filters.loginId}
                onChange={handleFilterChange}
                placeholder="Enter LoginID"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Customer Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Customer Name
              </label>
              <input
                type="text"
                name="customerName"
                value={filters.customerName}
                onChange={handleFilterChange}
                placeholder="Enter Name"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Associate Id */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Associate Id
              </label>
              <input
                type="text"
                name="associateId"
                value={filters.associateId}
                onChange={handleFilterChange}
                placeholder="Enter Associate ID"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Associate Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Associate Name
              </label>
              <input
                type="text"
                name="associateName"
                value={filters.associateName}
                onChange={handleFilterChange}
                placeholder="Enter Name"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Joining From Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Joining From Date
              </label>
              <input
                type="date"
                name="fromDate"
                value={filters.fromDate}
                onChange={handleFilterChange}
                placeholder="dd/mm/yyyy"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Joining To Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Joining To Date
              </label>
              <input
                type="date"
                name="toDate"
                value={filters.toDate}
                onChange={handleFilterChange}
                placeholder="dd/mm/yyyy"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 focus:border-[#580816] transition"
              />
            </div>

            {/* Action Buttons */}
            <div className="lg:col-span-2 flex items-end justify-start md:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleFilterReset}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition shadow-sm"
              >
                Reset
              </button>
              <button
                type="submit"
                className="bg-[#580816] hover:bg-[#430611] text-white px-6 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 shadow-sm transition"
              >
                <Search className="w-4 h-4" />
                <span>Search Customers</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* SECTION 2: CUSTOMER DIRECTORY CARD */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Mustard Gold Header Banner */}
        <div className="bg-[#b88a38] px-5 py-3.5 flex items-center gap-2 text-white">
          <BookOpen className="w-5 h-5" />
          <h2 className="font-semibold text-base tracking-wide">Customer Directory</h2>
        </div>

        {/* Directory Toolbar */}
        <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100">
          {/* Export / Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopy}
              type="button"
              className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md shadow-sm transition"
            >
              Copy
            </button>
            <button
              onClick={handleExportCSV}
              type="button"
              className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md shadow-sm transition"
            >
              CSV
            </button>
            <button
              onClick={handleExportExcel}
              type="button"
              className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md shadow-sm transition"
            >
              Excel
            </button>
            <button
              onClick={handlePrint}
              type="button"
              className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-md shadow-sm transition"
            >
              Print
            </button>
          </div>

          {/* Table Search Input */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <label className="text-xs font-semibold text-slate-600">Search:</label>
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder=""
              className="w-48 sm:w-60 px-3 py-1.5 border border-slate-300 rounded text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816] focus:border-[#580816] transition"
            />
          </div>
        </div>

        {/* Compact Directory Table (No horizontal scroller on desktop) */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse table-auto">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 px-2 text-center w-9">S No.</th>
                <th className="py-2.5 px-2.5">Customer &amp; ID</th>
                <th className="py-2.5 px-2.5">Password</th>
                <th className="py-2.5 px-2.5">Associate</th>
                <th className="py-2.5 px-2.5">Contact</th>
                <th className="py-2.5 px-2.5">Joined &amp; PAN</th>
                {isAdmin && <th className="py-2.5 px-2 text-center w-16">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
              {loading ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#580816]" />
                    <span className="text-xs uppercase font-medium tracking-wide">Loading customer directory...</span>
                  </td>
                </tr>
              ) : currentCustomers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="py-10 text-center text-slate-400">
                    No customer records found.
                  </td>
                </tr>
              ) : (
                currentCustomers.map((cust, idx) => {
                  const sNo = startIndex + idx + 1;
                  const fullName = `${cust.firstName || ""} ${cust.lastName || ""}`.trim() || "—";
                  const isPwVisible = !!visiblePasswords[cust._id];

                  return (
                    <tr
                      key={cust._id}
                      className="hover:bg-slate-50/80 transition-colors duration-100 align-middle"
                    >
                      {/* S NO. */}
                      <td className="py-2.5 px-2 text-center text-xs text-slate-600 font-semibold">
                        {sNo}
                      </td>

                      {/* CUSTOMER NAME & CLICKABLE COPY ID */}
                      <td className="py-2.5 px-2.5">
                        <div className="min-w-0 leading-tight">
                          <p
                            className="font-bold text-slate-900 text-xs sm:text-[13px] capitalize truncate max-w-[160px]"
                            title={fullName}
                          >
                            {fullName}
                          </p>
                          {cust.customerCode ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyValue(
                                  cust.customerCode,
                                  `cid-${cust._id}`,
                                  "Customer ID"
                                )
                              }
                              title="Click to copy Customer ID"
                              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono text-[11px] font-bold transition-colors cursor-pointer"
                            >
                              <span>{cust.customerCode}</span>
                              {copiedKey === `cid-${cust._id}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3 text-emerald-600/75" />
                              )}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </div>
                      </td>

                      {/* PASSWORD: CLICK TO VIEW + COPY */}
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        {cust.password ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => togglePasswordVisibility(cust._id)}
                              title={isPwVisible ? "Click to hide password" : "Click to view password"}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-mono text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <span>{isPwVisible ? cust.password : "••••••"}</span>
                              {isPwVisible ? (
                                <EyeOff className="w-3 h-3 text-slate-500" />
                              ) : (
                                <Eye className="w-3 h-3 text-slate-500" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyValue(
                                  cust.password,
                                  `pw-${cust._id}`,
                                  "Password"
                                )
                              }
                              title="Copy Password"
                              className="p-1 rounded border border-slate-200 bg-white hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer"
                            >
                              {copiedKey === `pw-${cust._id}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      {/* ASSOCIATE NAME & CLICKABLE COPY ID */}
                      <td className="py-2.5 px-2.5">
                        <div className="min-w-0 leading-tight">
                          <p
                            className="font-semibold text-slate-800 text-xs truncate max-w-[140px]"
                            title={cust.associateName || "—"}
                          >
                            {cust.associateName || "—"}
                          </p>
                          {cust.associateCode && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyValue(
                                  cust.associateCode,
                                  `aid-${cust._id}`,
                                  "Associate ID"
                                )
                              }
                              title="Click to copy Associate ID"
                              className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200 font-mono text-[10px] font-semibold transition-colors cursor-pointer"
                            >
                              <span>{cust.associateCode}</span>
                              {copiedKey === `aid-${cust._id}` ? (
                                <Check className="w-2.5 h-2.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-2.5 h-2.5 text-slate-500" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* CONTACT: MOBILE & EMAIL */}
                      <td className="py-2.5 px-2.5">
                        <div className="min-w-0 leading-tight space-y-0.5">
                          <div className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 whitespace-nowrap">
                            <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>{cust.mobileNo || "—"}</span>
                          </div>
                          <p
                            className="text-[11px] text-slate-500 truncate max-w-[165px]"
                            title={cust.email || "—"}
                          >
                            {cust.email || "—"}
                          </p>
                        </div>
                      </td>

                      {/* JOINING DATE & PAN */}
                      <td className="py-2.5 px-2.5 whitespace-nowrap">
                        <div className="leading-tight space-y-1">
                          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{formatDate(cust.createdAt)}</span>
                          </div>
                          <div>
                            {cust.pan ? (
                              <span className="inline-block px-1.5 py-0.5 text-[10px] font-mono font-semibold text-slate-700 border border-slate-200 rounded bg-slate-50 tracking-wider">
                                {cust.pan}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[11px]">—</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* ACTION - ADMIN ONLY */}
                      {isAdmin && (
                        <td className="py-2.5 px-2 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1">
                            {/* Edit button (Cyan/Teal) */}
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(cust)}
                              className="text-teal-600 hover:text-teal-800 p-1 hover:bg-teal-50 rounded transition cursor-pointer"
                              title="Edit Customer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete button (Rose/Red) */}
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomer(cust._id, cust.customerCode)}
                              className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded transition cursor-pointer"
                              title="Delete Customer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Directory Footer with Pagination */}
        <div className="p-4 border-t border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Showing {totalEntries > 0 ? startIndex + 1 : 0} to{" "}
              {Math.min(startIndex + itemsPerPage, totalEntries)} of {totalEntries} entries
            </div>

            <div className="inline-flex items-center gap-1 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-slate-200 rounded text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setCurrentPage(pg)}
                  className={`px-3 py-1 rounded text-xs font-semibold transition ${
                    currentPage === pg
                      ? "bg-[#580816] text-white"
                      : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {pg}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className="px-3 py-1 border border-slate-200 rounded text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* EDIT CUSTOMER MODAL */}
      {isAdmin && editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200">
            <div className="bg-[#580816] text-white px-6 py-4 flex items-center justify-between rounded-t-xl">
              <div>
                <h3 className="font-semibold text-lg">Edit Customer</h3>
                <p className="text-xs text-slate-200">
                  Customer ID: {editingCustomer.customerCode} | Associate ID: {editingCustomer.associateCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="text-white/80 hover:text-white p-1 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.firstName}
                    onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={editForm.lastName}
                    onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={editForm.mobileNo}
                    onChange={(e) => setEditForm({ ...editForm, mobileNo: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PAN Number
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={editForm.pan}
                    onChange={(e) => setEditForm({ ...editForm, pan: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Relation
                  </label>
                  <select
                    value={editForm.relation}
                    onChange={(e) => setEditForm({ ...editForm, relation: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  >
                    <option value="">Select Relation</option>
                    <option value="Father">Father</option>
                    <option value="Mother">Mother</option>
                    <option value="Spouse">Spouse</option>
                    <option value="Husband">Husband</option>
                    <option value="Wife">Wife</option>
                    <option value="Son">Son</option>
                    <option value="Daughter">Daughter</option>
                    <option value="Brother">Brother</option>
                    <option value="Sister">Sister</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Relation Name
                  </label>
                  <input
                    type="text"
                    value={editForm.relationName}
                    onChange={(e) => setEditForm({ ...editForm, relationName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Address
                </label>
                <textarea
                  rows={2}
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#580816]"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-[#580816] hover:bg-[#430611] text-white px-5 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 transition disabled:opacity-50"
                >
                  {savingEdit ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
