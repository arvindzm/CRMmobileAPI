import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Network,
  Search,
  Users,
  UserCheck,
  Check,
  X,
  Phone,
  AlertCircle,
  Crown,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  Layers,
} from "lucide-react";
import api from "../../../../services/api";
import { formatCurrency, getInitials } from "./teamUtils";

// Quick suggestion chips
const QUICK_SUGGESTIONS = [
  { code: "ROOT", label: "Adi Shakti (ROOT)", isRoot: true },
  { code: "DIR-533864", label: "aditya kumar (DIR-533864)" },
  { code: "LVL-881253", label: "Krishna Rastogi (LVL-881253)" },
  { code: "DIR-913728", label: "Satyam (DIR-913728)" },
];

/**
 * Recursive Subordinate Tree Item:
 * Displays subordinate associate and expandable downline tree
 */
function SubordinateTreeItem({
  node,
  level = 1,
  onSelectAssociate,
  onCopyCode,
  copiedCode,
}) {
  const [expanded, setExpanded] = useState(false);
  const children = Array.isArray(node.children) ? node.children : [];
  const custCount = (node.customers || []).length;
  const hasChildren = children.length > 0;
  const percentage = Number(node.commissionPercentage || 0).toFixed(2);

  return (
    <div className="relative">
      {/* Subordinate Card */}
      <div
        className={`rounded-xl border p-3 transition-all flex flex-wrap items-center justify-between gap-3 ${
          level === 1
            ? "border-slate-200 bg-white shadow-2xs hover:border-[#800020]"
            : "border-slate-200/90 bg-slate-50/70 hover:bg-white"
        }`}
      >
        {/* Info */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#800020]/10 text-[#800020] font-bold text-xs flex items-center justify-center shrink-0 border border-[#800020]/15">
            {getInitials(node.name)}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-xs sm:text-sm text-slate-900 capitalize truncate">
                {node.name}
              </span>
              <button
                type="button"
                onClick={() => onCopyCode(node.associateCode)}
                className="font-mono text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                title="Copy Associate ID"
              >
                ({node.associateCode})
                {copiedCode === node.associateCode && (
                  <Check size={10} className="inline ml-1 text-emerald-600" />
                )}
              </button>
              {node.designation && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                  {node.designation}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5 flex items-center gap-1.5">
              <Phone size={11} className="text-slate-400" />
              <span>Mobile:</span>
              <strong className="text-slate-900 font-semibold">
                {node.mobileNo || "—"}
              </strong>
            </p>
          </div>
        </div>

        {/* Stats & Actions */}
        <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
          {/* Commission % (Associates only) */}
          <div className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold">
            <span className="text-amber-700 text-[10px]">Commission:</span>{" "}
            <span>{percentage}%</span>
          </div>

          {/* Customers count */}
          <div className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold">
            <span>{custCount} Customers</span>
          </div>

          {/* Expand nested downline tree */}
          {hasChildren && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              <span>{expanded ? "Hide Sub-tree" : "Sub-tree"} ({children.length})</span>
              {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          )}

          {/* View this subordinate's details & customer list */}
          <button
            type="button"
            onClick={() => onSelectAssociate(node.associateCode)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#800020] hover:bg-[#5A0000] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            title="Load details and customer list for this associate"
          >
            <span>View Customers</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>

      {/* Nested Downline Subordinates */}
      {expanded && hasChildren && (
        <div className="mt-2 ml-4 sm:ml-6 pl-3 border-l-2 border-indigo-200 space-y-2">
          {children.map((child) => (
            <SubordinateTreeItem
              key={child.associateCode}
              node={child}
              level={level + 1}
              onSelectAssociate={onSelectAssociate}
              onCopyCode={onCopyCode}
              copiedCode={copiedCode}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Main Team Tree Page
 */
export default function TeamTree() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQueryCode = (
    searchParams.get("associateId") ||
    searchParams.get("rootCode") ||
    ""
  )
    .trim()
    .toUpperCase();

  const [searchInput, setSearchInput] = useState(
    initialQueryCode === "ROOT" ? "" : initialQueryCode
  );
  const [treeData, setTreeData] = useState(null);
  const [rootInfo, setRootInfo] = useState(null);
  const [summary, setSummary] = useState(null);
  const [associateOptions, setAssociateOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  // Option to Open/Hide Tree Subordinates
  const [showTreeSubordinates, setShowTreeSubordinates] = useState(false);

  // Fetch Associate details, customer list, downline tree & associateOptions
  const fetchAssociateTree = useCallback(async (rawId) => {
    const cleanId = String(rawId || "").trim().toUpperCase();
    if (!cleanId) {
      setTreeData(null);
      setRootInfo(null);
      setSummary(null);
      setError("");
      setShowTreeSubordinates(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const res = await api.get("/associates/admin/team/tree", {
        params: { associateId: cleanId },
      });

      if (!res?.data?.success) {
        throw new Error(res?.data?.message || "Failed to load team tree.");
      }

      setTreeData(res.data.tree || null);
      setRootInfo(res.data.rootInfo || null);
      setSummary(res.data.summary || null);
      if (Array.isArray(res.data.associateOptions)) {
        setAssociateOptions(res.data.associateOptions);
      }
    } catch (err) {
      setTreeData(null);
      setRootInfo(null);
      setSummary(null);
      setError(
        err.response?.data?.message ||
          err.message ||
          `Unable to find tree for ID "${cleanId}".`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // On mount: fetch requested ID or default to ROOT so dropdown options are available
  useEffect(() => {
    const targetCode = initialQueryCode || "ROOT";
    if (initialQueryCode && initialQueryCode !== "ROOT") {
      setSearchInput(initialQueryCode);
    }
    fetchAssociateTree(targetCode);
  }, [initialQueryCode, fetchAssociateTree]);

  // Handle Search Input Submit
  const handleSubmitSearch = (e) => {
    e.preventDefault();
    const cleanId = searchInput.trim().toUpperCase();
    if (!cleanId) {
      setError("Please enter an Associate ID or select from the dropdown.");
      return;
    }
    setSearchParams({ associateId: cleanId });
    fetchAssociateTree(cleanId);
  };

  // Handle Dropdown Selection
  const handleSelectAssociate = (code) => {
    const cleanId = String(code || "").trim().toUpperCase();
    if (!cleanId) return;
    setSearchInput(cleanId === "ROOT" ? "" : cleanId);
    setSearchParams({ associateId: cleanId });
    fetchAssociateTree(cleanId);
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setSearchParams({});
    fetchAssociateTree("ROOT");
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(""), 1800);
    } catch {
      // Ignored
    }
  };

  const isCompanyRoot = rootInfo?.associateCode === "ROOT";
  const customersList = Array.isArray(treeData?.customers)
    ? treeData.customers
    : [];
  const subordinatesList = Array.isArray(treeData?.children)
    ? treeData.children
    : [];

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* ============================================================== */}
      {/* 1. TOP CONTROLS: SEARCH BAR & MAIN ASSOCIATE DROPDOWN           */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#800020]/10 text-[#800020] flex items-center justify-center border border-[#800020]/15 shrink-0">
              <Network className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                Team Associate &amp; Customer Hierarchy
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Select main associate from dropdown or search by Associate ID to view details &amp; customers
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectAssociate("ROOT")}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 border border-amber-300 font-bold text-xs cursor-pointer transition-colors shadow-2xs"
          >
            <Crown size={14} className="text-amber-700" />
            <span>Company Root (Apex)</span>
          </button>
        </div>

        {/* Search Bar + Main Associate Dropdown Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end pt-1">
          {/* Input 1: Search by Associate ID */}
          <form onSubmit={handleSubmitSearch} className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              Search by Associate ID
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Enter Associate ID (e.g. DIR-533864, LVL-881253)..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="Clear"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#800020] hover:bg-[#5A0000] text-white text-xs font-bold shadow-xs transition-colors disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Search size={14} />
                <span>{loading ? "Searching..." : "Search"}</span>
              </button>
            </div>
          </form>

          {/* Input 2: Select Main Associate Dropdown */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-700">
              Select Main Associate (Dropdown)
            </label>
            <select
              value={rootInfo?.associateCode || ""}
              onChange={(e) => handleSelectAssociate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#800020]/20 focus:border-[#800020] cursor-pointer"
            >
              <option value="">-- Choose Main Associate --</option>
              <option value="ROOT">👑 Adi Shakti (ROOT) - Company Apex</option>
              {associateOptions.map((opt) => (
                <option key={opt.associateCode} value={opt.associateCode}>
                  {opt.name} ({opt.associateCode}) — {opt.designation || "Associate"} [👥 {opt.directCount || 0} Team, 👤 {opt.directCustomersCount || 0} Cust]
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs pt-0.5">
          <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">
            Quick Jump:
          </span>
          {QUICK_SUGGESTIONS.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => handleSelectAssociate(item.code)}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-100 hover:bg-[#800020]/10 hover:text-[#800020] text-slate-700 font-medium text-xs cursor-pointer border border-slate-200 transition-colors"
            >
              {item.isRoot && <Crown size={11} className="text-amber-600" />}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 flex items-center gap-3 text-xs font-semibold shadow-2xs">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs font-semibold text-slate-500 shadow-2xs">
          Loading Associate details &amp; customers...
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. ASSOCIATE DETAIL CARD & OPEN TREE SUBORDINATE OPTION        */}
      {/* ============================================================== */}
      {!loading && treeData && rootInfo && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              {/* Associate Profile Header */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#800020]/10 text-[#800020] font-black text-base flex items-center justify-center shrink-0 border border-[#800020]/20 shadow-2xs">
                  {isCompanyRoot ? (
                    <Crown size={22} className="text-amber-600" />
                  ) : (
                    getInitials(treeData.name)
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#800020] text-white">
                      {isCompanyRoot ? "👑 Company Root" : (treeData.designation || "Associate")}
                    </span>
                    <h2 className="text-lg font-black text-slate-900 capitalize truncate">
                      {treeData.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(treeData.associateCode)}
                      className="font-mono text-xs font-bold text-[#800020] bg-[#800020]/8 hover:bg-[#800020]/15 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="Click to copy ID"
                    >
                      {treeData.associateCode}
                      {copiedCode === treeData.associateCode && (
                        <Check size={11} className="inline ml-1 text-emerald-600" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 font-medium mt-1 flex items-center gap-2">
                    <Phone size={12} className="text-slate-400" />
                    <span>Mobile:</span>
                    <strong className="text-slate-900 font-semibold">
                      {treeData.mobileNo || "—"}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Stats & Open Tree Option Button */}
              <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                {/* Commission % (Associates only) */}
                {!isCompanyRoot && (
                  <div className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold shadow-2xs">
                    <span className="text-amber-700">Commission: </span>
                    <strong className="text-sm font-black">
                      {Number(treeData.commissionPercentage || 0).toFixed(2)}%
                    </strong>
                  </div>
                )}

                {/* Direct Customers Count */}
                <div className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs font-bold shadow-2xs flex items-center gap-1.5">
                  <UserCheck size={14} className="text-emerald-700" />
                  <span>
                    <strong className="text-sm font-black">{customersList.length}</strong>{" "}
                    {customersList.length === 1 ? "Customer" : "Customers"}
                  </span>
                </div>

                {/* Direct Subordinates Count */}
                <div className="px-3 py-1.5 rounded-xl bg-sky-50 text-sky-900 border border-sky-200 text-xs font-bold shadow-2xs flex items-center gap-1.5">
                  <Users size={14} className="text-sky-700" />
                  <span>
                    <strong className="text-sm font-black">{subordinatesList.length}</strong>{" "}
                    Subordinates
                  </span>
                </div>

                {/* OPEN TREE (SUBORDINATES) BUTTON */}
                <button
                  type="button"
                  onClick={() => setShowTreeSubordinates((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer ${
                    showTreeSubordinates
                      ? "bg-slate-800 text-white hover:bg-slate-900"
                      : "bg-[#800020] text-white hover:bg-[#5A0000]"
                  }`}
                >
                  <Network size={14} />
                  <span>
                    {showTreeSubordinates
                      ? "Hide Tree Subordinates"
                      : "🌳 Open Tree (Subordinates)"}
                  </span>
                  {showTreeSubordinates ? (
                    <ChevronUp size={14} />
                  ) : (
                    <ChevronDown size={14} />
                  )}
                </button>
              </div>
            </div>

            {/* Quick Summary Strip */}
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
              <div>
                Viewing profile of{" "}
                <strong className="text-slate-900 capitalize">{treeData.name}</strong>{" "}
                (<span className="font-mono">{treeData.associateCode}</span>)
              </div>
              {treeData.totalBusiness > 0 && (
                <div>
                  Total Business:{" "}
                  <strong className="text-slate-900">
                    {formatCurrency(treeData.totalBusiness)}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* 3. OPEN TREE SUBORDINATES (EXPANDED WHEN BUTTON CLICKED)       */}
          {/* ============================================================== */}
          {showTreeSubordinates && (
            <div className="bg-white rounded-2xl border border-indigo-200 shadow-sm p-5 space-y-4 animate-in fade-in duration-150">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-indigo-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center border border-indigo-200">
                    <Network size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      Tree Subordinates of {treeData.name} ({subordinatesList.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Click &quot;View Customers&quot; on any subordinate to see their details and customer list
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowTreeSubordinates(false)}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ✕ Close Tree
                </button>
              </div>

              {subordinatesList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 font-medium">
                  No subordinate downline associates registered under {treeData.name}.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {subordinatesList.map((sub) => (
                    <SubordinateTreeItem
                      key={sub.associateCode}
                      node={sub}
                      level={1}
                      onSelectAssociate={handleSelectAssociate}
                      onCopyCode={handleCopyCode}
                      copiedCode={copiedCode}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* 4. CUSTOMER LIST (EK KE NICHE EK - VERTICAL STACKED LIST)      */}
          {/* ============================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                  <UserCheck size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    Customer List Under {treeData.name} ({customersList.length})
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Direct registered customers listed vertically (ek ke niche ek)
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                {customersList.length} Total Customers
              </span>
            </div>

            {/* List of Customers: Ek ke niche ek */}
            {customersList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 font-medium">
                No customers registered directly under {treeData.name} ({treeData.associateCode}).
              </div>
            ) : (
              <div className="space-y-2.5">
                {customersList.map((cust, idx) => (
                  <div
                    key={cust.id || cust.customerCode || idx}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/80 p-3.5 shadow-2xs transition-all flex flex-wrap items-center justify-between gap-3"
                  >
                    {/* S.No + Avatar + Customer Name & Code */}
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-bold text-slate-400 w-5 text-center shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-emerald-600/15 text-emerald-800 font-black text-xs flex items-center justify-center shrink-0 border border-emerald-600/20">
                        {getInitials(cust.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-bold text-sm text-slate-900 capitalize truncate">
                            {cust.name}
                          </h4>
                          {cust.customerCode && (
                            <button
                              type="button"
                              onClick={() => handleCopyCode(cust.customerCode)}
                              className="font-mono text-xs font-semibold text-slate-400 hover:text-slate-700 cursor-pointer"
                              title="Copy Customer ID"
                            >
                              ({cust.customerCode})
                              {copiedCode === cust.customerCode && (
                                <Check
                                  size={11}
                                  className="inline ml-1 text-emerald-600"
                                />
                              )}
                            </button>
                          )}
                        </div>
                        {/* Mobile No */}
                        <p className="text-xs text-slate-600 font-medium mt-0.5 flex items-center gap-1.5">
                          <Phone size={12} className="text-slate-400" />
                          <span>Mobile:</span>
                          <strong className="text-slate-900 font-semibold">
                            {cust.mobileNo || "—"}
                          </strong>
                        </p>
                      </div>
                    </div>

                    {/* Customer Tag (NO PERCENTAGE as instructed) */}
                    <div className="flex items-center gap-2 ml-auto shrink-0">
                      <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                        👤 Customer
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
