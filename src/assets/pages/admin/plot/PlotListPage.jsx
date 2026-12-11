import React, { useState, useEffect, useCallback, useRef } from "react";
import { Filter, Search, Copy, FileText, FileSpreadsheet, Printer, ChevronLeft, ChevronRight, X } from "lucide-react";
import api from "../../../../services/api";

// ─── helpers ────────────────────────────────────────────────────────────────
function fmt(val) {
  if (val == null || val === "") return "—";
  return val;
}
function fmtMoney(val) {
  if (val == null || val === "") return "—";
  const n = Number(val);
  if (isNaN(n)) return val;
  return "₹ " + n.toLocaleString("en-IN");
}
function fmtDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
  } catch {
    return val;
  }
}

const PAGE_SIZES = [10, 25, 50, 100];

export default function PlotListPage() {
  // ── Filter state ────────────────────────────────────────────────────────
  const [filters, setFilters] = useState({
    customerId: "",
    associateId: "",
    fromDate: "",
    toDate: "",
    bookingNo: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
  });

  // ── Master data for dropdowns ───────────────────────────────────────────
  const [sites, setSites] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [blocks, setBlocks] = useState([]);

  // ── Table state ─────────────────────────────────────────────────────────
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState(null);

  // ── Pagination & search ─────────────────────────────────────────────────
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [tableSearch, setTableSearch] = useState("");

  // ─── Load master dropdown data once ─────────────────────────────────────
  useEffect(() => {
    api.get("/plots/filters-meta").then((res) => {
      if (res.data?.success) {
        const meta = res.data.filtersMeta || {};
        setSites(meta.sites || []);
        setSectors(meta.sectors || []);
        setBlocks(meta.blocks || []);
      }
    }).catch(() => {});
  }, []);

  // ── Fetch bookings ───────────────────────────────────────────────────────
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const params = new URLSearchParams();
      if (filters.customerId.trim())  params.append("customerId",  filters.customerId.trim());
      if (filters.associateId.trim()) params.append("associateId", filters.associateId.trim());
      if (filters.fromDate)           params.append("fromDate",    filters.fromDate);
      if (filters.toDate)             params.append("toDate",      filters.toDate);
      if (filters.bookingNo.trim())   params.append("bookingNo",   filters.bookingNo.trim());
      if (filters.site)               params.append("site",        filters.site);
      if (filters.sector)             params.append("sector",      filters.sector);
      if (filters.block)              params.append("block",       filters.block);
      if (filters.plotNumber.trim())  params.append("plotNumber",  filters.plotNumber.trim());

      const res = await api.get(`/bookings?${params.toString()}`);
      const data = res.data;
      const list = data?.bookings || data?.data || (Array.isArray(data) ? data : []);
      setRows(list);
      setCurrentPage(1);
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to fetch booking list. Please try again.");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // ── Auto-fetch bookings when Customer ID or Associate ID is entered ───────
  useEffect(() => {
    const hasCustomer = filters.customerId.trim().length > 0;
    const hasAssociate = filters.associateId.trim().length > 0;
    if (!hasCustomer && !hasAssociate) return;

    const timer = setTimeout(() => {
      fetchBookings();
    }, 400);

    return () => clearTimeout(timer);
  }, [filters.customerId, filters.associateId, fetchBookings]);

  // ── Filtered rows (table search) ─────────────────────────────────────────
  const filteredRows = rows.filter((r) => {
    if (!tableSearch.trim()) return true;
    const q = tableSearch.toLowerCase();
    return (
      String(r.bookingNo || "").toLowerCase().includes(q) ||
      String(r.customerName || r.customer?.name || "").toLowerCase().includes(q) ||
      String(r.customerId || r.customer?.loginId || "").toLowerCase().includes(q) ||
      String(r.associateName || r.associate?.name || "").toLowerCase().includes(q) ||
      String(r.plotNumber || r.plot?.plotNumber || "").toLowerCase().includes(q) ||
      String(r.site || r.plot?.site || "").toLowerCase().includes(q)
    );
  });

  // ── Pagination calc ───────────────────────────────────────────────────────
  const totalEntries = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize));
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = filteredRows.slice(startIdx, startIdx + pageSize);

  // ── Export helpers ────────────────────────────────────────────────────────
  const tableRef = useRef(null);

  function handleCopy() {
    const text = filteredRows
      .map((r, i) =>
        [
          i + 1,
          r.bookingNo || "—",
          r.customerName || r.customer?.name || "—",
          r.customerId || r.customer?.loginId || "—",
          r.associateName || r.associate?.name || "—",
          r.associateId || r.associate?.loginId || "—",
          r.plot?.site || r.site || "—",
          r.plot?.plotNumber || r.plotNumber || "—",
          r.plot?.size || r.plotSize || "—",
          fmtMoney(r.plotRate || r.ratePerSqft),
          fmtMoney(r.plotAmount || r.actualPlotAmount),
          fmtMoney(r.discount),
          r.plcNames || r.plc || "—",
          fmtMoney(r.netAmount),
          fmtMoney(r.totalPaid || r.payAmount),
          r.thirtyPercentStatus || "—",
          fmtDate(r.bookingDate),
          r.paymentPlan || "—",
        ].join("\t")
      )
      .join("\n");
    navigator.clipboard.writeText(text).catch(() => {});
  }

  function handleCSV() {
    const headers = [
      "S No","Booking No","Customer Name","Customer ID","Associate Name","Associate ID",
      "Site","Plot No","Plot Size","Rate/SqFt","Plot Amount","Discount",
      "PLC","Net Amount","Total Paid","30% Status","Booking Date","Payment Plan",
    ];
    const csvRows = [headers, ...filteredRows.map((r, i) => [
      i + 1, r.bookingNo || "", r.customerName || r.customer?.name || "",
      r.customerId || r.customer?.loginId || "", r.associateName || r.associate?.name || "",
      r.associateId || r.associate?.loginId || "", r.plot?.site || r.site || "",
      r.plot?.plotNumber || r.plotNumber || "", r.plot?.size || r.plotSize || "",
      r.plotRate || r.ratePerSqft || "", r.plotAmount || r.actualPlotAmount || "",
      r.discount || "", r.plcNames || r.plc || "", r.netAmount || "",
      r.totalPaid || r.payAmount || "", r.thirtyPercentStatus || "",
      fmtDate(r.bookingDate), r.paymentPlan || "",
    ])];
    const csv = csvRows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "booking-list.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  function handleExcel() {
    // Simple TSV download that Excel opens natively
    const headers = [
      "S No","Booking No","Customer Name","Customer ID","Associate Name","Associate ID",
      "Site","Plot No","Plot Size","Rate/SqFt","Plot Amount","Discount",
      "PLC","Net Amount","Total Paid","30% Status","Booking Date","Payment Plan",
    ];
    const rows2 = [headers, ...filteredRows.map((r, i) => [
      i + 1, r.bookingNo || "", r.customerName || r.customer?.name || "",
      r.customerId || r.customer?.loginId || "", r.associateName || r.associate?.name || "",
      r.associateId || r.associate?.loginId || "", r.plot?.site || r.site || "",
      r.plot?.plotNumber || r.plotNumber || "", r.plot?.size || r.plotSize || "",
      r.plotRate || r.ratePerSqft || "", r.plotAmount || r.actualPlotAmount || "",
      r.discount || "", r.plcNames || r.plc || "", r.netAmount || "",
      r.totalPaid || r.payAmount || "", r.thirtyPercentStatus || "",
      fmtDate(r.bookingDate), r.paymentPlan || "",
    ])];
    const tsv = rows2.map((row) => row.join("\t")).join("\n");
    const blob = new Blob([tsv], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "booking-list.xls"; a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  // ─── UI ────────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 md:p-6 space-y-6">

      {/* ── Page Title ─────────────────────────────────────────────────── */}
      <h1 className="text-2xl font-bold text-slate-800">Booking Management</h1>

      {/* ── Search & Filter Card ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* header */}
        <div className="flex items-center gap-2 px-5 py-3" style={{ backgroundColor: "#5A0000" }}>
          <Filter size={16} className="text-white" />
          <span className="text-white font-semibold text-sm">Search &amp; Filter</span>
        </div>

        {/* filter grid */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Customer ID */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Customer ID</label>
            <input
              type="text" name="customerId" value={filters.customerId}
              onChange={handleFilterChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  fetchBookings();
                }
              }}
              placeholder="Search by Customer ID"
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>

          {/* Associate ID */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Associate ID</label>
            <input
              type="text" name="associateId" value={filters.associateId}
              onChange={handleFilterChange}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  fetchBookings();
                }
              }}
              placeholder="Search by Associate ID"
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>

          {/* From Date */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">From Date</label>
            <input
              type="date" name="fromDate" value={filters.fromDate}
              onChange={handleFilterChange}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>

          {/* To Date */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">To Date</label>
            <input
              type="date" name="toDate" value={filters.toDate}
              onChange={handleFilterChange}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>

          {/* Booking No */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Booking No</label>
            <input
              type="text" name="bookingNo" value={filters.bookingNo}
              onChange={handleFilterChange} placeholder="Booking No"
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>

          {/* Select Site */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Select Site</label>
            <select
              name="site" value={filters.site} onChange={handleFilterChange}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900 bg-white"
            >
              <option value="">Select Site</option>
              {sites.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Select Sector */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Select Sector</label>
            <select
              name="sector" value={filters.sector} onChange={handleFilterChange}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900 bg-white"
            >
              <option value="">Select Sector</option>
              {sectors.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {/* Select Block */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Select Block</label>
            <select
              name="block" value={filters.block} onChange={handleFilterChange}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900 bg-white"
            >
              <option value="">Select Block</option>
              {blocks.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          {/* Plot Number */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-slate-600">Plot Number</label>
            <input
              type="text" name="plotNumber" value={filters.plotNumber}
              onChange={handleFilterChange} placeholder="Plot Number"
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-900"
            />
          </div>
        </div>

        {/* Get Booking List button */}
        <div className="px-5 pb-5">
          <button
            onClick={fetchBookings}
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-white text-sm font-semibold transition-opacity disabled:opacity-60"
            style={{ backgroundColor: "#5A0000" }}
          >
            <Search size={15} />
            {loading ? "Loading..." : "Get Booking List"}
          </button>
        </div>
      </div>

      {/* ── Bookings Overview Table ────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {/* gold header */}
        <div className="flex items-center gap-2 px-5 py-3 bg-amber-600">
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
          <span className="text-white font-semibold text-sm">Bookings Overview</span>
        </div>

        <div className="p-4 space-y-3">
          {/* toolbar row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* export buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button onClick={handleCopy}  className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium hover:bg-slate-50 transition-colors"><Copy size={13} /> Copy</button>
              <button onClick={handleCSV}   className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium hover:bg-slate-50 transition-colors"><FileText size={13} /> CSV</button>
              <button onClick={handleExcel} className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium hover:bg-slate-50 transition-colors"><FileSpreadsheet size={13} /> Excel</button>
              <button onClick={handlePrint} className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium hover:bg-slate-50 transition-colors"><Printer size={13} /> Print</button>
            </div>

            {/* table search */}
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500">Search:</label>
              <input
                type="text" value={tableSearch}
                onChange={(e) => { setTableSearch(e.target.value); setCurrentPage(1); }}
                className="border border-slate-300 rounded px-3 py-1.5 text-xs w-44 focus:outline-none focus:ring-2 focus:ring-red-900"
              />
            </div>
          </div>

          {/* error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>
          )}

          {/* scrollable table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table ref={tableRef} className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-700 text-white">
                  {[
                    "S NO.","BOOKING NO","CUSTOMER INFO","ASSOCIATE INFO",
                    "PLOT DETAILS","RATE / AREA","AMOUNT / DISCOUNT","PLC",
                    "NET AMOUNT","TOTAL PAID / 30% STATUS","BOOKING DATE","PAYMENT PLAN","ACTION",
                  ].map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold whitespace-nowrap border-r border-slate-600 last:border-r-0">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!searched && (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-slate-400 text-sm">
                      Use the filters above and click <strong>Get Booking List</strong> to load data.
                    </td>
                  </tr>
                )}
                {searched && loading && (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-slate-400 text-sm">Loading…</td>
                  </tr>
                )}
                {searched && !loading && pageRows.length === 0 && (
                  <tr>
                    <td colSpan={13} className="text-center py-10 text-slate-400 text-sm">No data available in table</td>
                  </tr>
                )}
                {!loading && pageRows.map((r, idx) => {
                  const sNo = startIdx + idx + 1;
                  const customerName = r.customerName || r.customer?.name || "—";
                  const customerId   = r.customerId   || r.customer?.loginId || "";
                  const associateName = r.associateName || r.associate?.name || "—";
                  const associateId   = r.associateId   || r.associate?.loginId || "";
                  const site        = r.plot?.site     || r.site        || "";
                  const sector      = r.plot?.sector   || r.sector      || "";
                  const block       = r.plot?.block    || r.block       || "";
                  const plotNo      = r.plot?.plotNumber || r.plotNumber || "—";
                  const plotSize    = r.plot?.size     || r.plotSize    || "—";
                  const rate        = r.plotRate       || r.ratePerSqft || "";
                  const area        = r.areaSqFt       || r.plot?.areaSqFt || "";
                  const plotAmt     = r.plotAmount     || r.actualPlotAmount || "";
                  const discount    = r.discount       || "";
                  const plc         = r.plcNames       || r.plc         || "—";
                  const netAmt      = r.netAmount      || "";
                  const totalPaid   = r.totalPaid      || r.payAmount   || "";
                  const status30    = r.thirtyPercentStatus || r.bookingStatus || "—";
                  const bookDate    = fmtDate(r.bookingDate);
                  const plan        = r.paymentPlan    || "—";

                  return (
                    <tr key={r._id || idx} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                      <td className="px-3 py-2 border-b border-slate-100 text-center text-slate-500">{sNo}</td>
                      <td className="px-3 py-2 border-b border-slate-100 font-medium text-slate-800 whitespace-nowrap">{fmt(r.bookingNo)}</td>
                      {/* Customer Info */}
                      <td className="px-3 py-2 border-b border-slate-100">
                        <div className="font-medium text-slate-800">{customerName}</div>
                        {customerId && <div className="text-slate-400 text-[11px]">ID: {customerId}</div>}
                      </td>
                      {/* Associate Info */}
                      <td className="px-3 py-2 border-b border-slate-100">
                        <div className="font-medium text-slate-800">{associateName}</div>
                        {associateId && <div className="text-slate-400 text-[11px]">ID: {associateId}</div>}
                      </td>
                      {/* Plot Details */}
                      <td className="px-3 py-2 border-b border-slate-100">
                        <div className="font-medium text-slate-800">Plot: {plotNo}</div>
                        <div className="text-slate-400 text-[11px]">{[site, sector, block].filter(Boolean).join(" › ")}</div>
                        <div className="text-slate-400 text-[11px]">Size: {plotSize}</div>
                      </td>
                      {/* Rate / Area */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap">
                        {rate ? <div>{fmtMoney(rate)}/sqft</div> : null}
                        {area ? <div className="text-slate-400 text-[11px]">{area} sqft</div> : null}
                        {!rate && !area ? "—" : null}
                      </td>
                      {/* Amount / Discount */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap">
                        {plotAmt ? <div>{fmtMoney(plotAmt)}</div> : null}
                        {discount ? <div className="text-green-600 text-[11px]">- {fmtMoney(discount)}</div> : null}
                        {!plotAmt && !discount ? "—" : null}
                      </td>
                      {/* PLC */}
                      <td className="px-3 py-2 border-b border-slate-100">{plc}</td>
                      {/* Net Amount */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap font-semibold text-slate-800">{fmtMoney(netAmt)}</td>
                      {/* Total Paid / 30% Status */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap">
                        <div>{fmtMoney(totalPaid)}</div>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          status30 === "Paid" ? "bg-green-100 text-green-700"
                          : status30 === "Pending" ? "bg-yellow-100 text-yellow-700"
                          : "bg-slate-100 text-slate-500"
                        }`}>{status30}</span>
                      </td>
                      {/* Booking Date */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap">{bookDate}</td>
                      {/* Payment Plan */}
                      <td className="px-3 py-2 border-b border-slate-100 whitespace-nowrap">{plan}</td>
                      {/* Action */}
                      <td className="px-3 py-2 border-b border-slate-100">
                        <button
                          type="button"
                          className="px-3 py-1 rounded text-white text-[11px] font-medium transition-opacity hover:opacity-80 cursor-pointer"
                          style={{ backgroundColor: "#5A0000" }}
                          onClick={() => setSelectedBooking(r)}
                          title="View Details"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* footer row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {/* entries info */}
            <div className="text-xs text-slate-500">
              {searched && !loading
                ? `Showing ${totalEntries === 0 ? 0 : startIdx + 1} to ${Math.min(startIdx + pageSize, totalEntries)} of ${totalEntries} entries`
                : "Showing 0 to 0 of 0 entries"}
            </div>

            {/* pagination */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft size={12} /> Previous
              </button>
              <span className="text-xs text-slate-600 px-1">{currentPage} / {totalPages}</span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded text-xs font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                Next <ChevronRight size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── View Booking Details Modal ──────────────────────────────────── */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedBooking(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3.5 flex items-center justify-between text-white shrink-0"
              style={{ backgroundColor: "#5A0000" }}
            >
              <div>
                <h2 className="text-base font-bold">
                  Booking Details — {fmt(selectedBooking.bookingNo)}
                </h2>
                <p className="text-[11px] text-white/80">
                  Booked on {fmtDate(selectedBooking.bookingDate)} • Status:{" "}
                  {selectedBooking.status || selectedBooking.bookingStatus || "Booked"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
              {/* Customer & Associate */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-400">Customer Info</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedBooking.customerName || selectedBooking.customer?.name || "—"}
                  </div>
                  <div className="text-xs text-slate-500">
                    ID: {selectedBooking.customerCode || selectedBooking.customerId || selectedBooking.customer?.loginId || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase text-slate-400">Associate Info</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {selectedBooking.associateName || selectedBooking.associate?.name || "—"}
                  </div>
                  <div className="text-xs text-slate-500">
                    ID: {selectedBooking.associateCode || selectedBooking.associateId || selectedBooking.associate?.loginId || "—"}
                  </div>
                </div>
              </div>

              {/* Plot Details */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[11px] text-slate-400 font-semibold">Site</div>
                  <div className="font-semibold text-slate-800">
                    {fmt(selectedBooking.siteName || selectedBooking.site || selectedBooking.plot?.site)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 font-semibold">Sector / Block</div>
                  <div className="font-semibold text-slate-800">
                    {[
                      selectedBooking.sectorName || selectedBooking.sector || selectedBooking.plot?.sector,
                      selectedBooking.blockName || selectedBooking.block || selectedBooking.plot?.block,
                    ]
                      .filter(Boolean)
                      .join(" / ") || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 font-semibold">Plot Number</div>
                  <div className="font-bold text-slate-900">
                    {fmt(selectedBooking.plotNumber || selectedBooking.plot?.plotNumber)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400 font-semibold">Size / Area</div>
                  <div className="font-semibold text-slate-800">
                    {fmt(selectedBooking.plotSize || selectedBooking.plot?.size)}
                    {selectedBooking.areaSqFt ? ` (${selectedBooking.areaSqFt} sqft)` : ""}
                  </div>
                </div>
              </div>

              {/* Financial Breakdown */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 border-b border-slate-200">
                  Financial &amp; Payment Summary
                </div>
                <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400">Plot Rate</div>
                    <div className="font-semibold text-slate-800">
                      {fmtMoney(selectedBooking.plotRate || selectedBooking.ratePerSqft)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Basic / Plot Amount</div>
                    <div className="font-semibold text-slate-800">
                      {fmtMoney(selectedBooking.basicAmount || selectedBooking.actualPlotAmount || selectedBooking.plotAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Development Charge</div>
                    <div className="font-semibold text-slate-800">
                      {fmtMoney(selectedBooking.developmentCharge || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">PLC Charges</div>
                    <div className="font-semibold text-slate-800">
                      {fmtMoney(selectedBooking.totalPlcAmount || 0)}
                      {selectedBooking.plcNames && selectedBooking.plcNames !== "—"
                        ? ` (${selectedBooking.plcNames})`
                        : ""}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Discount</div>
                    <div className="font-semibold text-emerald-700">
                      - {fmtMoney(selectedBooking.discount || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Net Plot Amount</div>
                    <div className="font-extrabold text-slate-900">
                      {fmtMoney(selectedBooking.netAmount)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Total Paid</div>
                    <div className="font-extrabold text-emerald-700">
                      {fmtMoney(selectedBooking.totalPaid || selectedBooking.payAmount || 0)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Balance Due</div>
                    <div className="font-extrabold text-[#5A0000]">
                      {fmtMoney(
                        Math.max(
                          0,
                          Number(selectedBooking.netAmount || 0) -
                            Number(selectedBooking.totalPaid || selectedBooking.payAmount || 0)
                        )
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Payment Plan</div>
                    <div className="font-semibold text-slate-800">
                      {fmt(selectedBooking.paymentPlan)}
                      {selectedBooking.noOfEmi > 0 ? ` (${selectedBooking.noOfEmi} EMIs)` : ""}
                    </div>
                  </div>
                </div>
                {selectedBooking.remarks && (
                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Remarks: </span>
                    {selectedBooking.remarks}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-4 py-2 rounded-lg bg-[#5A0000] text-white text-xs font-bold hover:opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
