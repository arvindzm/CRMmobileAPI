import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  IndianRupee,
  LogOut,
  CheckCircle2,
  FileText,
  RefreshCw,
  AlertCircle,
  Loader2,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import api from "../../../services/api";

const formatCurrency = (val) =>
  `₹ ${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(val) || 0)}`;

const formatDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export default function CustomerDashboard() {
  const navigate = useNavigate();
  const storedUser = JSON.parse(localStorage.getItem("currentUser") || "{}");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    navigate("/login");
  };

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/customers/me/dashboard");
      setData(res.data || null);
    } catch (err) {
      if (err?.response?.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("currentUser");
        navigate("/login");
        return;
      }
      setError(err.response?.data?.message || "Failed to load customer dashboard.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const customer = data?.customer || null;
  const summary = data?.summary || {
    totalBookings: 0,
    totalNetAmount: 0,
    totalPaid: 0,
    balanceAmount: 0,
    registryCount: 0,
  };
  const bookings = data?.bookings || [];
  const payments = data?.payments || [];
  const registries = data?.registries || [];
  const primaryBooking = bookings.find((b) => b.status !== "Cancelled") || bookings[0] || null;
  const displayCode = customer?.customerCode || storedUser.loginId?.toUpperCase() || "—";
  const displayName = customer?.fullName || storedUser.name || "Customer";
  const paidPercent =
    summary.totalNetAmount > 0
      ? Math.min(100, Math.round((summary.totalPaid / summary.totalNetAmount) * 100))
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white font-bold shadow-md shadow-emerald-200">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                Customer Portal
              </h1>
              <p className="text-xs text-slate-500">Property Ownership &amp; Payments</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchDashboard}
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-800">{displayCode}</span>
              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                {customer ? customer.status : "Verified Account"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors border border-rose-100"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Card */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-600 to-cyan-700 rounded-2xl p-6 sm:p-8 text-white shadow-lg shadow-teal-200 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <span className="inline-block px-3 py-1 bg-white/20 backdrop-blur-md text-xs font-semibold rounded-full mb-3">
              Customer Dashboard
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Welcome, {displayName} ({displayCode})
            </h2>
            <p className="text-teal-100 text-sm mt-1 max-w-xl">
              View your registered plot details, installment ledger, allotment receipts, and registry updates directly from your account records.
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {loading && !data ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin inline mr-2 text-emerald-600" />
            Loading your bookings and payment records...
          </div>
        ) : (
          <>
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">Booked Plot</span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="text-xl font-bold text-slate-900">
                    {primaryBooking ? `Plot ${primaryBooking.plotNumber}` : "No Plot Booked"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {primaryBooking
                      ? `${primaryBooking.projectName || primaryBooking.siteName || "—"} (${primaryBooking.areaSqFt || 0} sq.ft)`
                      : `${summary.totalBookings} active bookings`}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">Total Plot Value</span>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <IndianRupee className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="text-xl font-bold text-slate-900">
                    {formatCurrency(summary.totalNetAmount)}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Across {summary.totalBookings} booking(s)
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">Paid Amount</span>
                  <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="text-xl font-bold text-emerald-600">
                    {formatCurrency(summary.totalPaid)}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">{paidPercent}% Completed</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">Balance Due</span>
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <FileText className="w-5 h-5" />
                  </div>
                </div>
                <div className="mt-4">
                  <h3 className="text-xl font-bold text-amber-600">
                    {formatCurrency(summary.balanceAmount)}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {summary.registryCount} registry record(s)
                  </p>
                </div>
              </div>
            </div>

            {/* Bookings & Payment History */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-6">
                {/* Payment History Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">Payment History &amp; Receipts</h3>
                      <p className="text-xs text-slate-500">Saved payment transactions for your account</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">{payments.length} record(s)</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                      <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="py-3 px-4">Receipt</th>
                          <th className="py-3 px-4">Booking / Plot</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Mode</th>
                          <th className="py-3 px-4">Amount</th>
                          <th className="py-3 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments.length === 0 ? (
                          <tr>
                            <td colSpan="6" className="py-8 text-center text-xs text-slate-400">
                              No payment records found for your account.
                            </td>
                          </tr>
                        ) : (
                          payments.map((p) => (
                            <tr key={p._id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-mono text-xs font-bold text-slate-800">{p.receiptNo || "—"}</td>
                              <td className="py-3 px-4 text-xs">
                                <div className="font-semibold text-slate-800">{p.paymentType || "Payment"}</div>
                                <div className="text-slate-400">{p.bookingNo || "—"} {p.plotNumber ? `• ${p.plotNumber}` : ""}</div>
                              </td>
                              <td className="py-3 px-4 text-xs">{formatDate(p.paymentDate || p.transactionDate)}</td>
                              <td className="py-3 px-4 text-xs">{p.paymentMode || "—"}</td>
                              <td className="py-3 px-4 text-xs font-bold text-slate-900">{formatCurrency(p.amount)}</td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                  {p.status || "Recorded"}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Bookings Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">My Plot Bookings</h3>
                      <p className="text-xs text-slate-500">All plot bookings linked to {displayCode}</p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">{bookings.length} booking(s)</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-slate-600">
                      <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                        <tr>
                          <th className="py-3 px-4">Booking No</th>
                          <th className="py-3 px-4">Project / Plot</th>
                          <th className="py-3 px-4">Area</th>
                          <th className="py-3 px-4">Net Amount</th>
                          <th className="py-3 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bookings.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="py-8 text-center text-xs text-slate-400">
                              No plot bookings found for your account yet.
                            </td>
                          </tr>
                        ) : (
                          bookings.map((b) => (
                            <tr key={b._id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-mono text-xs font-bold text-slate-800">{b.bookingNo}</td>
                              <td className="py-3 px-4 text-xs">
                                <div className="font-semibold text-slate-800">{b.projectName || b.siteName || "—"}</div>
                                <div className="text-slate-400">Plot {b.plotNumber} • {formatDate(b.bookingDate)}</div>
                              </td>
                              <td className="py-3 px-4 text-xs">{b.areaSqFt || 0} sq.ft</td>
                              <td className="py-3 px-4 text-xs font-bold text-slate-900">{formatCurrency(b.netAmount)}</td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-800">
                                  {b.status}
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

              {/* Right Column: Customer Profile & Registries */}
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <h3 className="text-base font-bold text-slate-900">Account Profile</h3>
                  {customer ? (
                    <div className="space-y-2 text-xs text-slate-600">
                      <div className="font-bold text-sm text-slate-900">{customer.fullName}</div>
                      <div className="font-mono text-emerald-700 font-semibold">{customer.customerCode}</div>
                      {customer.mobileNo && (
                        <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> {customer.mobileNo}</div>
                      )}
                      {customer.email && (
                        <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> {customer.email}</div>
                      )}
                      {customer.address && (
                        <div className="flex items-start gap-2"><MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" /> <span>{customer.address}</span></div>
                      )}
                      {customer.associateCode && (
                        <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          Associate: <strong className="text-slate-700">{customer.associateName || customer.associateCode}</strong>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      No Customer profile linked to login ID {displayCode} yet.
                    </p>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <h3 className="text-base font-bold text-slate-900">Plot Registries</h3>
                  {registries.length === 0 ? (
                    <p className="text-xs text-slate-400">No registry records found.</p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {registries.map((reg) => (
                        <div key={reg._id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-1">
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>Plot {reg.plotNumber}</span>
                            <span className="text-emerald-700">{reg.status}</span>
                          </div>
                          <div className="text-slate-500">
                            Booking: {reg.bookingNo} • Registry: {reg.registryNo || "—"}
                          </div>
                          <div className="text-slate-400">{formatDate(reg.registryDate)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
