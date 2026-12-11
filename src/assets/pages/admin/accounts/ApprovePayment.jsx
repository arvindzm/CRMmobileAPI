import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  X,
  Users,
  Receipt,
} from "lucide-react";
import api from "../../../../services/api";

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const STATUS_BADGE = {
  Pending: "bg-amber-50 text-amber-700 border-amber-200",
  Success: "bg-blue-50 text-blue-700 border-blue-200",
  Approved: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-700 border-rose-200",
  Cancelled: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function ApprovePayment() {
  const [activeTab, setActiveTab] = useState("plotPayments");
  const [feedback, setFeedback] = useState(null);

  // ==========================================
  // TAB 1: CUSTOMER PLOT PAYMENTS (Reference Image Layout)
  // ==========================================
  const [customerLoginId, setCustomerLoginId] = useState("");
  const [bookingNo, setBookingNo] = useState("");
  const [associateId, setAssociateId] = useState("");
  const [plotStatusFilter, setPlotStatusFilter] = useState("PendingApproval");

  const [plotPayments, setPlotPayments] = useState([]);
  const [plotLoading, setPlotLoading] = useState(true);
  const [plotPage, setPlotPage] = useState(1);
  const [plotTotalPages, setPlotTotalPages] = useState(1);

  // ==========================================
  // TAB 2: ASSOCIATE PAYOUT REQUESTS
  // ==========================================
  const [payoutAssociateCode, setPayoutAssociateCode] = useState("");
  const [payoutStatusFilter, setPayoutStatusFilter] = useState("Pending");
  const [payouts, setPayouts] = useState([]);
  const [payoutLoading, setPayoutLoading] = useState(true);

  // Action Modal (Reject with mandatory remarks)
  const [actionModal, setActionModal] = useState(null);
  const [modalRemarks, setModalRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchPlotPayments = useCallback(
    async (pageOverride = plotPage) => {
      try {
        setPlotLoading(true);
        const params = {
          page: pageOverride,
          limit: 25,
        };
        if (customerLoginId.trim()) params.customer = customerLoginId.trim();
        if (bookingNo.trim()) params.bookingNo = bookingNo.trim();
        if (associateId.trim()) params.associate = associateId.trim();
        if (plotStatusFilter !== "All" && plotStatusFilter !== "PendingApproval") {
          params.status = plotStatusFilter;
        }

        const res = await api.get("/plot-payments", { params });
        if (res.data?.success) {
          const rawList = res.data.payments || [];
          const finalList =
            plotStatusFilter === "PendingApproval"
              ? rawList.filter((p) => p.status === "Pending" || p.status === "Success")
              : rawList;
          setPlotPayments(finalList);
          setPlotTotalPages(res.data.pagination?.totalPages || 1);
        }
      } catch (err) {
        setFeedback({
          type: "error",
          text:
            err.response?.data?.message ||
            "Failed to load customer plot payments.",
        });
      } finally {
        setPlotLoading(false);
      }
    },
    [customerLoginId, bookingNo, associateId, plotStatusFilter, plotPage]
  );

  const fetchPayoutRequests = useCallback(async () => {
    try {
      setPayoutLoading(true);
      const params = {};
      if (payoutStatusFilter !== "All") params.status = payoutStatusFilter;
      if (payoutAssociateCode.trim()) {
        params.associateCode = payoutAssociateCode.trim().toUpperCase();
      }
      const res = await api.get("/associates/admin/payouts", { params });
      if (res.data?.success) {
        setPayouts(res.data.payouts || []);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to load associate payout requests.",
      });
    } finally {
      setPayoutLoading(false);
    }
  }, [payoutStatusFilter, payoutAssociateCode]);

  useEffect(() => {
    fetchPlotPayments(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotStatusFilter]);

  useEffect(() => {
    fetchPayoutRequests();
  }, [fetchPayoutRequests]);

  const handleGetPlotDetails = (e) => {
    e.preventDefault();
    setPlotPage(1);
    fetchPlotPayments(1);
  };

  const handlePlotPaymentVerify = async (payment, action, remarks = "") => {
    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await api.patch(`/plot-payments/${payment._id}/verify`, {
        action,
        remarks,
      });
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            `Payment ${payment.receiptNo} ${
              action === "verify" ? "verified" : "rejected"
            } successfully.`,
        });
        setActionModal(null);
        setModalRemarks("");
        fetchPlotPayments(plotPage);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to process payment verification.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayoutDecision = async (payout, nextStatus, remarks = "") => {
    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await api.put(`/associates/admin/payouts/${payout._id}`, {
        status: nextStatus,
        remarks: remarks || payout.remarks || "",
      });
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text:
            res.data.message ||
            `Payout ${payout.requestNo} marked as ${nextStatus}.`,
        });
        setActionModal(null);
        setModalRemarks("");
        fetchPayoutRequests();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update payout request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Page Title matching reference image */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          Payment Verification &amp; Approval
        </h1>

        {/* Separate Category Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("plotPayments")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              activeTab === "plotPayments"
                ? "bg-[#5A0000] text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Receipt size={15} />
            Customer Plot Payments
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("payouts")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              activeTab === "payouts"
                ? "bg-[#5A0000] text-white shadow-sm"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Users size={15} />
            Associate Payout Requests
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 1: CUSTOMER PLOT PAYMENTS (EXACT REFERENCE UI)       */}
      {/* ======================================================== */}
      {activeTab === "plotPayments" && (
        <div className="space-y-5">
          {/* Card 1: Find Pending Payments (Maroon Header) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                <Search size={17} />
                <span>Find Pending Payments</span>
              </div>
              <select
                value={plotStatusFilter}
                onChange={(e) => {
                  setPlotPage(1);
                  setPlotStatusFilter(e.target.value);
                }}
                aria-label="Filter payment status"
                className="px-2.5 py-1 rounded-md bg-white/15 text-white text-xs font-semibold border border-white/25 focus:outline-none [&>option]:text-slate-800"
              >
                <option value="PendingApproval">Pending Approval</option>
                <option value="Verified">Verified</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
                <option value="All">All Statuses</option>
              </select>
            </div>

            <form
              onSubmit={handleGetPlotDetails}
              className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Customer Login ID
                </label>
                <input
                  type="text"
                  value={customerLoginId}
                  onChange={(e) => setCustomerLoginId(e.target.value)}
                  placeholder="Enter Login ID"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Booking No.
                </label>
                <input
                  type="text"
                  value={bookingNo}
                  onChange={(e) => setBookingNo(e.target.value)}
                  placeholder="Enter Booking No"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Associate ID
                </label>
                <input
                  type="text"
                  value={associateId}
                  onChange={(e) => setAssociateId(e.target.value)}
                  placeholder="Enter Associate ID"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={plotLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A0000] text-white text-sm font-bold hover:bg-[#420000] transition-colors shadow-sm disabled:opacity-60"
                >
                  <RefreshCw
                    size={15}
                    className={plotLoading ? "animate-spin" : ""}
                  />
                  <span>Get Details</span>
                </button>
              </div>
            </form>
          </div>

          {/* Card 2: Pending Transactions for Approval (Gold Header) */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#B8860B] text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                <ClipboardCheck size={17} />
                <span>Pending Transactions for Approval</span>
              </div>
              <span className="text-xs font-semibold bg-black/15 px-2.5 py-0.5 rounded-full">
                {plotPayments.length} Records
              </span>
            </div>

            {plotLoading ? (
              <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
                <Loader2 size={18} className="animate-spin text-[#5A0000]" />
                Loading pending transactions...
              </div>
            ) : plotPayments.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No transactions found matching the selected criteria.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:bg-[#5A0000] [&::-webkit-scrollbar-thumb]:rounded-full">
                  <table className="w-full min-w-[1050px] text-left border-collapse text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-extrabold border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3.5 whitespace-nowrap">S NO.</th>
                        <th className="px-4 py-3.5 whitespace-nowrap">
                          ASSOCIATE DETAILS
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap">
                          CUSTOMER DETAILS
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap">
                          PLOT INFO
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap">
                          PAYMENT MODE
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap">
                          TRANSACTION DTL
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-right">
                          AMOUNT
                        </th>
                        <th className="px-4 py-3.5 whitespace-nowrap text-center">
                          ACTION
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {plotPayments.map((p, idx) => {
                        const canApprove =
                          p.status === "Pending" || p.status === "Success";
                        return (
                          <tr key={p._id} className="hover:bg-slate-50/80">
                            <td className="px-4 py-3.5 font-bold text-slate-700">
                              {(plotPage - 1) * 25 + idx + 1}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">
                                {p.associateName || "—"}
                              </div>
                              <span className="mt-1 inline-block px-2 py-0.5 rounded bg-sky-50 text-sky-700 text-[10px] font-bold">
                                ID: {p.associateCode || "Direct"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-slate-900">
                                {p.customerName || "—"}
                              </div>
                              <span className="mt-1 inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                                ID: {p.customerCode || "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="inline-block px-2.5 py-0.5 rounded border border-slate-200 bg-slate-50 font-bold text-slate-800 text-xs">
                                Plot: {p.plotNumber}
                              </span>
                              <div className="text-[11px] text-slate-500 mt-1">
                                {p.siteName}
                                {p.bookingNo ? ` • ${p.bookingNo}` : ""}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-bold text-indigo-900">
                                {p.paymentMode || "Cash"}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {p.bankName || p.paymentType || "—"}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-slate-800">
                                No: {p.transactionRef || p.receiptNo || "N/A"}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {formatDate(p.paymentDate || p.createdAt)}
                              </div>
                              <span
                                className={`mt-1 inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  STATUS_BADGE[p.status] || STATUS_BADGE.Pending
                                }`}
                              >
                                {p.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-extrabold text-emerald-600 whitespace-nowrap">
                              {Number(p.amount || 0).toFixed(2)}
                            </td>
                            <td className="px-4 py-3.5 text-center whitespace-nowrap">
                              {canApprove ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() =>
                                      handlePlotPaymentVerify(p, "verify")
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-emerald-600 text-xs font-bold shadow-xs hover:bg-emerald-50 disabled:opacity-50"
                                  >
                                    <CheckCircle2 size={13} />
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => {
                                      setActionModal({
                                        kind: "plot_reject",
                                        record: p,
                                      });
                                      setModalRemarks("");
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {p.verificationRemarks || p.status}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {plotTotalPages > 1 && (
                  <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Page {plotPage} of {plotTotalPages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={plotPage <= 1}
                        onClick={() => {
                          const next = plotPage - 1;
                          setPlotPage(next);
                          fetchPlotPayments(next);
                        }}
                        className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={plotPage >= plotTotalPages}
                        onClick={() => {
                          const next = plotPage + 1;
                          setPlotPage(next);
                          fetchPlotPayments(next);
                        }}
                        className="px-3 py-1 rounded border border-slate-200 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: ASSOCIATE PAYOUT REQUESTS                         */}
      {/* ======================================================== */}
      {activeTab === "payouts" && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm sm:text-base">
              <Search size={17} />
              <span>Find Associate Payout Requests</span>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Associate ID
                </label>
                <input
                  type="text"
                  value={payoutAssociateCode}
                  onChange={(e) => setPayoutAssociateCode(e.target.value)}
                  placeholder="Enter Associate ID"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Request Status
                </label>
                <select
                  value={payoutStatusFilter}
                  onChange={(e) => setPayoutStatusFilter(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#5A0000]"
                >
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved</option>
                  <option value="Paid">Paid</option>
                  <option value="Rejected">Rejected</option>
                  <option value="All">All Statuses</option>
                </select>
              </div>
              <div>
                <button
                  type="button"
                  onClick={fetchPayoutRequests}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A0000] text-white text-sm font-bold hover:bg-[#420000]"
                >
                  <RefreshCw
                    size={15}
                    className={payoutLoading ? "animate-spin" : ""}
                  />
                  <span>Get Details</span>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#B8860B] text-white px-5 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
                <ClipboardCheck size={17} />
                <span>Associate Payout Requests for Approval</span>
              </div>
              <span className="text-xs font-semibold bg-black/15 px-2.5 py-0.5 rounded-full">
                {payouts.length} Requests
              </span>
            </div>

            {payoutLoading ? (
              <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
                <Loader2 size={18} className="animate-spin text-[#5A0000]" />
                Loading associate payout requests...
              </div>
            ) : payouts.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No associate payout requests found.
              </div>
            ) : (
              <div className="overflow-x-auto [&::-webkit-scrollbar]:h-2.5 [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:bg-[#5A0000] [&::-webkit-scrollbar-thumb]:rounded-full">
                <table className="w-full min-w-[900px] text-left border-collapse text-xs sm:text-sm">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-extrabold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3.5">S NO.</th>
                      <th className="px-4 py-3.5">REQUEST NO</th>
                      <th className="px-4 py-3.5">DATE</th>
                      <th className="px-4 py-3.5">ASSOCIATE DETAILS</th>
                      <th className="px-4 py-3.5">PAYMENT MODE</th>
                      <th className="px-4 py-3.5 text-right">AMOUNT</th>
                      <th className="px-4 py-3.5">STATUS</th>
                      <th className="px-4 py-3.5 text-center">ACTION</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payouts.map((item, idx) => (
                      <tr key={item._id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3.5 font-bold text-slate-700">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3.5 font-bold text-slate-800">
                          {item.requestNo}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {formatDate(item.createdAt)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-800">
                            {item.associateName || "—"}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.associateCode}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {item.paymentMode || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right font-extrabold text-slate-900">
                          {formatINR(item.amount)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              STATUS_BADGE[item.status] || STATUS_BADGE.Pending
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {item.status === "Pending" ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() =>
                                  handlePayoutDecision(item, "Approved")
                                }
                                className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => {
                                  setActionModal({
                                    kind: "payout_reject",
                                    record: item,
                                  });
                                  setModalRemarks("");
                                }}
                                className="px-3 py-1.5 rounded-md bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {item.status === "Approved"
                                ? "Ready in Pay Payout"
                                : item.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <XCircle size={18} className="text-rose-600" />
                {actionModal.kind === "payout_reject"
                  ? `Reject Payout ${actionModal.record.requestNo}`
                  : `Reject Payment ${actionModal.record.receiptNo}`}
              </h3>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rejection Remarks <span className="text-rose-600">*</span>
              </label>
              <textarea
                rows={3}
                value={modalRemarks}
                onChange={(e) => setModalRemarks(e.target.value)}
                placeholder="Enter reason for rejection..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || !modalRemarks.trim()}
                onClick={() => {
                  if (actionModal.kind === "payout_reject") {
                    handlePayoutDecision(
                      actionModal.record,
                      "Rejected",
                      modalRemarks.trim()
                    );
                  } else {
                    handlePlotPaymentVerify(
                      actionModal.record,
                      "reject",
                      modalRemarks.trim()
                    );
                  }
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting ? "Processing..." : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
