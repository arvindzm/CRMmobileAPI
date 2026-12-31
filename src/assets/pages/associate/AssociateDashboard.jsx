import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import adiShaktiLogo from "../../adi-shakti-logo.png";
import {
  Gauge,
  User,
  Users,
  TrendingUp,
  Banknote,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Building,
  CreditCard,
  FileText,
  Search,
  Filter,
  Download,
  Lock,
  Upload,
  Network,
  Share2,
  Send,
  Calendar,
  AlertCircle,
  Eye,
  Landmark,
  Loader2,
  RefreshCw,
  Wallet,
  Bell,
  CheckCheck,
} from "lucide-react";
import api, { API_ORIGIN } from "../../../services/api";
import { useFileUrl } from "../../../services/secureFiles";
import AssociateKycDocuments from "./AssociateKycDocuments";
import AssociateRegistration from "./AssociateRegistration";
import AssociateBookingList from "./AssociateBookingList";
import AssociatePlotAvailability from "./AssociatePlotAvailability";
import AssociatePayoutRequest from "./AssociatePayoutRequest";
import AssociatePayoutLedger from "./AssociatePayoutLedger";
import AssociatePayoutReport from "./AssociatePayoutReport";
import AssociateAdvanceList from "./AssociateAdvanceList";

export default function AssociateDashboard() {
  const navigate = useNavigate();

  // Current logged in user info (populated from backend DB)
  const storedUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
  const [associateName, setAssociateName] = useState(storedUser.name || "Associate");
  const [associateId, setAssociateId] = useState(
    (
      storedUser.loginId ||
      storedUser.associateCode ||
      storedUser.userId ||
      ""
    ).toUpperCase()
  );
  // Stored path (or a local preview); private KYC files are loaded with the login token.
  const [profilePicPath, setProfilePicUrl] = useState("");
  const profilePicUrl = useFileUrl(profilePicPath);
  const [kycStatus, setKycStatus] = useState("Pending");
  const [bankInfo, setBankInfo] = useState({
    bankName: "",
    bankBranch: "",
    accountNo: "",
    ifsc: "",
  });
  const [directTeam, setDirectTeam] = useState([]);
  const [downlineTeam, setDownlineTeam] = useState([]);
  const [myCustomers, setMyCustomers] = useState([]);
  const [businessBookings, setBusinessBookings] = useState([]);
  const [downlineSearch, setDownlineSearch] = useState("");
  const [selectedAssociateCustomers, setSelectedAssociateCustomers] = useState(null);
  const [nextPlotInquiries, setNextPlotInquiries] = useState([]);
  const [nextPlotLoading, setNextPlotLoading] = useState(false);
  const [forwardingInquiryId, setForwardingInquiryId] = useState("");
  const [nextPlotFeedback, setNextPlotFeedback] = useState(null);

  const [profileForm, setProfileForm] = useState({
    firstName: storedUser.firstName || (storedUser.name ? storedUser.name.split(" ")[0] : ""),
    lastName: storedUser.lastName || (storedUser.name ? storedUser.name.split(" ").slice(1).join(" ") : ""),
    mobileNo: "",
    email: storedUser.email || "",
    accountNo: "",
    bankName: "",
    bankBranch: "",
    ifsc: "",
  });
  const [profilePicFile, setProfilePicFile] = useState(null);
  const [profileFeedback, setProfileFeedback] = useState({ type: "", message: "" });
  const [profileSaving, setProfileSaving] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordFeedback, setPasswordFeedback] = useState({ type: "", message: "" });
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Active module view ('dashboard' or submodule id)
  const [activeTab, setActiveTab] = useState("dashboard");

  // Accordion state for sidebar menus
  const [openMenus, setOpenMenus] = useState({
    profile: false,
    team: false,
    business: false,
    accounts: false,
  });

  // Mobile sidebar open state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Stats data populated dynamically from backend
  const [stats, setStats] = useState({
    totalDirect: "0",
    totalDownline: "0",
    totalPlotSales: "0",
    totalBusiness: "0.00",
    currentLevel: "—",
    levelIncome: "0",
    tds: "0",
    adminCharge: "0",
    netAmount: "0",
    advancePayment: "0.00",
    totalCustomers: "0",
    directCustomersCount: "0",
    teamCustomersCount: "0",
    availableWalletBalance: "0",
    directBusiness: "0.00",
    teamBusiness: "0.00",
    directCommission: "0.00",
    overrideCommission: "0.00",
  });
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");
  const notifDropdownRef = useRef(null);
  const [recentAdvances, setRecentAdvances] = useState([]);
  const [myPerformance, setMyPerformance] = useState(null);

  const toggleMenu = (menuKey) => {
    setOpenMenus((prev) => ({
      ...prev,
      [menuKey]: !prev[menuKey],
    }));
  };

  const handleLogout = () => {
    localStorage.removeItem("currentUser");
    localStorage.removeItem("token");
    navigate("/login");
  };

  const selectModule = (tabKey, parentMenuKey) => {
    setActiveTab(tabKey);
    setSidebarOpen(false);
    if (parentMenuKey) {
      setOpenMenus((prev) => ({ ...prev, [parentMenuKey]: true }));
    }
  };

  // Nav items structure matching the images
  const navigationModules = [
    {
      id: "dashboard",
      title: "Dashboard",
      icon: Gauge,
      isSingle: true,
    },
    {
      id: "profile",
      title: "My Profile",
      icon: User,
      subItems: [
        { id: "profile-update", title: "Update Profile" },
        { id: "profile-kyc", title: "KYC Documents" },
        { id: "profile-password", title: "Change Password" },
      ],
    },
    {
      id: "team",
      title: "My Team",
      icon: Users,
      subItems: [
        { id: "team-register", title: "Associate Registration" },
        { id: "team-direct", title: "Direct List" },
        { id: "team-downline", title: "Downline List" },
        { id: "team-tree", title: "Tree View" },
        { id: "team-binary", title: "Binary Tree View" },
      ],
    },
    {
      id: "business",
      title: "Business & Bookings",
      icon: TrendingUp,
      subItems: [
        { id: "biz-bookings", title: "Booking List" },
        { id: "biz-report", title: "Business Report" },
        { id: "biz-plots", title: "Plot Availability" },
        { id: "biz-next-plot-inquiries", title: "Next Plot Inquiries" },
      ],
    },
    {
      id: "accounts",
      title: "Accounts & Payout",
      icon: Banknote,
      subItems: [
        { id: "acc-request", title: "Payout Request" },
        { id: "acc-ledger", title: "Payout Ledger" },
        { id: "acc-report", title: "Payout Report" },
        { id: "acc-advance", title: "Advance Payment List" },
      ],
    },
  ];

  const formatJoiningDateTime = (dateVal) => {
    if (!dateVal) return "—";
    const d = new Date(dateVal);
    if (Number.isNaN(d.getTime())) return "—";
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const month = months[d.getMonth()];
    const day = d.getDate();
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${month} ${day} ${year} ${hours}:${minutes}${ampm}`;
  };

  // Fetch all live data for logged-in associate directly from MongoDB
  const fetchAssociateData = async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const [
        meRes,
        dashboardRes,
        kycRes,
        directRes,
        downlineRes,
        bookingsRes,
        customersRes,
        notificationsRes,
        advancesRes,
        perfRes,
      ] = await Promise.allSettled([
        api.get("/auth/me"),
        api.get("/associates/me/dashboard"),
        api.get("/associates/me/kyc"),
        api.get("/associates/team/direct"),
        api.get("/associates/team/downline"),
        api.get("/bookings/associate"),
        api.get("/customers/my-customers"),
        api.get("/associates/me/notifications"),
        api.get("/associates/me/advances"),
        api.get("/club-performance/me"),
      ]);

      if (meRes.status === "fulfilled" && meRes.value.data?.user) {
        const usr = meRes.value.data.user;
        if (usr.name) setAssociateName(usr.name);
        if (usr.loginId) setAssociateId(String(usr.loginId).toUpperCase());
      }

      if (dashboardRes.status === "fulfilled" && dashboardRes.value.data?.success) {
        const { profile, stats: dbStats } = dashboardRes.value.data;
        if (profile) {
          if (profile.name) setAssociateName(profile.name);
          if (profile.associateCode) setAssociateId(profile.associateCode);
          if (profile.kycStatus) setKycStatus(profile.kycStatus);
          if (profile.profilePic) {
            const pic = profile.profilePic;
            setProfilePicUrl(pic.startsWith("http") ? pic : `${API_ORIGIN}${pic}`);
          }
          setProfileForm({
            firstName: profile.firstName || (profile.name ? profile.name.split(" ")[0] : ""),
            lastName: profile.lastName || (profile.name ? profile.name.split(" ").slice(1).join(" ") : ""),
            mobileNo: profile.mobileNo || "",
            email: profile.email || "",
            accountNo: profile.accountNo || "",
            bankName: profile.bankName || "",
            bankBranch: profile.bankBranch || "",
            ifsc: profile.ifsc || "",
          });
          if (profile.bankName || profile.accountNo) {
            setBankInfo({
              bankName: profile.bankName || "",
              bankBranch: profile.bankBranch || "",
              accountNo: profile.accountNo || "",
              ifsc: profile.ifsc || "",
            });
          }
        }
        if (dbStats) {
          setStats((prev) => ({ ...prev, ...dbStats }));
        }
      }

      if (kycRes.status === "fulfilled" && kycRes.value.data?.kyc) {
        const kyc = kycRes.value.data.kyc;
        setKycStatus(kyc.kycStatus || "Pending");
        if (kyc.kycDocuments?.profilePic) {
          const pic = kyc.kycDocuments.profilePic;
          setProfilePicUrl(pic.startsWith("http") ? pic : `${API_ORIGIN}${pic}`);
        }
        if (kyc.bankName || kyc.accountNo) {
          setBankInfo((prev) => ({
            bankName: prev.bankName || kyc.bankName || "",
            bankBranch: prev.bankBranch || kyc.bankBranch || "",
            accountNo: prev.accountNo || kyc.accountNo || "",
            ifsc: prev.ifsc || kyc.ifsc || "",
          }));
        }
        if (kyc) {
          setProfileForm((prev) => ({
            firstName: prev.firstName || kyc.firstName || "",
            lastName: prev.lastName || kyc.lastName || "",
            mobileNo: prev.mobileNo || kyc.mobileNo || "",
            email: prev.email || kyc.email || "",
            accountNo: prev.accountNo || kyc.accountNo || "",
            bankName: prev.bankName || kyc.bankName || "",
            bankBranch: prev.bankBranch || kyc.bankBranch || "",
            ifsc: prev.ifsc || kyc.ifsc || "",
          }));
        }
      }

      if (directRes.status === "fulfilled" && Array.isArray(directRes.value.data?.associates)) {
        const directList = directRes.value.data.associates;
        setDirectTeam(directList);
        setStats((prev) => ({
          ...prev,
          totalDirect: String(directList.length),
        }));
      }

      if (downlineRes.status === "fulfilled" && Array.isArray(downlineRes.value.data?.associates)) {
        const downlineList = downlineRes.value.data.associates;
        setDownlineTeam(downlineList);
        setStats((prev) => ({
          ...prev,
          totalDownline: String(downlineList.length),
        }));
      }

      if (bookingsRes.status === "fulfilled" && Array.isArray(bookingsRes.value.data?.bookings)) {
        setBusinessBookings(bookingsRes.value.data.bookings);
      }

      if (customersRes.status === "fulfilled" && Array.isArray(customersRes.value.data?.customers)) {
        setMyCustomers(customersRes.value.data.customers);
      }

      if (notificationsRes.status === "fulfilled" && notificationsRes.value.data?.success) {
        setNotifications(
          Array.isArray(notificationsRes.value.data.notifications)
            ? notificationsRes.value.data.notifications
            : []
        );
        setUnreadNotificationCount(
          Number(notificationsRes.value.data.unreadCount || 0)
        );
      }

      if (advancesRes.status === "fulfilled" && Array.isArray(advancesRes.value.data?.advances)) {
        setRecentAdvances(advancesRes.value.data.advances);
      }
      if (perfRes.status === "fulfilled" && perfRes.value.data?.success) {
        setMyPerformance(perfRes.value.data);
      }
    } catch {
      // Keep initial empty state if backend request fails
    } finally {
      if (isManual) setRefreshing(false);
    }
  };

  const refreshTeamData = () => fetchAssociateData(false);
  const refreshDashboardSummary = () => fetchAssociateData(false);

  useEffect(() => {
    fetchAssociateData(false);
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileFeedback({ type: "", message: "" });
    try {
      setProfileSaving(true);
      const payload = new FormData();
      payload.append("firstName", profileForm.firstName || "");
      payload.append("lastName", profileForm.lastName || "");
      payload.append("fullName", `${profileForm.firstName || ""} ${profileForm.lastName || ""}`.trim());
      payload.append("mobileNo", profileForm.mobileNo || "");
      payload.append("email", profileForm.email || "");
      payload.append("accountNo", profileForm.accountNo || "");
      payload.append("bankName", profileForm.bankName || "");
      payload.append("bankBranch", profileForm.bankBranch || "");
      payload.append("ifsc", (profileForm.ifsc || "").toUpperCase());

      if (profilePicFile) {
        payload.append("profilePic", profilePicFile);
      }

      const res = await api.put("/associates/me/profile", payload, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success) {
        const updated = res.data.profile;
        const fullName = `${updated.firstName || ""} ${updated.lastName || ""}`.trim() || updated.name;
        if (fullName) setAssociateName(fullName);
        if (updated.profilePic) {
          const pic = updated.profilePic;
          setProfilePicUrl(pic.startsWith("http") ? pic : `${API_ORIGIN}${pic}`);
        }
        if (updated.bankName || updated.accountNo) {
          setBankInfo({
            bankName: updated.bankName || "",
            bankBranch: updated.bankBranch || "",
            accountNo: updated.accountNo || "",
            ifsc: updated.ifsc || "",
          });
        }
        setProfileFeedback({
          type: "success",
          message: res.data.message || "Profile details updated and saved successfully in database.",
        });
      }
    } catch (err) {
      setProfileFeedback({
        type: "error",
        message: err.response?.data?.message || "Unable to update profile in database.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleMarkNotificationRead = async (notifId) => {
    try {
      const res = await api.patch(`/associates/me/notifications/${notifId}/read`);
      if (res.data?.success) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === notifId ? { ...n, isRead: true } : n))
        );
        setUnreadNotificationCount(Number(res.data.unreadCount || 0));
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      const res = await api.patch("/associates/me/notifications/read-all");
      if (res.data?.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        setUnreadNotificationCount(0);
      }
    } catch {
      // Ignore transient error
    }
  };

  const fetchMyNotifications = async () => {
    try {
      setNotifLoading(true);
      setNotifError("");
      const res = await api.get("/associates/me/notifications");
      if (res.data?.success) {
        setNotifications(Array.isArray(res.data.notifications) ? res.data.notifications : []);
        setUnreadNotificationCount(Number(res.data.unreadCount || 0));
      } else {
        setNotifError(res.data?.message || "Unable to load notifications.");
      }
    } catch (err) {
      setNotifError(err.response?.data?.message || "Unable to load notifications.");
    } finally {
      setNotifLoading(false);
    }
  };

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordFeedback({ type: "", message: "" });
    try {
      setPasswordSaving(true);
      const res = await api.put("/associates/me/password", passwordForm);
      if (res.data?.success) {
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setPasswordFeedback({
          type: "success",
          message: res.data.message || "Password updated successfully.",
        });
      }
    } catch (err) {
      setPasswordFeedback({
        type: "error",
        message: err.response?.data?.message || "Unable to update password.",
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col font-sans text-slate-800 antialiased">
      {/* Mobile Header Bar */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <img
            src={adiShaktiLogo}
            alt="Adi Shakti"
            className="w-8 h-8 object-contain rounded-lg bg-white p-0.5 border border-slate-100 shadow-xs shrink-0"
          />
          <div>
            <h2 className="text-base font-black text-slate-900 leading-tight">
              Ādi Shakti
            </h2>
            <p className="text-[10px] font-bold text-amber-700 tracking-wider uppercase">
              COLONISER & HOMEBUILDERS
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 w-64 sm:w-72 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } shadow-sm lg:shadow-none`}
        >
          {/* Top Logo & Branding */}
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center gap-3">
              <img
                src={adiShaktiLogo}
                alt="Adi Shakti"
                className="w-10 h-10 object-contain rounded-lg bg-white p-0.5 border border-slate-100 shadow-xs shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-[#1e293b] tracking-tight leading-tight">
                  Ādi Shakti
                </h1>
                <p className="text-[10px] font-extrabold text-[#b8860b] uppercase tracking-wider mt-0.5">
                  COLONISER &amp; HOMEBUILDERS
                </p>
              </div>
            </div>

            {/* Navigation Menu */}
            <nav className="p-3 space-y-1.5 overflow-y-auto max-h-[calc(100vh-170px)]">
              {navigationModules.map((item) => {
                const Icon = item.icon;

                // Single Item (e.g. Dashboard)
                if (item.isSingle) {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectModule(item.id)}
                      className={`group w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#580816] text-white shadow-sm"
                          : "text-slate-700 hover:bg-[#580816] hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? "text-white" : "text-slate-500 group-hover:text-white"
                        }`}
                      />
                      <span>{item.title}</span>
                    </button>
                  );
                }

                // Collapsible Dropdown Menu
                const isExpanded = openMenus[item.id];
                const hasActiveSub = item.subItems.some((s) => s.id === activeTab);

                return (
                  <div key={item.id} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleMenu(item.id)}
                      className={`group w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold text-sm transition-all cursor-pointer ${
                        hasActiveSub
                          ? "bg-[#580816] text-white font-bold shadow-sm"
                          : isExpanded
                            ? "bg-[#580816]/10 text-[#580816] font-bold hover:bg-[#580816] hover:text-white"
                            : "text-slate-700 hover:bg-[#580816] hover:text-white"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            hasActiveSub
                              ? "text-white"
                              : isExpanded
                                ? "text-[#580816] group-hover:text-white"
                                : "text-slate-500 group-hover:text-white"
                          }`}
                        />
                        <span className="truncate">{item.title}</span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            hasActiveSub
                              ? "text-white"
                              : isExpanded
                                ? "text-[#580816] group-hover:text-white"
                                : "text-slate-400 group-hover:text-white"
                          }`}
                        />
                      ) : (
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            hasActiveSub
                              ? "text-white"
                              : "text-slate-400 group-hover:text-white"
                          }`}
                        />
                      )}
                    </button>

                    {/* Submenu Accordion */}
                    {isExpanded && (
                      <div className="pl-4 pr-1 py-1 space-y-1">
                        {item.subItems.map((sub) => {
                          const isSubActive = activeTab === sub.id;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => selectModule(sub.id, item.id)}
                              className={`group w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all text-left cursor-pointer ${
                                isSubActive
                                  ? "bg-[#580816] text-white font-bold shadow-xs"
                                  : "text-slate-600 hover:bg-[#580816] hover:text-white"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                                  isSubActive
                                    ? "bg-white"
                                    : "bg-slate-300 group-hover:bg-white"
                                }`}
                              />
                              <span className="truncate">{sub.title}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </div>

          {/* Bottom Associate User Profile Card */}
          <div className="p-3 border-t border-slate-100 bg-white">
            <div className="flex items-center justify-between gap-2.5 bg-slate-50/80 p-2.5 rounded-xl border border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full border border-emerald-600 bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
                  {profilePicUrl ? (
                    <img src={profilePicUrl} alt={associateName} className="w-full h-full object-cover" />
                  ) : (
                    associateName.substring(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                    {associateName}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                    Associate ({associateId})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-[#580816] rounded-lg transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto flex flex-col justify-between p-4 sm:p-6 lg:p-8">
          <div>
            {/* Top Bar (Breadcrumbs & Title with Live Refresh) */}
            <div className="flex flex-wrap items-center justify-between pb-5 mb-5 border-b border-slate-200/60 gap-3">
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                  Associate Dashboard
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 font-medium">
                  Live real-time data synchronized with MongoDB database
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {/* Notification Bell Dropdown */}
                <div className="relative z-[70]" ref={notifDropdownRef}>
                  <button
                    type="button"
                    onClick={() => {
                      const nextState = !notifOpen;
                      setNotifOpen(nextState);
                      if (nextState) {
                        fetchMyNotifications();
                      }
                    }}
                    className="relative inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#580816]/30 text-[#580816] shadow-2xs transition-all cursor-pointer"
                    title="Notifications"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4 text-[#580816]" />
                    {unreadNotificationCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                        {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl z-[70] overflow-hidden">
                      <div className="px-4 py-3 bg-[#580816] text-white flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bell className="w-4 h-4 text-white" />
                          <span className="text-sm font-bold text-white">Notifications</span>
                          {unreadNotificationCount > 0 && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white/20 text-white">
                              {unreadNotificationCount} New
                            </span>
                          )}
                        </div>
                        {unreadNotificationCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllNotificationsRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 bg-white text-slate-900">
                        {notifLoading ? (
                          <div className="p-6 text-center text-xs text-slate-600 font-medium">
                            Loading notifications...
                          </div>
                        ) : notifError ? (
                          <div className="p-4 text-center text-xs text-rose-700 bg-rose-50 font-semibold">
                            {notifError}
                          </div>
                        ) : notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-500">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((notif) => (
                            <div
                              key={notif._id}
                              onClick={async () => {
                                if (!notif.isRead) handleMarkNotificationRead(notif._id);
                                if (notif.type === "NEXT_PLOT_INQUIRY") {
                                  setActiveTab("biz-next-plot-inquiries");
                                  setNotifOpen(false);
                                  setNextPlotLoading(true);
                                  try {
                                    const res = await api.get("/associates/me/next-plot-inquiries");
                                    setNextPlotInquiries(res.data?.inquiries || []);
                                  } catch {
                                    // non-blocking
                                  } finally {
                                    setNextPlotLoading(false);
                                  }
                                }
                              }}
                              className={`p-3.5 text-left transition-colors cursor-pointer ${
                                notif.isRead
                                  ? "bg-white hover:bg-slate-50"
                                  : "bg-amber-50/80 hover:bg-amber-100/70"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900">
                                  {notif.title}
                                </p>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                                    notif.isRead
                                      ? "bg-slate-100 text-slate-600"
                                      : "bg-rose-100 text-rose-700"
                                  }`}
                                >
                                  {notif.isRead ? "Read" : "Unread"}
                                </span>
                              </div>
                              <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                                {notif.message}
                              </p>
                              <div className="flex items-center justify-between mt-1.5 text-[11px] text-slate-500">
                                <span>
                                  {notif.createdAt
                                    ? formatDateTime(notif.createdAt)
                                    : ""}
                                </span>
                                {notif.referenceNo && (
                                  <span className="font-semibold text-[#580816]">
                                    {notif.referenceNo}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fetchAssociateData(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-60"
                  title="Refresh all data directly from database"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#580816] ${refreshing ? "animate-spin" : ""}`} />
                  <span>{refreshing ? "Fetching..." : "Refresh Live Data"}</span>
                </button>
                <div className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hidden sm:inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  DB Connected
                </div>
              </div>
            </div>

            {/* When Dashboard Tab is Active */}
            {activeTab === "dashboard" && (
              <div className="space-y-6">
                {/* Greeting Heading */}
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#580816] tracking-tight">
                    Welcome Back, {associateName}
                  </h2>
                </div>

                {/* KYC Alert Notification Box */}
                {kycStatus !== "Verified" &&
                  kycStatus !== "Submitted" &&
                  kycStatus !== "Completed" && (
                  <div
                    onClick={() => selectModule("profile-kyc", "profile")}
                    className="bg-[#fff5f5] hover:bg-rose-50/90 transition-colors rounded-xl border border-rose-200/80 border-l-4 border-l-[#580816] p-4 sm:p-5 shadow-2xs cursor-pointer flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-bold text-sm sm:text-base text-[#580816] leading-relaxed">
                        Note: Please update your KYC Details, otherwise your payout will not be released.
                      </p>
                      <p className="font-medium text-xs sm:text-sm text-[#580816]/90 mt-1 leading-relaxed">
                        नोट: कृपया अपना KYC अपडेट करें अन्यथा आपका भुगतान जारी नहीं किया जाएगा।
                      </p>
                    </div>
                    <span className="shrink-0 px-3.5 py-2 rounded-lg bg-[#580816] text-white text-xs sm:text-sm font-bold">
                      Update KYC
                    </span>
                  </div>
                )}

                {/* Metrics 9 Stat Cards Grid (4 Columns) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                  {/* 1. TOTAL DIRECT (Dark Maroon - Clickable Direct List Preview) */}
                  <button
                    type="button"
                    onClick={() => selectModule("team-direct", "team")}
                    className="bg-[#580816] hover:bg-[#480612] hover:-translate-y-0.5 transition-all rounded-xl p-5 text-white text-left shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b88a38]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                        TOTAL DIRECT
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/15 text-amber-200">
                        Direct List
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="mt-2 space-y-1.5 w-full">
                      <span className="block text-2xl sm:text-3xl font-black text-white leading-none">
                        {stats.totalDirect}
                      </span>

                      {directTeam.length === 0 ? (
                        <p className="text-xs sm:text-sm text-white/80">
                          No direct associates yet
                        </p>
                      ) : (
                        <div className="space-y-0.5 pt-1 border-t border-white/15">
                          {directTeam.slice(0, 2).map((member) => (
                            <p
                              key={member.id || member.associateCode}
                              className="text-[13px] text-white/90 truncate flex items-center justify-between gap-2"
                            >
                              <span className="truncate font-semibold capitalize">
                                {member.name || "Associate"}
                              </span>
                              <span className="font-mono text-xs text-amber-200 shrink-0">
                                {member.associateCode}
                              </span>
                            </p>
                          ))}
                          {directTeam.length > 2 && (
                            <p className="text-xs font-bold text-amber-200/90">
                              +{directTeam.length - 2} more in Direct List
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  {/* 2. TOTAL DOWNLINE (Gold Ochre - Clickable Downline List Preview) */}
                  <button
                    type="button"
                    onClick={() => selectModule("team-downline", "team")}
                    className="bg-[#b88a38] hover:bg-[#9e752d] hover:-translate-y-0.5 transition-all rounded-xl p-5 text-white text-left shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#580816]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                        TOTAL DOWNLINE
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/20 text-white">
                        Downline List
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2 leading-none">
                      {stats.totalDownline}
                    </span>
                  </button>

                  {/* 3. TOTAL BUSINESS (Dark Maroon) */}
                  <div className="bg-[#580816] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      TOTAL BUSINESS
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2">
                      {stats.totalBusiness}
                    </span>
                  </div>

                  {/* 3b. TOTAL PLOT SALES (Dark Navy / Slate) */}
                  <div className="bg-[#233044] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      TOTAL PLOT SALES
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2 leading-none">
                      {stats.totalPlotSales || (businessBookings ? businessBookings.length : 0)}
                    </span>
                  </div>

                  {/* 4. CURRENT LEVEL (Gold Ochre) */}
                  <div className="bg-[#b88a38] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      CURRENT LEVEL
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white mt-2 truncate">
                      {stats.currentLevel}
                    </span>
                  </div>

                  {/* 5. TOTAL CUSTOMERS (Dark Navy / Slate) */}
                  <div className="bg-[#233044] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                        TOTAL CUSTOMERS
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-white/15 text-sky-200">
                        <Users className="w-3 h-3" />
                        Live DB
                      </span>
                    </div>
                    <div className="mt-2 space-y-1">
                      <span className="text-2xl sm:text-3xl font-black text-white leading-none">
                        {stats.totalCustomers || (myCustomers.length + Number(stats.teamCustomersCount || 0))}
                      </span>
                      <p className="text-xs text-sky-200/90 font-medium truncate">
                        {stats.directCustomersCount || myCustomers.length} Direct • {stats.teamCustomersCount || 0} Downline
                      </p>
                    </div>
                  </div>

                  {/* 6. LEVEL INCOME (Dark Maroon) */}
                  <div className="bg-[#580816] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      LEVEL INCOME
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2">
                      ₹{Number(stats.levelIncome || 0).toLocaleString("en-IN")}
                    </span>
                  </div>

                  {/* 7. TDS (Dark Navy / Slate) */}
                  <div className="bg-[#233044] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      TDS
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2">
                      ₹{Number(stats.tds || 0).toLocaleString("en-IN")}
                    </span>
                  </div>

                  {/* 8. ADMIN CHARGE (Dark Maroon) */}
                  <div className="bg-[#580816] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      ADMIN CHARGE
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2">
                      ₹{Number(stats.adminCharge || 0).toLocaleString("en-IN")}
                    </span>
                  </div>

                  {/* 9. NET AMOUNT (Gold Ochre) */}
                  <div className="bg-[#b88a38] rounded-xl p-5 text-white shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px]">
                    <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                      NET AMOUNT
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-white mt-2">
                      ₹{Number(stats.netAmount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>

                  {/* 10. WALLET BALANCE (Dark Maroon - Clickable Payout Request) */}
                  <button
                    type="button"
                    onClick={() => selectModule("acc-request", "accounts")}
                    className="bg-[#580816] hover:bg-[#480612] hover:-translate-y-0.5 transition-all rounded-xl p-5 text-white text-left shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b88a38]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                        WALLET BALANCE
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-full bg-white/15 text-emerald-200">
                        Request Payout
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 space-y-1">
                      <span className="text-2xl sm:text-3xl font-black text-white leading-none">
                        ₹{Number(stats.availableWalletBalance || 0).toLocaleString("en-IN")}
                      </span>
                      <p className="text-xs text-emerald-200/90 font-medium">
                        Available for withdrawal (Paid: ₹{Number(stats.paidPayoutTotal || 0).toLocaleString("en-IN")})
                      </p>
                    </div>
                  </button>

                  {/* 11. ADVANCE PAYMENT (Dark Navy / Slate - Clickable Advance List) */}
                  <button
                    type="button"
                    onClick={() => selectModule("acc-advance", "accounts")}
                    className="bg-[#233044] hover:bg-[#1a2536] hover:-translate-y-0.5 transition-all rounded-xl p-5 text-white text-left shadow-md shadow-black/5 flex flex-col justify-between min-h-[105px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b88a38]"
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="text-xs sm:text-[13px] font-bold tracking-wider uppercase text-white/90">
                        ADVANCE PAYMENT
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold px-2 py-0.5 rounded-full bg-white/15 text-amber-200">
                        View List
                        <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="mt-2 space-y-1">
                      <span className="text-2xl sm:text-3xl font-black text-white leading-none">
                        ₹{Number(stats.advancePayment || 0).toLocaleString("en-IN")}
                      </span>
                      {recentAdvances.length > 0 && (
                        <p className="text-xs text-slate-300 font-medium truncate">
                          Latest: {recentAdvances[0].advanceNo} ({recentAdvances[0].paymentMode} • {recentAdvances[0].status})
                        </p>
                      )}
                    </div>
                  </button>
                </div>

                {/* 10. BANK DETAILS CARD (Synced from Master > Bank / MongoDB) */}
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center">
                        <Landmark size={20} />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          Bank Account Details
                        </h3>
                        <p className="text-xs text-slate-500">
                          Registered bank details used for payout settlements
                        </p>
                      </div>
                    </div>

                    {bankInfo.accountNo ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
                        <CheckCircle2 size={14} /> Active & Linked
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1.5">
                        <AlertCircle size={14} /> Pending Linking
                      </span>
                    )}
                  </div>

                  {bankInfo.accountNo ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Bank Name
                        </p>
                        <p className="text-sm sm:text-base font-black text-slate-900 mt-1">
                          {bankInfo.bankName || "—"}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Account Number
                        </p>
                        <p className="text-sm sm:text-base font-black text-slate-900 font-mono mt-1">
                          {bankInfo.accountNo || "—"}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          IFSC Code
                        </p>
                        <p className="text-sm sm:text-base font-black text-[#5A0000] font-mono mt-1">
                          {bankInfo.ifsc || "—"}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          Branch
                        </p>
                        <p className="text-sm sm:text-base font-bold text-slate-800 mt-1">
                          {bankInfo.bankBranch || "—"}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-4 text-center py-6 text-slate-500">
                      <CreditCard className="mx-auto text-slate-300 mb-2" size={32} />
                      <p className="text-sm font-semibold text-slate-700">
                        No bank details linked to this associate ID yet.
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Bank details added by Admin in Bank Master will automatically appear here.
                      </p>
                    </div>
                  )}
                </div>

              {/* Performance Targets, Ranking, Awards & Promotion History */}
              {myPerformance && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <h3 className="text-base font-extrabold text-slate-900">
                      Performance Targets, Ranking & Awards
                    </h3>
                    {myPerformance.monthly && (
                      <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                        {myPerformance.monthly.rank != null
                          ? `Current Rank: #${myPerformance.monthly.rank} (${myPerformance.monthly.associateType})`
                          : `Rank: Unranked (${myPerformance.monthly.associateType})`}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[
                      { title: "Monthly Target Progress", item: myPerformance.monthly },
                      { title: "Six-Month Target Progress", item: myPerformance.sixMonth },
                    ].map(({ title, item }) => (
                      <div key={title} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                          <span>{title}</span>
                          <span>{item?.periodLabel || "Current"}</span>
                        </div>
                        {item && item.targetAmount > 0 ? (
                          <>
                            <div className="flex items-center justify-between text-xs">
                              <span>
                                Achieved: <strong>Rs. {Number(item.achievedBusiness || 0).toLocaleString("en-IN")}</strong> / Rs. {Number(item.targetAmount).toLocaleString("en-IN")}
                              </span>
                              <span className="font-extrabold text-emerald-700">
                                {item.achievementPercentage}%
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  item.achieved ? "bg-emerald-600" : "bg-[#580816]"
                                }`}
                                style={{ width: `${Math.min(100, item.achievementPercentage || 0)}%` }}
                              />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span>Status: <strong>{item.targetStatus}</strong></span>
                              <span>
                                Promotion:{" "}
                                <strong
                                  className={
                                    item.promotionRequestStatus === "Pending"
                                      ? "text-amber-700"
                                      : item.promotionRequestStatus === "Approved"
                                      ? "text-emerald-700"
                                      : item.promotionRequestStatus === "Rejected"
                                      ? "text-rose-700"
                                      : ""
                                  }
                                >
                                  {item.promotionRequestStatus === "Pending"
                                    ? "Pending Admin Approval"
                                    : item.promotionRequestStatus || item.promotionStatus}
                                </strong>
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-slate-400 py-2">
                            No active target configured for this period yet.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {((myPerformance.awards || []).length > 0 || (myPerformance.promotions || []).length > 0 || (myPerformance.promotionRequests || []).length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                      <div>
                        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                          Awards Earned ({myPerformance.awards?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {(myPerformance.awards || []).map((aw) => (
                            <div key={aw._id} className="text-xs bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                              <span className="font-bold text-amber-900">{aw.awardTitle}</span>{" "}
                              <span className="text-amber-700">({aw.periodKey})</span>
                              {aw.rewardValue && <span className="ml-1 text-slate-600">• {aw.rewardValue}</span>}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">
                          Promotion History ({myPerformance.promotions?.length || 0})
                        </h4>
                        <div className="space-y-1.5">
                          {(myPerformance.promotions || []).map((pr) => (
                            <div key={pr._id} className="text-xs bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                              <span className="font-bold text-emerald-900">
                                {pr.previousDesignation} → {pr.newDesignation} ({pr.newCommissionPercentage}%)
                              </span>{" "}
                              <span className="text-emerald-700">
                                • {new Date(pr.promotedAt).toLocaleDateString("en-IN")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              </div>
            )}

            {/* Submodule View Handlers */}
            {activeTab !== "dashboard" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveTab("dashboard")}
                    className="inline-flex items-center gap-2 text-sm font-bold text-[#580816] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Dashboard
                  </button>
                  <span className="text-xs sm:text-sm font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    Module View
                  </span>
                </div>

                {/* 1. Update Profile (Exact Match to Mockup) */}
                {activeTab === "profile-update" && (
                  <div className="space-y-4">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                      Update Profile
                    </h2>

                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
                      {/* Maroon Header Banner with User Icon */}
                      <div className="bg-[#580816] text-white px-5 sm:px-6 py-3.5 flex items-center gap-2.5">
                        <User size={18} className="shrink-0" />
                        <h3 className="font-bold text-base sm:text-lg tracking-tight">
                          Profile Details
                        </h3>
                      </div>

                      {/* Form Container */}
                      <form onSubmit={handleProfileSave} className="p-6 sm:p-8 space-y-6">
                        {/* Feedback Banner */}
                        {profileFeedback.message && (
                          <div
                            className={`flex items-center justify-between p-4 rounded-xl border text-sm font-semibold transition-all ${
                              profileFeedback.type === "success"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-rose-50 border-rose-200 text-rose-800"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {profileFeedback.type === "success" ? (
                                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                              ) : (
                                <AlertCircle size={18} className="text-rose-600 shrink-0" />
                              )}
                              <span>{profileFeedback.message}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setProfileFeedback({ type: "", message: "" })}
                              className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        )}

                        {/* 3x3 Grid Matching Screenshot Exactly */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                          {/* Row 1: First Name */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              First Name
                            </label>
                            <input
                              type="text"
                              value={profileForm.firstName}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, firstName: e.target.value }))
                              }
                              placeholder="Enter first name"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 1: Last Name */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Last Name
                            </label>
                            <input
                              type="text"
                              value={profileForm.lastName}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, lastName: e.target.value }))
                              }
                              placeholder="Enter last name"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 1: Mobile No */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Mobile No
                            </label>
                            <input
                              type="tel"
                              maxLength={15}
                              value={profileForm.mobileNo}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, mobileNo: e.target.value }))
                              }
                              placeholder="10-digit mobile number"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 2: Email */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Email
                            </label>
                            <input
                              type="email"
                              value={profileForm.email}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, email: e.target.value }))
                              }
                              placeholder="example@email.com"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 2: Account No */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Account No
                            </label>
                            <input
                              type="text"
                              value={profileForm.accountNo}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, accountNo: e.target.value }))
                              }
                              placeholder="Enter account number"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white font-mono"
                            />
                          </div>

                          {/* Row 2: Bank Name */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Bank Name
                            </label>
                            <input
                              type="text"
                              value={profileForm.bankName}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, bankName: e.target.value }))
                              }
                              placeholder="Enter bank name"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 3: Bank Branch */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Bank Branch
                            </label>
                            <input
                              type="text"
                              value={profileForm.bankBranch}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, bankBranch: e.target.value }))
                              }
                              placeholder="Enter bank branch"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white"
                            />
                          </div>

                          {/* Row 3: IFSC */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              IFSC
                            </label>
                            <input
                              type="text"
                              value={profileForm.ifsc}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))
                              }
                              placeholder="Enter IFSC code"
                              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 uppercase placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#580816]/20 focus:border-[#580816] transition-all bg-white font-mono"
                            />
                          </div>

                          {/* Row 3: Profile Pic */}
                          <div>
                            <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                              Profile Pic
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="file"
                                accept="image/jpeg,image/jpg,image/png,image/webp"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    setProfilePicFile(file);
                                  }
                                }}
                                className="w-full text-xs sm:text-sm text-slate-600 bg-white border border-slate-300 rounded-xl cursor-pointer file:mr-3 file:py-2 file:px-3 file:rounded-l-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                              />
                              {profilePicUrl && (
                                <div className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                                  <img
                                    src={profilePicUrl}
                                    alt="Profile"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Centered Green "Update Profile" Button */}
                        <div className="flex justify-center pt-3">
                          <button
                            type="submit"
                            disabled={profileSaving}
                            className="px-10 py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm sm:text-base transition-all shadow-sm hover:shadow cursor-pointer flex items-center gap-2 disabled:opacity-60"
                          >
                            {profileSaving ? (
                              <>
                                <Loader2 size={18} className="animate-spin" />
                                <span>Updating Profile...</span>
                              </>
                            ) : (
                              "Update Profile"
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* 2. KYC Documents */}
                {activeTab === "profile-kyc" && (
                  <AssociateKycDocuments
                    associateId={associateId}
                    onKycUpdated={(updated) => {
                      setKycStatus(updated.kycStatus || "Verified");
                      const fullName = `${updated.firstName || ""} ${updated.lastName || ""}`.trim();
                      if (fullName) {
                        setAssociateName(fullName);
                      }
                      if (updated.kycDocuments?.profilePic) {
                        const pic = updated.kycDocuments.profilePic;
                        setProfilePicUrl(pic.startsWith("http") ? pic : `${API_ORIGIN}${pic}`);
                      }
                      if (updated.bankName || updated.accountNo) {
                        setBankInfo({
                          bankName: updated.bankName || "",
                          bankBranch: updated.bankBranch || "",
                          accountNo: updated.accountNo || "",
                          ifsc: updated.ifsc || "",
                        });
                      }
                    }}
                  />
                )}

                {/* 3. Change Password */}
                {activeTab === "profile-password" && (
                  <form
                    onSubmit={handlePasswordChange}
                    className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm max-w-md space-y-4"
                  >
                    <h2 className="text-xl font-bold text-slate-900 border-b pb-3">Change Security Password</h2>
                    {passwordFeedback.message && (
                      <div
                        className={`p-3 rounded-lg text-sm font-semibold border ${
                          passwordFeedback.type === "success"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {passwordFeedback.message}
                      </div>
                    )}
                    <div className="space-y-3 text-sm sm:text-base">
                      <div>
                        <label className="text-sm font-bold text-slate-600 uppercase">Current Password</label>
                        <input
                          type="password"
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full mt-1 p-2.5 rounded-lg border focus:outline-[#580816]"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-bold text-slate-600 uppercase">New Password</label>
                        <input
                          type="password"
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full mt-1 p-2.5 rounded-lg border focus:outline-[#580816]"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-bold text-slate-600 uppercase">Confirm Password</label>
                        <input
                          type="password"
                          value={passwordForm.confirmPassword}
                          onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full mt-1 p-2.5 rounded-lg border focus:outline-[#580816]"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={passwordSaving}
                      className="w-full py-2.5 rounded-xl bg-[#580816] text-white font-bold text-sm hover:bg-[#480612] cursor-pointer disabled:opacity-60"
                    >
                      {passwordSaving ? "Updating..." : "Update Password"}
                    </button>
                  </form>
                )}

                {/* 4. Associate Registration */}
                {activeTab === "team-register" && (
                  <AssociateRegistration
                    associateId={associateId}
                    associateName={associateName}
                    onRegistered={() => refreshTeamData()}
                  />
                )}

                {/* 5. Direct List */}
                {activeTab === "team-direct" && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden space-y-4 p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">Direct Referrals List</h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Directly sponsored associates and their registered customers
                        </p>
                      </div>
                      <span className="text-sm font-bold px-3 py-1 rounded-full bg-[#580816]/10 text-[#580816]">
                        Total Direct: {directTeam.length}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[760px]">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
                          <tr>
                            <th className="py-3 px-4">Associate ID</th>
                            <th className="py-3 px-4">Name</th>
                            <th className="py-3 px-4">Designation & %</th>
                            <th className="py-3 px-4">Customers</th>
                            <th className="py-3 px-4">Joining Date</th>
                            <th className="py-3 px-4">Mobile</th>
                            <th className="py-3 px-4">Total Business</th>
                            <th className="py-3 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {directTeam.length === 0 ? (
                            <tr>
                              <td colSpan="8" className="py-8 text-center text-slate-400">
                                No Direct Associates recorded yet.
                              </td>
                            </tr>
                          ) : (
                            directTeam.map((member) => (
                              <tr key={member.id || member.associateCode} className="hover:bg-slate-50 transition-colors">
                                <td className="py-3 px-4 font-mono font-bold text-[#580816]">
                                  {member.associateCode}
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-800 capitalize">
                                  {member.name}
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#b88a38]/15 text-[#8a6016] border border-[#b88a38]/30">
                                    {member.designation || "Associate"} ({Number(member.commissionPercentage || 0).toFixed(2)}%)
                                  </span>
                                </td>
                                <td className="py-3 px-4 whitespace-nowrap">
                                  {Number(member.customerCount || 0) > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedAssociateCustomers(member)}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                                    >
                                      <Users className="w-3.5 h-3.5" />
                                      {member.customerCount} {member.customerCount === 1 ? "Customer" : "Customers"}
                                      <Eye className="w-3 h-3 ml-0.5 text-blue-500" />
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400 font-medium">0 Customers</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                                  {member.createdAt
                                    ? new Date(member.createdAt).toLocaleDateString("en-GB")
                                    : "—"}
                                </td>
                                <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{member.mobileNo}</td>
                                <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                                  Rs. {Number(member.totalBusiness || 0).toLocaleString("en-IN")}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold ${
                                      member.status === "Active"
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : "bg-rose-50 text-rose-700 border border-rose-200"
                                    }`}
                                  >
                                    {member.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 6. Downline List (Downline Associate Network) */}
                {activeTab === "team-downline" && (() => {
                  const q = downlineSearch.trim().toLowerCase();
                  const filteredDownline = q
                    ? downlineTeam.filter(
                        (m) =>
                          (m.associateCode || "").toLowerCase().includes(q) ||
                          (m.name || "").toLowerCase().includes(q) ||
                          (m.sponsorCode || "").toLowerCase().includes(q) ||
                          (m.sponsorName || "").toLowerCase().includes(q) ||
                          (m.mobileNo || "").toLowerCase().includes(q)
                      )
                    : downlineTeam;

                  return (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                      {/* Header Banner */}
                      <div className="bg-[#580816] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
                        <div>
                          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
                            <Network className="w-5 h-5 text-amber-300" />
                            Downline Associate Network
                          </h2>
                          <p className="text-sm text-white/85 mt-0.5">
                            Complete team hierarchy and downline network under your tree
                          </p>
                        </div>
                        <span className="self-start sm:self-auto px-3 py-1 rounded-full text-sm font-bold bg-white/15 text-amber-200 border border-white/20">
                          Total Nodes: {filteredDownline.length}
                        </span>
                      </div>

                      {/* Search Bar */}
                      <div className="px-5 py-3.5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/40">
                        <div className="text-sm font-semibold text-slate-600">
                          Root Node: <span className="font-bold text-[#580816]">{associateName}</span>{" "}
                          (<span className="font-mono">{associateId}</span>)
                        </div>
                        <div className="relative w-full sm:w-72">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                          <input
                            type="text"
                            value={downlineSearch}
                            onChange={(e) => setDownlineSearch(e.target.value)}
                            placeholder="Search ID, Name, Sponsor, Mobile..."
                            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                          />
                        </div>
                      </div>

                      {/* Network Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm min-w-[1060px]">
                          <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs sm:text-[13px] border-b border-slate-200">
                            <tr>
                              <th className="py-3.5 px-4">Sr No.</th>
                              <th className="py-3.5 px-4">Associate ID</th>
                              <th className="py-3.5 px-4">Member Name</th>
                              <th className="py-3.5 px-4">Sponsor Details</th>
                              <th className="py-3.5 px-4">Rank / Level</th>
                              <th className="py-3.5 px-4">Customers</th>
                              <th className="py-3.5 px-4">Joining Date</th>
                              <th className="py-3.5 px-4">Mobile Number</th>
                              <th className="py-3.5 px-4">Total Business</th>
                              <th className="py-3.5 px-4">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredDownline.length === 0 ? (
                              <tr>
                                <td colSpan="10" className="py-10 text-center text-slate-400 text-sm">
                                  No downline network associates found under your tree yet.
                                </td>
                              </tr>
                            ) : (
                              filteredDownline.map((member, index) => (
                                <tr key={member.id || member.associateCode} className="hover:bg-slate-50/80 transition-colors">
                                  <td className="py-3.5 px-4 font-semibold text-slate-600">
                                    {index + 1}
                                  </td>
                                  <td className="py-3.5 px-4 font-mono font-bold text-[#580816]">
                                    {member.associateCode}
                                  </td>
                                  <td className="py-3.5 px-4 font-semibold text-slate-800 capitalize">
                                    {member.name || "—"}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <div className="leading-tight">
                                      <p className="font-mono font-bold text-sm text-slate-800">
                                        {member.sponsorCode || "10000000"}
                                      </p>
                                      <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">
                                        {member.sponsorName || "Adi Shakti Company"}
                                      </p>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs sm:text-[13px] font-bold bg-[#b88a38]/15 text-[#8a6016] border border-[#b88a38]/30">
                                      {member.designation || "Associate"} ({Number(member.commissionPercentage || 0).toFixed(2)}%)
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    {Number(member.customerCount || 0) > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedAssociateCustomers(member)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                                      >
                                        <Users className="w-3.5 h-3.5" />
                                        {member.customerCount} {member.customerCount === 1 ? "Customer" : "Customers"}
                                        <Eye className="w-3 h-3 ml-0.5 text-blue-500" />
                                      </button>
                                    ) : (
                                      <span className="text-xs text-slate-400 font-medium">0 Customers</span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 text-sm text-slate-600 whitespace-nowrap">
                                    {formatJoiningDateTime(member.createdAt)}
                                  </td>
                                  <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">
                                    {member.mobileNo || "—"}
                                  </td>
                                  <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                                    Rs. {Number(member.totalBusiness || 0).toLocaleString("en-IN")}
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span
                                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold ${
                                        member.status === "Active"
                                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                          : "bg-rose-50 text-rose-700 border border-rose-200"
                                      }`}
                                    >
                                      {member.status || "Active"}
                                    </span>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })()}

                {/* 6b. Tree View / Binary Tree View */}
                {(activeTab === "team-tree" || activeTab === "team-binary") && (
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="bg-[#580816] px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
                      <div>
                        <h2 className="text-xl font-bold tracking-tight flex items-center gap-2 capitalize">
                          <Network className="w-5 h-5 text-amber-300" />
                          {activeTab.replace("team-", "").replace("-", " ")} Structure
                        </h2>
                        <p className="text-sm text-white/85 mt-0.5">
                          Live network tree hierarchy under {associateName || associateId}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full text-sm font-bold bg-white/15 text-amber-200 border border-white/20">
                        Total Downline Nodes: {downlineTeam.length}
                      </span>
                    </div>

                    <div className="p-6 space-y-6">
                      {/* Root Node */}
                      <div className="max-w-xs mx-auto rounded-xl border-2 border-[#580816] bg-[#580816]/5 px-5 py-3.5 text-center shadow-xs">
                        <p className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-[#b88a38]">
                          Root Associate ({stats.currentLevel})
                        </p>
                        <p className="text-base font-black text-slate-900 mt-0.5">
                          {associateName || "Associate"}
                        </p>
                        <p className="text-sm font-mono font-bold text-[#580816]">
                          {associateId}
                        </p>
                      </div>

                      {downlineTeam.length === 0 ? (
                        <div className="p-8 border border-dashed rounded-xl text-center space-y-2 bg-slate-50/50">
                          <p className="text-base font-semibold text-slate-600">
                            No downline nodes registered under {associateId} yet.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {Array.from(
                            downlineTeam.reduce((map, node) => {
                              const depth = Number(node.depth || 1);
                              if (!map.has(depth)) map.set(depth, []);
                              map.get(depth).push(node);
                              return map;
                            }, new Map())
                          )
                            .sort((a, b) => a[0] - b[0])
                            .map(([depth, nodes]) => (
                              <div key={depth} className="space-y-2.5">
                                <div className="flex items-center gap-2">
                                  <span className="px-3 py-0.5 rounded-full text-xs sm:text-[13px] font-bold bg-[#b88a38]/15 text-[#8a6016] border border-[#b88a38]/30">
                                    Level {depth}
                                  </span>
                                  <span className="text-sm text-slate-500 font-semibold">
                                    {nodes.length} {nodes.length === 1 ? "Member" : "Members"}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {nodes.map((node) => (
                                    <div
                                      key={node.id || node.associateCode}
                                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex flex-col justify-between gap-2"
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <p className="text-base font-bold text-slate-900 capitalize">
                                            {node.name || "—"}
                                          </p>
                                          <p className="text-sm font-mono font-bold text-[#580816]">
                                            {node.associateCode}
                                          </p>
                                        </div>
                                        <span
                                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                            node.status === "Active"
                                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                              : "bg-rose-50 text-rose-700 border-rose-200"
                                          }`}
                                        >
                                          {node.status || "Active"}
                                        </span>
                                      </div>
                                      <div className="text-xs sm:text-[13px] text-slate-600 border-t border-slate-200/70 pt-2 flex items-center justify-between gap-2">
                                        <span>Sponsor: {node.sponsorCode || associateId}</span>
                                        <span className="font-bold text-slate-800">
                                          Rs. {Number(node.totalBusiness || 0).toLocaleString("en-IN")}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                        </div>
                      )}

                      {/* Customers registered under this Associate */}
                      <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="px-4 py-3 bg-slate-50 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
                          <div>
                            <h3 className="text-base font-bold text-slate-900">My Customers</h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Customers registered by Admin under your Associate ID
                            </p>
                          </div>
                          <span className="px-3 py-1 rounded-full text-sm font-bold bg-[#580816]/10 text-[#580816]">
                            Total Customers: {myCustomers.length}
                          </span>
                        </div>

                        {myCustomers.length === 0 ? (
                          <div className="p-7 text-center text-sm text-slate-500">
                            No customers are registered under {associateId} yet.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                              <thead className="bg-white text-xs uppercase text-slate-500">
                                <tr>
                                  <th className="px-4 py-3">Customer ID</th>
                                  <th className="px-4 py-3">Customer Name</th>
                                  <th className="px-4 py-3">Mobile</th>
                                  <th className="px-4 py-3">Email</th>
                                  <th className="px-4 py-3">Status</th>
                                  <th className="px-4 py-3">Registered On</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {myCustomers.map((customer) => (
                                  <tr key={customer._id || customer.customerCode} className="hover:bg-slate-50">
                                    <td className="px-4 py-3 font-mono font-bold text-[#580816]">
                                      {customer.customerCode}
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-slate-800">
                                      {[customer.firstName, customer.lastName].filter(Boolean).join(" ") || "—"}
                                    </td>
                                    <td className="px-4 py-3 text-slate-600">
                                      {customer.mobileNo || "—"}
                                    </td>
                                    <td className="px-4 py-3 text-slate-600">
                                      {customer.email || "—"}
                                    </td>
                                    <td className="px-4 py-3">
                                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                                        customer.status === "Active"
                                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          : "bg-rose-50 text-rose-700 border-rose-200"
                                      }`}>
                                        {customer.status || "Inactive"}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                                      {customer.createdAt
                                        ? new Date(customer.createdAt).toLocaleDateString("en-IN")
                                        : "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. Booking List */}
                {activeTab === "biz-bookings" && <AssociateBookingList />}

                {/* 7b. Plot Availability */}
                {activeTab === "biz-plots" && <AssociatePlotAvailability />}

                {/* 7b2. Customer Next Plot Inquiries (Original Associate Review) */}
                {activeTab === "biz-next-plot-inquiries" && (
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          Assigned Customer Next Plot Requests
                        </h2>
                        <p className="text-xs text-slate-500">
                          Read-only notification view of your assigned customers&apos; next-plot requests. Only Admin can approve or reject requests.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setNextPlotLoading(true);
                          setNextPlotFeedback(null);
                          try {
                            const res = await api.get("/associates/me/next-plot-inquiries");
                            setNextPlotInquiries(res.data?.inquiries || []);
                          } catch (err) {
                            setNextPlotFeedback({
                              type: "error",
                              message: err.response?.data?.message || "Failed to load inquiries.",
                            });
                          } finally {
                            setNextPlotLoading(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${nextPlotLoading ? "animate-spin" : ""}`} />
                        <span>Load / Refresh</span>
                      </button>
                    </div>

                    {nextPlotFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs font-semibold ${
                          nextPlotFeedback.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {nextPlotFeedback.message}
                      </div>
                    )}

                    {nextPlotInquiries.length === 0 ? (
                      <p className="text-xs text-slate-500 py-8 text-center">
                        No customer next-plot inquiries loaded. Click &ldquo;Load / Refresh&rdquo; to check assigned requests.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {nextPlotInquiries.map((inq) => (
                          <div
                            key={inq._id}
                            className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-slate-900">{inq.inquiryNo}</span>
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                  {inq.status}
                                </span>
                              </div>
                              <div className="font-bold text-slate-800">
                                Customer: {inq.customerName} ({inq.customerCode}) • Original Booking: {inq.originalBookingNo || "—"}
                              </div>
                              <div className="text-slate-600">
                                Requested Plot: <strong>{inq.siteName}</strong> — Plot <strong>{inq.plotNumber}</strong>{" "}
                                ({inq.areaSqFt || 0} {inq.unit || "Sq/Ft"}, Price: ₹ {Number(inq.totalAmount || 0).toLocaleString("en-IN")})
                              </div>
                              <div className="text-slate-500">
                                Min Booking Amount: ₹ {Number(inq.minimumBookingAmount || 0).toLocaleString("en-IN")}
                                {inq.confirmedBookingNo ? ` • Confirmed Booking: ${inq.confirmedBookingNo}` : ""}
                              </div>
                            </div>

                            <div>
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                                Read-Only • {inq.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 7c. Business Report */}
                {activeTab === "biz-report" && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-bold text-slate-900">
                        Business Report
                      </h2>
                      <span className="text-sm font-bold px-3 py-1 rounded-full bg-[#580816]/10 text-[#580816]">
                        Total Business: ₹{Number(stats.totalBusiness || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs sm:text-[13px]">
                          <tr>
                            <th className="py-3 px-4">Booking No</th>
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4">Site / Plot</th>
                            <th className="py-3 px-4">Net Amount</th>
                            <th className="py-3 px-4">Total Paid</th>
                            <th className="py-3 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {businessBookings.length === 0 ? (
                            <tr>
                              <td colSpan="6" className="py-8 text-center text-slate-400">
                                No business records found for this associate account.
                              </td>
                            </tr>
                          ) : (
                            businessBookings.map((b) => (
                              <tr key={b.id} className="hover:bg-slate-50">
                                <td className="py-3 px-4 font-mono font-bold text-[#580816]">
                                  {b.bookingNo}
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-800">
                                  {b.customerName}
                                </td>
                                <td className="py-3 px-4 text-slate-600">
                                  {[b.siteName, b.sectorName, b.blockName, b.plotNumber]
                                    .filter(Boolean)
                                    .join(" / ")}
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-800">
                                  ₹{Number(b.netAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-4 font-semibold text-emerald-700">
                                  ₹{Number(b.totalPaid || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs sm:text-[13px] font-bold ${
                                      b.isPayoutQualified
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}
                                  >
                                    {b.payoutStatus}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 8. Accounts & Payout */}
                {activeTab === "acc-request" && (
                  <AssociatePayoutRequest onSubmitted={refreshDashboardSummary} />
                )}

                {activeTab === "acc-ledger" && <AssociatePayoutLedger />}

                {activeTab === "acc-report" && <AssociatePayoutReport />}

                {activeTab === "acc-advance" && <AssociateAdvanceList />}
              </div>
            )}
          </div>

          {/* Team Associate Customers Modal (Global for all tabs) */}
          {selectedAssociateCustomers && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
              <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                {/* Modal Header */}
                <div className="bg-[#580816] px-6 py-4 flex items-center justify-between text-white">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold tracking-tight">
                        Customers under {selectedAssociateCustomers.name || "Associate"}
                      </h3>
                      <p className="text-xs text-amber-200 font-mono">
                        Associate ID: {selectedAssociateCustomers.associateCode} • {selectedAssociateCustomers.designation || "Associate"} ({Number(selectedAssociateCustomers.commissionPercentage || 0).toFixed(2)}%)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAssociateCustomers(null)}
                    className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="text-sm font-semibold text-slate-700">
                      Total Registered Customers:{" "}
                      <span className="font-bold text-[#580816]">
                        {selectedAssociateCustomers.customers?.length || selectedAssociateCustomers.customerCount || 0}
                      </span>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Database Live Records
                    </span>
                  </div>

                  {(!selectedAssociateCustomers.customers || selectedAssociateCustomers.customers.length === 0) ? (
                    <div className="p-10 text-center text-slate-400 text-sm">
                      No customers registered under this associate yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-sm min-w-[700px]">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-xs border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-4">Sr No.</th>
                            <th className="py-3 px-4">Customer ID</th>
                            <th className="py-3 px-4">Customer Name</th>
                            <th className="py-3 px-4">Mobile No</th>
                            <th className="py-3 px-4">Email</th>
                            <th className="py-3 px-4">Joining Date</th>
                            <th className="py-3 px-4">Bookings</th>
                            <th className="py-3 px-4">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedAssociateCustomers.customers.map((cust, idx) => (
                            <tr key={cust.id || cust.customerCode || idx} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4 font-semibold text-slate-500">{idx + 1}</td>
                              <td className="py-3 px-4 font-mono font-bold text-[#580816]">
                                {cust.customerCode}
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-800 capitalize">
                                {cust.name || `${cust.firstName || ""} ${cust.lastName || ""}`.trim() || "—"}
                              </td>
                              <td className="py-3 px-4 text-slate-700 font-medium whitespace-nowrap">
                                {cust.mobileNo || "—"}
                              </td>
                              <td className="py-3 px-4 text-slate-600 text-xs">
                                {cust.email || "—"}
                              </td>
                              <td className="py-3 px-4 text-slate-600 text-xs whitespace-nowrap">
                                {cust.createdAt ? new Date(cust.createdAt).toLocaleDateString("en-GB") : "—"}
                              </td>
                              <td className="py-3 px-4">
                                {cust.bookingsCount > 0 ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {cust.bookingsCount} (Rs. {Number(cust.totalNetAmount || 0).toLocaleString("en-IN")})
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">0 Bookings</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  cust.status === "Active"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}>
                                  {cust.status || "Active"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedAssociateCustomers(null)}
                    className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer matching screenshot */}
          <footer className="pt-8 pb-3 mt-8 border-t border-slate-200/60 flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm text-slate-500 gap-2">
            <div>
              © 2026 <strong>Adishakti Infratech</strong>. All Rights Reserved.
            </div>
            <div>
              Developed by: <strong className="text-slate-700">Auctech IT Solutions</strong>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
