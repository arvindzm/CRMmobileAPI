import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Menu,
  Search,
  Bell,
  Settings,
  Clock,
  CheckCircle,
  XCircle,
  X,
  FileText,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { useLocation, Link, useNavigate } from "react-router-dom";
import api from "../../../services/api";

export default function AdminHeader({ setSidebarOpen, sidebarCollapsed }) {
  const location = useLocation();
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const [pendingCount, setPendingCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [perfNotifications, setPerfNotifications] = useState([]);
  const [perfUnreadCount, setPerfUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);

  // Review modal state
  const [modalRequest, setModalRequest] = useState(null);
  const [actionType, setActionType] = useState(null); // "approve" | "reject"
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [nextPlotActionId, setNextPlotActionId] = useState("");
  const [perfActionFeedback, setPerfActionFeedback] = useState(null);

  // Fetch count of pending plot approval requests + admin performance notifications
  const fetchPendingCount = useCallback(async () => {
    try {
      const [reqCountRes, perfRes] = await Promise.allSettled([
        api.get("/plot-requests/pending-count"),
        api.get("/club-performance/admin-notifications"),
      ]);
      if (
        reqCountRes.status === "fulfilled" &&
        reqCountRes.value.data?.success &&
        typeof reqCountRes.value.data.count === "number"
      ) {
        setPendingCount(reqCountRes.value.data.count);
      }
      if (perfRes.status === "fulfilled" && perfRes.value.data?.success) {
        setPerfUnreadCount(Number(perfRes.value.data.unreadCount || 0));
      }
    } catch {
      // Non-critical, ignore silent fail
    }
  }, []);

  // Fetch pending list for dropdown
  const fetchPendingList = useCallback(async () => {
    try {
      setLoadingNotifications(true);
      const [reqRes, perfRes] = await Promise.allSettled([
        api.get("/plot-requests?status=Pending"),
        api.get("/club-performance/admin-notifications"),
      ]);
      if (reqRes.status === "fulfilled" && reqRes.value.data?.success && Array.isArray(reqRes.value.data.requests)) {
        setPendingRequests(reqRes.value.data.requests.slice(0, 6)); // Top 6
        setPendingCount(reqRes.value.data.pendingCount ?? reqRes.value.data.requests.length);
      }
      if (perfRes.status === "fulfilled" && perfRes.value.data?.success) {
        setPerfNotifications((perfRes.value.data.notifications || []).slice(0, 8));
        setPerfUnreadCount(Number(perfRes.value.data.unreadCount || 0));
      }
    } catch {
      setPendingRequests([]);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  const handleMarkPerfNotifRead = async (notifId) => {
    try {
      const res = await api.patch(`/club-performance/admin-notifications/${notifId}/read`);
      setPerfNotifications((prev) =>
        prev.map((n) => (n._id === notifId ? { ...n, isRead: true } : n))
      );
      setPerfUnreadCount(Number(res.data?.unreadCount || 0));
    } catch {
      // ignore
    }
  };

  const handleMarkAllPerfNotifsRead = async () => {
    try {
      await api.patch("/club-performance/admin-notifications/read-all");
      setPerfNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setPerfUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleOpenNextPlotRequest = async (notif) => {
    if (!notif.isRead) {
      await handleMarkPerfNotifRead(notif._id);
    }
    setShowNotifications(false);
    navigate(
      notif.referenceId
        ? `/admin/plot-booking?inquiryId=${encodeURIComponent(notif.referenceId)}`
        : "/admin/plot-booking"
    );
  };

  const handleAdminNextPlotApprove = async (notif) => {
    if (!notif?.referenceId) return;
    if (
      !window.confirm(
        `Approve this Next Plot Request (${notif.referenceNo || ""}) and place the plot On Hold for 42 hours?`
      )
    ) {
      return;
    }
    setNextPlotActionId(notif._id);
    setPerfActionFeedback(null);
    try {
      const res = await api.put(`/bookings/next-plot-inquiries/${notif.referenceId}/approve`, {});
      if (!notif.isRead) {
        await handleMarkPerfNotifRead(notif._id);
      }
      setPerfActionFeedback({
        type: "success",
        message: res.data?.message || "Request approved and plot placed On Hold for 42 hours.",
      });
      await Promise.all([fetchPendingList(), fetchPendingCount()]);
    } catch (err) {
      setPerfActionFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to approve Next Plot Request.",
      });
    } finally {
      setNextPlotActionId("");
    }
  };

  const handleAdminNextPlotReject = async (notif) => {
    if (!notif?.referenceId) return;
    if (!window.confirm(`Reject this Next Plot Request (${notif.referenceNo || ""})?`)) {
      return;
    }
    const reason = window.prompt("Rejection remarks (optional):", "Rejected by Admin");
    if (reason === null) return;
    setNextPlotActionId(notif._id);
    setPerfActionFeedback(null);
    try {
      const res = await api.put(`/bookings/next-plot-inquiries/${notif.referenceId}/reject`, {
        remarks: reason.trim() || "Rejected by Admin",
      });
      if (!notif.isRead) {
        await handleMarkPerfNotifRead(notif._id);
      }
      setPerfActionFeedback({
        type: "success",
        message: res.data?.message || "Next Plot Request rejected.",
      });
      await Promise.all([fetchPendingList(), fetchPendingCount()]);
    } catch (err) {
      setPerfActionFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to reject Next Plot Request.",
      });
    } finally {
      setNextPlotActionId("");
    }
  };

  useEffect(() => {
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 20000); // Poll every 20s
    return () => clearInterval(interval);
  }, [fetchPendingCount]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDropdown = () => {
    if (!showNotifications) {
      fetchPendingList();
    }
    setShowNotifications((prev) => !prev);
  };

  const handleApprove = async (reqDoc) => {
    try {
      setActionLoading(true);
      setFeedback(null);
      const res = await api.put(`/plot-requests/${reqDoc._id}/approve`);
      if (res.data?.success) {
        setFeedback({
          type: "success",
          message: `Plot ${reqDoc.plotNumber} ${reqDoc.requestedAction} request approved successfully!`,
        });
        setTimeout(() => {
          setModalRequest(null);
          setActionType(null);
          setFeedback(null);
          fetchPendingList();
          fetchPendingCount();
        }, 1500);
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to approve request.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to approve request.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    if (!modalRequest) return;

    try {
      setActionLoading(true);
      setFeedback(null);
      const res = await api.put(`/plot-requests/${modalRequest._id}/reject`, {
        rejectionReason: rejectionReason.trim(),
      });
      if (res.data?.success) {
        setFeedback({
          type: "success",
          message: `Plot ${modalRequest.plotNumber} request rejected. Plot remains Available.`,
        });
        setTimeout(() => {
          setModalRequest(null);
          setActionType(null);
          setRejectionReason("");
          setFeedback(null);
          fetchPendingList();
          fetchPendingCount();
        }, 1500);
      } else {
        setFeedback({
          type: "error",
          message: res.data?.message || "Failed to reject request.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to reject request.",
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Dynamic breadcrumb title based on path
  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes("dashboard")) return "Dashboard";
    if (path.includes("team/tree")) return "Team Tree";
    if (path.includes("team/direct")) return "Team Direct";
    if (path.includes("associate/level-registration")) return "Level Registration";
    if (path.includes("associate/level-list")) return "Level Associate List";
    if (path.includes("associate/direct-registration")) return "Direct Registration";
    if (path.includes("associate/direct-list")) return "Direct Associate List";
    if (path.includes("project")) return "Project Master";
    if (path.includes("sector")) return "Sector Master";
    if (path.includes("block")) return "Block Master";
    if (path.includes("plot-size")) return "Plot Size Master";
    if (path.includes("plc")) return "PLC Master";
    if (path.includes("plot-booking") || path.includes("plot-requests"))
      return "Plot Approvals & Booking";
    if (path.includes("plot")) return "Plot Master";
    if (path.includes("bank")) return "Bank Management";
    return "Dashboard";
  };

  return (
    <header className="h-16 bg-white border-b border-slate-100 sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 lg:px-8 shadow-2xs">
      {/* Left side: Hamburger Toggle & Clean Breadcrumb */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden sm:flex items-center gap-1.5 text-xs font-semibold"
        >
          <Link
            to="/admin/dashboard"
            className="text-slate-400 hover:text-slate-700 transition-colors"
          >
            Home
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-[#0b4da2] font-bold tracking-tight">
            {getPageTitle()}
          </span>
        </nav>
      </div>

      {/* Right side: Search, Notifications, Settings */}
      <div className="flex items-center gap-3">
        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search associates, plots..."
            className="w-44 sm:w-64 md:w-80 bg-[#f8fafc] text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 pl-9 pr-3.5 py-2 rounded-xl border border-slate-200/80 focus:border-blue-500 focus:bg-white focus:outline-none transition-all"
          />
        </div>

        {/* Notifications Bell with Live Badge & Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={toggleDropdown}
            className={`p-2 rounded-xl transition-colors relative cursor-pointer ${
              showNotifications
                ? "bg-slate-100 text-slate-900"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
            aria-label="Plot Requests Notifications"
            title="Plot Approval Requests"
          >
            <Bell className="w-5 h-5" />
            {pendingCount + perfUnreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
                {pendingCount + perfUnreadCount > 9 ? "9+" : pendingCount + perfUnreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200 py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-slate-900 text-sm">
                    Plot Approval Requests
                  </h3>
                  {pendingCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold text-xs">
                      {pendingCount} Pending
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={fetchPendingList}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Refresh notifications"
                >
                  <Clock className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {loadingNotifications ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Loading pending requests...
                  </div>
                ) : pendingRequests.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">
                    No pending plot approval requests.
                  </div>
                ) : (
                  pendingRequests.map((item) => (
                    <div
                      key={item._id}
                      className="p-3.5 hover:bg-slate-50 transition-colors text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-black text-slate-900 text-sm">
                          Plot #{item.plotNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            item.requestedAction === "Book"
                              ? "bg-rose-100 text-rose-800"
                              : item.requestedAction === "Hold"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {item.requestedAction}
                        </span>
                      </div>

                      <div className="text-slate-600">
                        Site: <strong className="text-slate-800">{item.siteName}</strong>
                        {item.sectorName ? ` • Sec ${item.sectorName}` : ""}
                      </div>

                      <div className="text-slate-600">
                        Associate:{" "}
                        <strong className="text-slate-800">{item.associateName}</strong>{" "}
                        <span className="font-mono text-slate-400">({item.associateCode})</span>
                      </div>

                      <div className="text-slate-600">
                        Customer: <strong className="text-slate-800">{item.customerName}</strong>
                      </div>

                      {item.bookingAmount > 0 && (
                        <div className="text-slate-700 font-semibold">
                          Advance: ₹{Number(item.bookingAmount).toLocaleString("en-IN")}
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between">
                        <span className="text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setModalRequest(item);
                            setActionType("approve");
                            setFeedback(null);
                            setShowNotifications(false);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#5A0000] hover:bg-[#430611] text-white font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          Review &amp; Act
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-2.5 border-t border-slate-100 bg-slate-50/70 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    navigate("/admin/plot-booking");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A0000] hover:text-[#430611] cursor-pointer"
                >
                  <span>View All Plot Requests</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>

              {perfNotifications.length > 0 && (
                <div className="border-t border-slate-200">
                  <div className="px-4 py-2 bg-amber-50/70 flex items-center justify-between text-[11px] font-extrabold text-amber-900">
                    <span>Performance & Promotion Alerts</span>
                    <div className="flex items-center gap-2">
                      {perfUnreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllPerfNotifsRead}
                          className="text-blue-700 hover:underline cursor-pointer"
                        >
                          Mark All Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotifications(false);
                          navigate("/admin/reports/club-income-statement");
                        }}
                        className="text-[#5A0000] hover:underline cursor-pointer"
                      >
                        Open Associate Performance
                      </button>
                    </div>
                  </div>
                  {perfActionFeedback && (
                    <div
                      className={`px-3.5 py-2 text-[11px] font-semibold border-b ${
                        perfActionFeedback.type === "success"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {perfActionFeedback.message}
                    </div>
                  )}
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                    {perfNotifications.map((n) => (
                      <div
                        key={n._id}
                        className={`px-3.5 py-2.5 text-xs ${n.isRead ? "bg-white" : "bg-amber-50/40"}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{n.title}</span>
                          {!n.isRead && (
                            <button
                              type="button"
                              onClick={() => handleMarkPerfNotifRead(n._id)}
                              className="text-[10px] font-bold text-blue-700 hover:underline shrink-0 cursor-pointer"
                            >
                              Mark Read
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">{n.message}</p>
                        {n.type === "NEXT_PLOT_INQUIRY" && n.referenceId && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <button
                              type="button"
                              onClick={() => handleOpenNextPlotRequest(n)}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold cursor-pointer"
                            >
                              Open Request
                            </button>
                            <button
                              type="button"
                              disabled={nextPlotActionId === n._id}
                              onClick={() => handleAdminNextPlotApprove(n)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              Approve Request
                            </button>
                            <button
                              type="button"
                              disabled={nextPlotActionId === n._id}
                              onClick={() => handleAdminNextPlotReject(n)}
                              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              Reject Request
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Settings Gear */}
        <button
          type="button"
          className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors hidden sm:block cursor-pointer"
          aria-label="Settings"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>

      {/* Quick Review / Approval Modal from Header */}
      {modalRequest && (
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
                  {actionType === "approve"
                    ? `Approve Plot #${modalRequest.plotNumber}`
                    : `Reject Plot #${modalRequest.plotNumber}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalRequest(null);
                  setActionType(null);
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

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs sm:text-sm space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-base text-slate-900">
                    Plot #{modalRequest.plotNumber}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#5A0000]/10 text-[#5A0000] font-black text-xs">
                    Action: {modalRequest.requestedAction}
                  </span>
                </div>
                <div>
                  Site: <strong>{modalRequest.siteName}</strong>
                  {modalRequest.sectorName ? ` • Sec ${modalRequest.sectorName}` : ""}
                  {modalRequest.blockName ? ` • Blk ${modalRequest.blockName}` : ""}
                </div>
                <div>
                  Associate: <strong>{modalRequest.associateName}</strong> ({modalRequest.associateCode})
                </div>
                <div>
                  Customer: <strong>{modalRequest.customerName}</strong> ({modalRequest.customerMobile})
                </div>
                {modalRequest.bookingAmount > 0 && (
                  <div>
                    Advance Amount:{" "}
                    <strong className="text-[#5A0000]">
                      ₹{Number(modalRequest.bookingAmount).toLocaleString("en-IN")}
                    </strong>
                    {modalRequest.paymentMode ? ` • Mode: ${modalRequest.paymentMode}` : ""}
                  </div>
                )}
                {modalRequest.remarks && (
                  <div className="text-slate-500 italic">
                    Remarks: {modalRequest.remarks}
                  </div>
                )}
              </div>

              {actionType === "approve" ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    Confirming will place Plot #{modalRequest.plotNumber}{" "}
                    <strong>On Hold for exactly 48 hours</strong> in MongoDB. If payment/booking is not completed within 48 hours, it will automatically expire and release the plot.
                  </div>
                </div>
              ) : (
                <form onSubmit={handleReject} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                      Rejection Reason <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      rows={2}
                      required
                      placeholder="Reason for rejecting request..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/25 focus:border-[#5A0000]"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setActionType("approve")}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={actionLoading || !rejectionReason.trim()}
                      className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      {actionLoading ? "Rejecting..." : "Confirm Rejection"}
                    </button>
                  </div>
                </form>
              )}

              {actionType === "approve" && (
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActionType("reject")}
                    className="px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Reject instead
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setModalRequest(null)}
                      disabled={actionLoading}
                      className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApprove(modalRequest)}
                      disabled={actionLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>{actionLoading ? "Approving..." : "Approve Now"}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
