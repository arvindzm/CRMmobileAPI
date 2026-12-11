import React, { useState, useEffect } from "react";
import {
  Filter,
  Search,
  RotateCcw,
  RefreshCw,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
} from "lucide-react";
import api from "../../../services/api";

export default function AssociateBookingList() {
  const [filters, setFilters] = useState({
    customerId: "",
    fromDate: "",
    toDate: "",
    bookingNo: "",
    site: "",
    sector: "",
    block: "",
    plotNumber: "",
  });

  const [bookings, setBookings] = useState([]);
  const [filtersMeta, setFiltersMeta] = useState({
    sites: [],
    sectors: [],
    blocks: [],
  });
  const [loading, setLoading] = useState(false);

  const fetchBookings = async (searchFilters = filters) => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      Object.entries(searchFilters).forEach(([key, value]) => {
        if (String(value || "").trim()) {
          query.append(key, String(value).trim());
        }
      });

      const res = await api.get(`/bookings/associate?${query.toString()}`);
      if (res.data?.success) {
        setBookings(Array.isArray(res.data.bookings) ? res.data.bookings : []);
        if (res.data.filtersMeta) {
          setFiltersMeta({
            sites: res.data.filtersMeta.sites || [],
            sectors: res.data.filtersMeta.sectors || [],
            blocks: res.data.filtersMeta.blocks || [],
          });
        }
      } else {
        setBookings([]);
      }
    } catch (err) {
      console.error("Failed to fetch associate bookings:", err);
      setBookings([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchBookings(filters);
  };

  const handleReset = () => {
    const cleared = {
      customerId: "",
      fromDate: "",
      toDate: "",
      bookingNo: "",
      site: "",
      sector: "",
      block: "",
      plotNumber: "",
    };
    setFilters(cleared);
    fetchBookings(cleared);
  };

  const formatDate = (val) => {
    if (!val) return "—";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Subtitle */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
          Booking List
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          View all your customer plot bookings, payment status and 30% payout qualifications
        </p>
      </div>

      {/* SECTION 1: Filter Bookings */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#580816] px-5 py-3.5 flex items-center gap-2 text-white">
          <Filter className="w-4 h-4 fill-white" />
          <h3 className="font-bold text-base tracking-wide">
            Filter Bookings
          </h3>
        </div>

        <form onSubmit={handleSearch} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Customer ID */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Customer ID
              </label>
              <input
                type="text"
                name="customerId"
                value={filters.customerId}
                onChange={handleFilterChange}
                placeholder="Search by Customer ID"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* From Date */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                From Date
              </label>
              <input
                type="date"
                name="fromDate"
                value={filters.fromDate}
                onChange={handleFilterChange}
                placeholder="From Date"
                title="From Date"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* To Date */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                To Date
              </label>
              <input
                type="date"
                name="toDate"
                value={filters.toDate}
                onChange={handleFilterChange}
                placeholder="To Date"
                title="To Date"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Booking No */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Booking No
              </label>
              <input
                type="text"
                name="bookingNo"
                value={filters.bookingNo}
                onChange={handleFilterChange}
                placeholder="Booking No"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Select Site */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Select Site
              </label>
              <select
                name="site"
                value={filters.site}
                onChange={handleFilterChange}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              >
                <option value="">Select Site</option>
                {filtersMeta.sites.map((site) => (
                  <option key={site} value={site}>
                    {site}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Sector */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Select Sector
              </label>
              <select
                name="sector"
                value={filters.sector}
                onChange={handleFilterChange}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              >
                <option value="">Select Sector</option>
                {filtersMeta.sectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            {/* Select Block */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Select Block
              </label>
              <select
                name="block"
                value={filters.block}
                onChange={handleFilterChange}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              >
                <option value="">Select Block</option>
                {filtersMeta.blocks.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            {/* Plot Number */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Plot Number
              </label>
              <input
                type="text"
                name="plotNumber"
                value={filters.plotNumber}
                onChange={handleFilterChange}
                placeholder="Plot Number"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#580816] hover:bg-[#430611] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: Bookings Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#b88a38] px-5 py-3.5 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            <h3 className="font-bold text-base tracking-wide">
              Customer Plot Bookings
            </h3>
          </div>
          <span className="text-sm font-bold bg-white/15 px-3 py-1 rounded-full">
            Total: {bookings.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[1000px]">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs sm:text-[13px] border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4">S No.</th>
                <th className="py-3.5 px-4">Booking No</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Associate Name</th>
                <th className="py-3.5 px-4">Plot No.</th>
                <th className="py-3.5 px-4">Net Amount</th>
                <th className="py-3.5 px-4">Total Paid</th>
                <th className="py-3.5 px-4">30% Payout Status</th>
                <th className="py-3.5 px-4">Booking Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#580816]" />
                    <span className="text-sm font-semibold">Loading plot bookings...</span>
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center text-slate-500 text-sm font-medium">
                    No plot bookings found for this associate account.
                  </td>
                </tr>
              ) : (
                bookings.map((bk, idx) => (
                  <tr key={bk.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-600">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[#580816]">
                      {bk.bookingNo}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="leading-tight">
                        <p className="font-semibold text-slate-800 capitalize">
                          {bk.customerName}
                        </p>
                        {bk.customerCode && (
                          <p className="text-xs sm:text-[13px] font-mono text-slate-400 mt-0.5">
                            {bk.customerCode}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                      {bk.associateName || bk.associateCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="leading-tight">
                        <p className="font-bold text-slate-800">{bk.plotNumber}</p>
                        {(bk.siteName || bk.sectorName || bk.blockName) && (
                          <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                            {[bk.siteName, bk.sectorName, bk.blockName]
                              .filter(Boolean)
                              .join(" / ")}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                      ₹{Number(bk.netAmount || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 whitespace-nowrap">
                      ₹{Number(bk.totalPaid || 0).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {bk.isPayoutQualified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Qualified (30%+)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending ({bk.paidPercentage}%)</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-sm text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(bk.bookingDate)}</span>
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

