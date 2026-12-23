import React, { useState, useEffect, useCallback } from "react";
import {
  Clock,
  CheckCircle,
  XCircle,
  Search,
  RefreshCw,
  MapPin,
  X,
  AlertTriangle,
  FileText,
  ShieldCheck,
  Building,
  Timer,
  HelpCircle,
  BookmarkCheck,
  User,
  Phone,
} from "lucide-react";
import api from "../../../../services/api";

function formatRemainingHoldTime(expiresAtStr) {
  if (!expiresAtStr) return null;
  const expiry = new Date(expiresAtStr);
  const now = new Date();
  const diffMs = expiry.getTime() - now.getTime();

  if (diffMs <= 0) {
    return { isExpired: true, text: "Hold Expired (48h Passed)" };
  }

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 0) {
    return { isExpired: false, text: `Expires in ${hours}h ${minutes}m` };
  }
  return { isExpired: false, text: `Expires in ${minutes}m` };
}

export default function PlotApprovalRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all"); // "Pending", "Approved", "ConvertedToBooking", "Expired", "Inquiry", "all"
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [nextPlotInquiries, setNextPlotInquiries] = useState([]);
  const [nextPlotActionId, setNextPlotActionId] = useState("");

  // Review & Action Modal state
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionType, setActionType] = useState(null); // "approve_hold" | "reject" | "convert_booking" | "view"
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Booking Conversion Form Fields
  const [bookingFormData, setBookingFormData] = useState({
    netAmount: "",
    totalPaid: "",
    paymentMode: "Cash",
    transactionRef: "",
    remarks: "",
  });

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (statusFilter && statusFilter !== "all") {
        if (statusFilter === "Inquiry") {
          query.append("action", "Inquiry");
        } else {
          query.append("status", statusFilter);
        }
      }
      if (searchTerm.trim()) {
        query.append("search", searchTerm.trim());
      }

      const res = await api.get(`/plot-requests?${query.toString()}`);
      if (res.data?.success) {
        setRequests(Array.isArray(res.data.requests) ? res.data.requests : []);
        setPendingCount(res.data.pendingCount || 0);
      } else {
        setRequests([]);
      }
      try {
        const npiRes = await api.get("/bookings/next-plot-inquiries");
        if (npiRes.data?.success) {
          setNextPlotInquiries(npiRes.data.inquiries || []);
        }
      } catch {
        // Non-blocking if non-admin permission
      }
    } catch (err) {
      console.error("Failed to fetch plot requests:", err);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchTerm]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleApproveHold = async (request) => {
    try {
      setSubmitting(true);
      setFeedback(null);

      const res = await api.put(`/plot-requests/${request._id}/approve`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            `Plot #${request.plotNumber} approved and booked!`,
        });
        setTimeout(() => {
          setSelectedRequest(null);
          setActionType(null);
          setFeedback(null);
        }, 1600);
        fetchRequests();
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to approve hold request.",
        });
      }
    } catch (err) {
      console.error("Approve hold error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Network error while approving hold.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;

    try {
      setSubmitting(true);
      setFeedback(null);

      const res = await api.put(`/plot-requests/${selectedRequest._id}/reject`, {
        rejectionReason: rejectionReason.trim(),
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message: `Plot #${selectedRequest.plotNumber} request rejected. Plot remains Available.`,
        });
        setTimeout(() => {
          setSelectedRequest(null);
          setActionType(null);
          setRejectionReason("");
          setFeedback(null);
        }, 1600);
        fetchRequests();
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to reject request.",
        });
      }
    } catch (err) {
      console.error("Reject request error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message || "Network error while rejecting request.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertBooking = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;

    try {
      setSubmitting(true);
      setFeedback(null);

      const res = await api.put(
        `/plot-requests/${selectedRequest._id}/convert-to-booking`,
        {
          netAmount: Number(bookingFormData.netAmount) || selectedRequest.totalAmount || 0,
          totalPaid: Number(bookingFormData.totalPaid) || 0,
          paymentMode: bookingFormData.paymentMode,
          transactionRef: bookingFormData.transactionRef.trim(),
          remarks: bookingFormData.remarks.trim(),
        }
      );

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            `Booking created successfully (${res.data.booking?.bookingNo})! Plot status updated to Booked.`,
        });
        setTimeout(() => {
          setSelectedRequest(null);
          setActionType(null);
          setFeedback(null);
        }, 1800);
        fetchRequests();
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to convert hold to booking.",
        });
      }
    } catch (err) {
      console.error("Convert booking error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Network error while converting hold to booking.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#5A0000]/10 text-[#5A0000]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Plot Approval, 48-Hour Holds &amp; Inquiries
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Review Associate 48-Hour Hold requests, auto-release expirations, inquiries, and booking conversions
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchRequests}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#430611] text-white text-sm font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh Database</span>
        </button>
      </div>

      {/* Customer Next Plot Inquiries (Forwarded by Original Associate) */}
      {nextPlotInquiries.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-slate-900">
              Customer Next Plot Inquiries ({nextPlotInquiries.length})
            </h2>
            <span className="text-xs text-slate-500">
              Route: Customer → Original Associate → Admin Approval → Verified Payment → Booking
            </span>
          </div>
          <div className="space-y-2.5">
            {nextPlotInquiries.map((inq) => (
              <div
                key={inq._id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">{inq.inquiryNo}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                      {inq.status}
                    </span>
                  </div>
                  <div className="font-bold text-slate-800">
                    Customer: {inq.customerName} ({inq.customerCode}) • Associate: {inq.assignedAssociateCode} • Original Booking: {inq.originalBookingNo || "—"}
                  </div>
                  <div className="text-slate-600">
                    Plot: <strong>{inq.siteName} — {inq.plotNumber}</strong> • Min Booking Amount: <strong>₹ {Number(inq.minimumBookingAmount || 0).toLocaleString("en-IN")}</strong>
                    {inq.holdExpiresAt && inq.status === "Awaiting Minimum Payment"
                      ? ` • 42h Hold Expires: ${new Date(inq.holdExpiresAt).toLocaleString("en-IN")}`
                      : ""}
                    {inq.confirmedBookingNo ? ` • Confirmed Booking: ${inq.confirmedBookingNo}` : ""}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {["Inquiry Submitted", "Associate Review", "Sent to Admin"].includes(inq.status) && (
                    <>
                      <button
                        type="button"
                        disabled={nextPlotActionId === inq._id}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Approve ${inq.inquiryNo} for Plot ${inq.plotNumber} and place it On Hold for 42 hours?`
                            )
                          ) {
                            return;
                          }
                          setNextPlotActionId(inq._id);
                          try {
                            const r = await api.put(`/bookings/next-plot-inquiries/${inq._id}/approve`, {});
                            setFeedback({ type: "success", message: r.data?.message || "Approved." });
                            fetchRequests();
                          } catch (e) {
                            setFeedback({ type: "error", message: e.response?.data?.message || "Failed to approve." });
                          } finally {
                            setNextPlotActionId("");
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        Approve Request
                      </button>
                      <button
                        type="button"
                        disabled={nextPlotActionId === inq._id}
                        onClick={async () => {
                          if (!window.confirm(`Reject ${inq.inquiryNo} for Plot ${inq.plotNumber}?`)) {
                            return;
                          }
                          const reason = window.prompt("Rejection remarks (optional):", "Rejected by Admin");
                          if (reason === null) return;
                          setNextPlotActionId(inq._id);
                          try {
                            const r = await api.put(`/bookings/next-plot-inquiries/${inq._id}/reject`, {
                              remarks: reason.trim() || "Rejected by Admin",
                            });
                            setFeedback({ type: "success", message: r.data?.message || "Rejected." });
                            fetchRequests();
                          } catch (e) {
                            setFeedback({ type: "error", message: e.response?.data?.message || "Failed to reject." });
                          } finally {
                            setNextPlotActionId("");
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        Reject Request
                      </button>
                    </>
                  )}
                  {inq.status === "Awaiting Minimum Payment" && (
                    <button
                      type="button"
                      disabled={nextPlotActionId === inq._id}
                      onClick={async () => {
                        const amtInput = window.prompt(
                          `Enter verified minimum booking payment received (Required >= ₹ ${Number(inq.minimumBookingAmount || 0).toLocaleString("en-IN")}):`,
                          String(inq.minimumBookingAmount || "")
                        );
                        if (!amtInput) return;
                        setNextPlotActionId(inq._id);
                        try {
                          const r = await api.put(
                            `/bookings/next-plot-inquiries/${inq._id}/confirm-booking`,
                            { amount: Number(amtInput), paymentStatus: "Success", paymentMode: "Cash" }
                          );
                          setFeedback({ type: "success", message: r.data?.message || "Booking confirmed." });
                          fetchRequests();
                        } catch (e) {
                          setFeedback({ type: "error", message: e.response?.data?.message || "Failed to confirm booking." });
                        } finally {
                          setNextPlotActionId("");
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#5A0000] hover:bg-[#430611] text-white font-bold cursor-pointer"
                    >
                      Verify Payment &amp; Confirm Booking
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "Pending", label: "Pending Hold Requests", count: pendingCount },
            { id: "Approved", label: "Active 48h Holds" },
            { id: "ConvertedToBooking", label: "Booked (Converted)" },
            { id: "Expired", label: "Expired Holds" },
            { id: "Inquiry", label: "Client Inquiries" },
            { id: "all", label: "All Records" },
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#5A0000] text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === "number" && tab.count > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-black ${
                      isActive
                        ? "bg-amber-400 text-amber-950"
                        : "bg-[#5A0000] text-white"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search plot, associate, client..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#f8fafc] text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#5A0000] focus:bg-white focus:outline-none transition-all"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm sm:text-base text-slate-400">
            <span className="inline-flex items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-[#5A0000]" />
              Syncing live requests with MongoDB...
            </span>
          </div>
        ) : requests.length === 0 ? (
          <div className="py-16 text-center text-sm sm:text-base text-slate-400">
            No {statusFilter !== "all" ? statusFilter.toLowerCase() : ""} records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-slate-800 text-xs font-extrabold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3.5 px-4">Plot Info</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Associate (ID &amp; Name)</th>
                  <th className="py-3.5 px-4">Client Details</th>
                  <th className="py-3.5 px-4">Remarks</th>
                  <th className="py-3.5 px-4">Date &amp; Time</th>
                  <th className="py-3.5 px-4">Status &amp; 48-Hour Timer</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((req) => {
                  const isHold = req.requestedAction === "Hold";
                  const isInquiry = req.requestedAction === "Inquiry";
                  const isPending = req.status === "Pending";
                  const isApproved = req.status === "Approved";
                  const isConverted = req.status === "ConvertedToBooking";
                  const isExpired = req.status === "Expired";
                  const isRejected = req.status === "Rejected";

                  const remaining = req.holdExpiresAt
                    ? formatRemainingHoldTime(req.holdExpiresAt)
                    : null;

                  return (
                    <tr key={req._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900 text-base">
                          Plot #{req.plotNumber}
                        </div>
                        <div className="text-xs text-slate-600 font-semibold flex items-center gap-1">
                          <Building className="w-3 h-3 text-slate-400" />
                          <span>{req.siteName}</span>
                          {req.sectorName && <span>• Sec {req.sectorName}</span>}
                          {req.blockName && <span>• Blk {req.blockName}</span>}
                        </div>
                        {req.plotSize && (
                          <div className="text-xs text-slate-500">
                            Size: {req.plotSize} ({req.areaSqFt} {req.unit})
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {isHold ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-700" />
                            Hold Request
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
                            <HelpCircle className="w-3 h-3 text-sky-700" />
                            Inquiry
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">
                          {req.associateName}
                        </div>
                        <div className="text-xs font-mono font-bold text-[#5A0000]">
                          ID: {req.associateCode}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">
                          {req.customerName}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{req.customerMobile}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                        {req.remarks ? (
                          <span className="italic truncate block" title={req.remarks}>
                            &quot;{req.remarks}&quot;
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {new Date(req.createdAt).toLocaleString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      <td className="py-3.5 px-4">
                        {isInquiry && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                            <CheckCircle className="w-3 h-3 text-sky-600" />
                            Inquiry Recorded
                          </span>
                        )}

                        {isHold && isPending && (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                              <Clock className="w-3 h-3 text-amber-600 animate-spin" />
                              On Hold (Pending Approval)
                            </span>
                            {remaining && !remaining.isExpired && (
                              <div className="text-xs font-bold text-amber-900">
                                {remaining.text}
                              </div>
                            )}
                          </div>
                        )}

                        {isHold && isApproved && (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                              <CheckCircle className="w-3 h-3 text-emerald-600" />
                              Hold Active
                            </span>
                            {remaining && !remaining.isExpired && (
                              <div className="text-xs font-bold text-amber-900">
                                {remaining.text}
                              </div>
                            )}
                          </div>
                        )}

                        {isHold && isConverted && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-50 text-purple-800 border border-purple-200 text-xs font-bold">
                              <BookmarkCheck className="w-3 h-3 text-purple-600" />
                              Booked
                            </span>
                            {req.bookingNo && (
                              <div className="text-xs font-mono font-bold text-slate-700 mt-0.5">
                                Bk: {req.bookingNo}
                              </div>
                            )}
                          </div>
                        )}

                        {isHold && isExpired && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold">
                              <Timer className="w-3 h-3 text-slate-500" />
                              Expired (48h)
                            </span>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Plot Released
                            </div>
                          </div>
                        )}

                        {isHold && isRejected && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-xs font-bold">
                              <XCircle className="w-3 h-3 text-rose-600" />
                              Rejected
                            </span>
                            {req.rejectionReason && (
                              <div className="text-xs text-rose-700 mt-0.5 max-w-xs truncate" title={req.rejectionReason}>
                                {req.rejectionReason}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {(isPending || isInquiry) && (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRequest(req);
                                setActionType("approve_hold");
                                setFeedback(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRequest(req);
                                setActionType("reject");
                                setRejectionReason("");
                                setFeedback(null);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}

                        {isHold && isApproved && (!remaining || !remaining.isExpired) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRequest(req);
                              setActionType("convert_booking");
                              setBookingFormData({
                                netAmount: req.totalAmount || "",
                                totalPaid: req.bookingAmount || "",
                                paymentMode: req.paymentMode || "Cash",
                                transactionRef: "",
                                remarks: "",
                              });
                              setFeedback(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#5A0000] hover:bg-[#430611] text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                          >
                            Convert to Booking
                          </button>
                        )}

                        {(!isPending && (!isApproved || (remaining && remaining.isExpired))) && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRequest(req);
                              setActionType("view");
                              setFeedback(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review, Approval & Booking Conversion Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-modal="true"
          >
            {/* Modal Header */}
            <div className="bg-[#5A0000] px-5 py-4 text-white flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-amber-300" />
                <h3 className="text-lg font-extrabold tracking-tight">
                  {actionType === "approve_hold"
                    ? `Approve & Book Plot #${selectedRequest.plotNumber}`
                    : actionType === "reject"
                    ? `Reject Hold Request: Plot #${selectedRequest.plotNumber}`
                    : actionType === "convert_booking"
                    ? `Convert Hold to Final Booking: Plot #${selectedRequest.plotNumber}`
                    : `Request Details: Plot #${selectedRequest.plotNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedRequest(null);
                  setActionType(null);
                  setFeedback(null);
                }}
                className="p-1 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                    feedback.type === "success"
                      ? "bg-emerald-50 text-emerald-900 border border-emerald-300"
                      : "bg-rose-50 text-rose-900 border border-rose-300"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {/* Summary Cards */}
              <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                  <div className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                    Plot Information
                  </div>
                  <div className="font-bold text-slate-900">
                    Plot #{selectedRequest.plotNumber}
                  </div>
                  <div className="text-slate-600">
                    {selectedRequest.siteName}
                    {selectedRequest.sectorName ? ` • Sec ${selectedRequest.sectorName}` : ""}
                    {selectedRequest.blockName ? ` • Blk ${selectedRequest.blockName}` : ""}
                  </div>
                  {selectedRequest.totalAmount > 0 && (
                    <div className="text-slate-700 font-bold">
                      Value: ₹{Number(selectedRequest.totalAmount).toLocaleString("en-IN")}
                    </div>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                  <div className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                    Associate Details
                  </div>
                  <div className="font-bold text-slate-900">
                    {selectedRequest.associateName}
                  </div>
                  <div className="text-[#5A0000] font-mono font-bold">
                    ID: {selectedRequest.associateCode}
                  </div>
                  <div className="pt-0.5">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
                      {selectedRequest.requestedAction}
                    </span>
                  </div>
                </div>

                <div className="col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
                  <div className="font-extrabold text-xs uppercase tracking-wider text-slate-400">
                    Client Details
                  </div>
                  <div className="font-bold text-slate-900">
                    {selectedRequest.customerName} • {selectedRequest.customerMobile}
                  </div>
                  {selectedRequest.remarks && (
                    <div className="text-slate-600 italic">
                      Remarks: &quot;{selectedRequest.remarks}&quot;
                    </div>
                  )}
                </div>
              </div>

              {/* ACTION FORM: APPROVE & BOOK */}
              {actionType === "approve_hold" && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-950 flex items-start gap-2.5">
                    <CheckCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>Approve &amp; Book Plot:</strong> Clicking Approve will immediately <strong>Book Plot #{selectedRequest.plotNumber}</strong> in MongoDB and generate a unique Booking ID.
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedRequest(null)}
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApproveHold(selectedRequest)}
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Booking Plot...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* ACTION FORM: REJECT */}
              {actionType === "reject" && (
                <form onSubmit={handleReject} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Reason for Rejection <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="e.g. Incomplete client verification, duplicate request, or invalid mobile..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActionType("view")}
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !rejectionReason.trim()}
                      className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {submitting ? "Rejecting..." : "Confirm Rejection"}
                    </button>
                  </div>
                </form>
              )}

              {/* ACTION FORM: CONVERT HOLD TO BOOKING */}
              {actionType === "convert_booking" && (
                <form onSubmit={handleConvertBooking} className="space-y-3">
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950 flex items-start gap-2">
                    <BookmarkCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <div>
                      <strong>Booking Conversion:</strong> You are receiving payment for this active hold. Submitting will create the Booking record, mark the Plot as <strong>Booked</strong>, and prevent this hold from auto-expiring.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Total Net Plot Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Plot value"
                        value={bookingFormData.netAmount}
                        onChange={(e) =>
                          setBookingFormData({
                            ...bookingFormData,
                            netAmount: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Payment Received / Advance (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        placeholder="Amount received"
                        value={bookingFormData.totalPaid}
                        onChange={(e) =>
                          setBookingFormData({
                            ...bookingFormData,
                            totalPaid: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Payment Mode
                      </label>
                      <select
                        value={bookingFormData.paymentMode}
                        onChange={(e) =>
                          setBookingFormData({
                            ...bookingFormData,
                            paymentMode: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Online">Online</option>
                        <option value="NEFT/RTGS">NEFT/RTGS</option>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                        Transaction / Cheque Ref
                      </label>
                      <input
                        type="text"
                        placeholder="Ref ID / Cheque #"
                        value={bookingFormData.transactionRef}
                        onChange={(e) =>
                          setBookingFormData({
                            ...bookingFormData,
                            transactionRef: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedRequest(null)}
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#5A0000] hover:bg-[#430611] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 shadow-xs"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Creating Booking...</span>
                        </>
                      ) : (
                        <>
                          <BookmarkCheck className="w-3.5 h-3.5" />
                          <span>Finalize Booking</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
