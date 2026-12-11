import React, { useState, useEffect } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Gauge,
  Package,
  ShieldCheck,
  Users,
  Handshake,
  UsersRound,
  MapPin,
  Receipt,
  FileText,
  ChevronDown,
  ChevronRight,
  Building2,
  Grid2X2,
  Maximize2,
  Layers,
  FolderKanban,
  Landmark,
  FileSpreadsheet,
  X,
  LogOut,
  UserPlus,
  UserCheck,
  PanelLeftClose,
  PanelLeftOpen,
  BriefcaseBusiness,
  BookOpenText,
  Wheat,
  HandCoins,
  ClipboardList,
  UserRoundCog,
  ChartNoAxesCombined,
  Network,
  Percent,
  BookmarkCheck,
  CalendarCheck,
} from "lucide-react";

// Submodules config for Masters
const masterSubmenus = [
  { title: "Project Master", path: "/admin/master/project", icon: Building2 },
  { title: "Sector Master", path: "/admin/master/sector", icon: MapPin },
  { title: "Block Master", path: "/admin/master/block", icon: Grid2X2 },
  { title: "Plot Size Master", path: "/admin/master/plot-size", icon: Maximize2 },
  { title: "PLC Master", path: "/admin/master/plc", icon: Layers },
  { title: "Plot Master", path: "/admin/master/plot", icon: FolderKanban },
  { title: "Add Bank", path: "/admin/master/bank", icon: Landmark },
  { title: "Set Charges", path: "/admin/master/set-charges", icon: Percent },
];

// Submodules config for Permission
const permissionSubmenus = [
  { title: "Add User", path: "/admin/permission/add-user", icon: UserPlus },
  { title: "User List", path: "/admin/permission/user-list", icon: Users },
  { title: "Set Permission", path: "/admin/permission/set-permission", icon: ShieldCheck },
];

// Submodules config for Team
const teamSubmenus = [
  { title: "Tree", path: "/admin/team/tree", icon: Network },
  { title: "Direct", path: "/admin/team/direct", icon: UserCheck },
];

// Submodules config for Associates
const associateSubmenus = [
  { title: "Level Registration", path: "/admin/associate/level-registration", icon: UserPlus },
  { title: "Level Associate List", path: "/admin/associate/level-list", icon: Users },
  { title: "Direct Registration", path: "/admin/associate/direct-registration", icon: UserCheck },
  { title: "Direct Associate List", path: "/admin/associate/direct-list", icon: FileText },
  { title: "Monthly Payouts", path: "/admin/monthly-payouts", icon: HandCoins },
];

// Submodules config for Customer
const customerSubmenus = [
  { title: "Registration", path: "/admin/customer/registration", icon: UserPlus },
  { title: "List", path: "/admin/customer/list", icon: UsersRound },
];

// Submodules config for Plot
const plotSubmenus = [
  { title: "Booking", path: "/admin/plot/booking", icon: CalendarCheck },
  { title: "List", path: "/admin/plot/list", icon: ClipboardList },
  { title: "Pay Plot Amount", path: "/admin/plot/pay-plot-amount", icon: HandCoins },
  { title: "Pay EMI", path: "/admin/plot/pay-emi", icon: Receipt },
  { title: "Cancel Plot", path: "/admin/plot/cancel-plot", icon: FileText },
  { title: "Cancel Plot List", path: "/admin/plot/cancel-plot-list", icon: FileSpreadsheet },
  { title: "Hold Plot", path: "/admin/plot/hold-plot", icon: BookmarkCheck },
  { title: "Plot Hold List", path: "/admin/plot/plot-hold-list", icon: FolderKanban },
  { title: "Plot Registry", path: "/admin/plot/plot-registry", icon: BookOpenText },
  { title: "Plot Registry List", path: "/admin/plot/plot-registry-list", icon: Layers },
  { title: "Print Receipt", path: "/admin/plot/print-receipt", icon: Landmark },
  { title: "Plot Status", path: "/admin/plot/plot-status", icon: ChartNoAxesCombined },
];

// Submodules config for Accounts
const accountsSubmenus = [
  { title: "Approve Payment", path: "/admin/accounts/approve-payment" },
  { title: "Pay Payout", path: "/admin/accounts/pay-payout" },
  { title: "Associate Payout List", path: "/admin/accounts/trial-balance" },
  { title: "Advance Payment", path: "/admin/accounts/advance-payment" },
  { title: "Advance Payment List", path: "/admin/accounts/advance-payment-list" },
  { title: "Day Book", path: "/admin/accounts/day-book" },
  { title: "Expense Entry", path: "/admin/accounts/expense-entry" },
  { title: "Credit Other Income", path: "/admin/accounts/credit-other-income" },
  { title: "Balance Sheet", path: "/admin/accounts/balance-sheet" },
];

// Submodules config for Reports
const reportsSubmenus = [
  { title: "Payout Report", path: "/admin/reports/payout-report" },
  { title: "Direct Payout Report", path: "/admin/reports/direct-payout-report" },
  { title: "Monthly Payout Report", path: "/admin/reports/monthly-payout-report" },
  { title: "Associate Performance", path: "/admin/reports/club-income-statement" },
  { title: "Payment Collection Report", path: "/admin/reports/payment-collection" },
  { title: "Due Installment Statement", path: "/admin/reports/due-installment-statement" },
  { title: "Bounced Cheque Records", path: "/admin/reports/bounced-cheques" },
  { title: "Bank Statement", path: "/admin/reports/bank-statement" },
  { title: "Self & Team Business", path: "/admin/reports/self-team-business" },
  { title: "Project Plot Summary", path: "/admin/reports/project-plot-summary" },
];

// Submodules config for HR Management (HRMS)
const hrSubmenus = [
  { title: "HRMS Dashboard", path: "/admin/hrms" },
  { title: "Employees", path: "/admin/hrms/employees" },
  { title: "Departments", path: "/admin/hrms/departments" },
  { title: "Attendance", path: "/admin/hrms/attendance" },
  { title: "Leaves", path: "/admin/hrms/leaves" },
  { title: "Holidays", path: "/admin/hrms/holidays" },
  { title: "Overtime", path: "/admin/hrms/overtime" },
  { title: "Salary Structures", path: "/admin/hrms/salary-structures" },
  { title: "Monthly Payroll", path: "/admin/hrms/payroll" },
  { title: "Payslips", path: "/admin/hrms/payslips" },
  { title: "Payroll History", path: "/admin/hrms/payroll-history" },
];

export default function AdminSidebar({
  sidebarOpen,
  setSidebarOpen,
  sidebarCollapsed,
  setSidebarCollapsed,
  open: externalOpen,
  setOpen: externalSetOpen,
  onLogout: externalOnLogout,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  // Support both prop conventions
  const isOpen = sidebarOpen !== undefined ? sidebarOpen : externalOpen;
  const setOpen = setSidebarOpen || externalSetOpen || (() => {});

  const isMasterActive = location.pathname.startsWith("/admin/master");
  const isPermissionActive =
    location.pathname.startsWith("/admin/permission") ||
    location.pathname === "/admin/permissions";
  const isTeamActive = location.pathname.startsWith("/admin/team");
  const isAssociateActive =
    location.pathname.startsWith("/admin/associate") ||
    location.pathname.startsWith("/admin/monthly-payouts");
  const isCustomerActive = location.pathname.startsWith("/admin/customer");
  const isPlotActive =
    location.pathname.startsWith("/admin/plot") ||
    location.pathname.startsWith("/admin/booking");
  const isAccountsActive = location.pathname.startsWith("/admin/accounts");
  const isReportsActive = location.pathname.startsWith("/admin/reports");
  const isHrActive =
    location.pathname.startsWith("/admin/hrms") ||
    location.pathname.startsWith("/admin/hr-management");

  // Track expanded groups
  const [expanded, setExpanded] = useState(() => {
    if (isMasterActive) return "Masters";
    if (isPermissionActive) return "Permissions";
    if (isTeamActive) return "Team";
    if (isAssociateActive) return "Associates";
    if (isCustomerActive) return "Customer";
    if (isPlotActive) return "Plot";
    if (isAccountsActive) return "Accounts";
    if (isReportsActive) return "Reports";
    if (isHrActive) return "HR Management";
    return "";
  });

  useEffect(() => {
    if (isMasterActive) setExpanded("Masters");
    else if (isPermissionActive) setExpanded("Permissions");
    else if (isTeamActive) setExpanded("Team");
    else if (isAssociateActive) setExpanded("Associates");
    else if (isCustomerActive) setExpanded("Customer");
    else if (isPlotActive) setExpanded("Plot");
    else if (isAccountsActive) setExpanded("Accounts");
    else if (isReportsActive) setExpanded("Reports");
    else if (isHrActive) setExpanded("HR Management");
  }, [location.pathname, isMasterActive, isPermissionActive, isTeamActive, isAssociateActive, isCustomerActive, isPlotActive, isAccountsActive, isReportsActive, isHrActive]);

  const toggleGroup = (label) => {
    setExpanded((curr) => (curr === label ? "" : label));
  };

  const closeMobile = () => {
    if (typeof setOpen === "function") setOpen(false);
  };

  const handleLogout = () => {
    if (typeof externalOnLogout === "function") {
      externalOnLogout();
    } else {
      localStorage.removeItem("token");
      localStorage.removeItem("currentUser");
      navigate("/login");
    }
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="mobile-overlay fixed inset-0 z-40 bg-[#10282688] backdrop-blur-[7px] transition-opacity duration-300 lg:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Aside Container - Compact Width */}
      <aside
        className={`sidebar ${isOpen ? "open translate-x-0" : "-translate-x-full lg:translate-x-0"} fixed inset-y-0 left-0 z-50 flex flex-col bg-white text-slate-800 shadow-xl border-r border-slate-200 transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:h-screen ${
          sidebarCollapsed ? "w-20" : "w-[245px]"
        }`}
        style={{ padding: "0 8px" }}
      >
        {/* Brand Header - Compact Height */}
        <div className="sidebar-brand h-[60px] flex items-center gap-[10px] px-[6px] border-b border-slate-100 shrink-0">
          <div className="relative w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 via-orange-500 to-rose-700 flex items-center justify-center shadow-xs text-white font-black text-xs shrink-0">
            <span className="tracking-tighter">Ādi</span>
            <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-white" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <span className="brand-title block truncate font-extrabold text-slate-900 leading-tight text-[15px]">
                Ādi Shakti
              </span>
              <span className="block text-[8px] font-extrabold text-[#b8860b] uppercase tracking-wider mt-0.5">
                COLONISER & HOMEBUILDERS
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={closeMobile}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors lg:hidden ml-auto"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Section Label */}
        {!sidebarCollapsed && (
          <span className="nav-label text-slate-400 font-extrabold px-[8px] pt-[6px] pb-[4px] uppercase block select-none text-[10.5px] tracking-wider">
            NAVIGATION
          </span>
        )}

        {/* Navigation Links List */}
        <nav className="flex-1 overflow-y-auto no-scrollbar py-1">
          {/* 1. Overview */}
          <div className="nav-group w-full">
            <NavLink
              to="/admin/dashboard"
              onClick={closeMobile}
              end
              title={sidebarCollapsed ? "Overview" : undefined}
              className={({ isActive }) =>
                `w-full text-slate-600 flex items-center gap-[11px] rounded-[8px] font-medium transition-all relative ${
                  isActive ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25" : "hover:text-white hover:bg-[#5A0000]"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  <Gauge size={18} className="shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">Overview</span>}
                  {isActive && <span className="absolute left-[-8px] w-[3px] h-[22px] rounded-r-[3px] bg-[#5A0000]" />}
                </>
              )}
            </NavLink>
          </div>

          {/* HR Management (HRMS Submodules) */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("HR Management")}
              title={sidebarCollapsed ? "HR Management" : undefined}
              className={`w-full flex items-center justify-between gap-[11px] rounded-[8px] font-medium transition-all relative cursor-pointer ${
                isHrActive
                  ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25"
                  : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <BriefcaseBusiness size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">HR Management</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "HR Management" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isHrActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {expanded === "HR Management" && !sidebarCollapsed && (
              <div className="submenu">
                {hrSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    end={child.path === "/admin/hrms"}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 2. Masters Dropdown Group */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Masters")}
              title={sidebarCollapsed ? "Masters" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all relative ${
                isMasterActive || expanded === "Masters"
                  ? "bg-[#5A0000] text-white font-bold active shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <ClipboardList size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Masters</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Masters" ? <ChevronDown size={15} className="text-white" /> : <ChevronRight size={15} className={isMasterActive ? "text-white" : "text-slate-400"} />}
                </span>
              )}
            </button>

            {/* Masters Submenu */}
            {expanded === "Masters" && !sidebarCollapsed && (
              <div className="submenu">
                {masterSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20" : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 3. Permission Dropdown Group */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Permissions")}
              title={sidebarCollapsed ? "Permissions" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all relative ${
                isPermissionActive || expanded === "Permissions"
                  ? "bg-[#5A0000] text-white font-bold active shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <ShieldCheck size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Permissions</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Permissions" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isPermissionActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Permission Submenu */}
            {expanded === "Permissions" && !sidebarCollapsed && (
              <div className="submenu">
                {permissionSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 4. Team Dropdown Group */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Team")}
              title={sidebarCollapsed ? "Team" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all relative ${
                isTeamActive || expanded === "Team"
                  ? "bg-[#5A0000] text-white font-bold active shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <Network size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Team</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Team" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isTeamActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Team Submenu */}
            {expanded === "Team" && !sidebarCollapsed && (
              <div className="submenu">
                {teamSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 5. Associates Dropdown Group */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Associates")}
              title={sidebarCollapsed ? "Associates" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all relative ${
                isAssociateActive || expanded === "Associates"
                  ? "bg-[#5A0000] text-white font-bold active shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <Users size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Associates</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Associates" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isAssociateActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Associates Submenu */}
            {expanded === "Associates" && !sidebarCollapsed && (
              <div className="submenu">
                {associateSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 6. Customer Dropdown Group */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Customer")}
              title={sidebarCollapsed ? "Customer" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all relative ${
                isCustomerActive || expanded === "Customer"
                  ? "bg-[#5A0000] text-white font-bold active shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <UsersRound size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Customer</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Customer" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isCustomerActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Customer Submenu */}
            {expanded === "Customer" && !sidebarCollapsed && (
              <div className="submenu">
                {customerSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 7. Plot */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Plot")}
              title={sidebarCollapsed ? "Plot" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all ${
                isPlotActive
                  ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <MapPin size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Plot</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Plot" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isPlotActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Plot Submenu */}
            {expanded === "Plot" && !sidebarCollapsed && (
              <div className="submenu">
                {plotSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 8. Accounts */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Accounts")}
              title={sidebarCollapsed ? "Accounts" : undefined}
              className={`w-full text-slate-600 flex items-center justify-between rounded-[8px] font-medium transition-all ${
                isAccountsActive || expanded === "Accounts"
                  ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25"
                  : "hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <Receipt size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Accounts</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Accounts" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isAccountsActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {/* Accounts Submenu */}
            {expanded === "Accounts" && !sidebarCollapsed && (
              <div className="submenu">
                {accountsSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 9. Reports */}
          <div className="nav-group w-full">
            <button
              type="button"
              onClick={() => toggleGroup("Reports")}
              title={sidebarCollapsed ? "Reports" : undefined}
              className={`w-full flex items-center justify-between gap-[11px] rounded-[8px] font-medium transition-all relative cursor-pointer ${
                isReportsActive
                  ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25"
                  : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
              } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
            >
              <div className="flex items-center gap-[11px] min-w-0">
                <ChartNoAxesCombined size={18} className="shrink-0" />
                {!sidebarCollapsed && <span className="truncate">Reports</span>}
              </div>
              {!sidebarCollapsed && (
                <span className="nav-chevron transition-transform duration-200">
                  {expanded === "Reports" ? (
                    <ChevronDown size={15} className="text-white" />
                  ) : (
                    <ChevronRight size={15} className={isReportsActive ? "text-white" : "text-slate-400"} />
                  )}
                </span>
              )}
            </button>

            {expanded === "Reports" && !sidebarCollapsed && (
              <div className="submenu">
                {reportsSubmenus.map((child) => (
                  <NavLink
                    key={child.path}
                    to={child.path}
                    end={child.path === "/admin/reports"}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `transition-all ${
                        isActive
                          ? "selected text-white bg-[#5A0000] font-bold shadow-xs shadow-[#5A0000]/20"
                          : "text-slate-600 hover:text-white hover:bg-[#5A0000]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <i className={`w-[5px] h-[5px] border border-current rounded-full shrink-0 ${isActive ? "bg-white border-white" : ""}`} />
                        <span className="truncate">{child.title}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          {/* 11. Ledger */}
          <div className="nav-group w-full">
            <NavLink
              to="/admin/ledger"
              onClick={closeMobile}
              title={sidebarCollapsed ? "Ledger" : undefined}
              className={({ isActive }) =>
                `w-full text-slate-600 flex items-center gap-[11px] rounded-[8px] font-medium transition-all relative ${
                  isActive ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25" : "hover:text-white hover:bg-[#5A0000]"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  <BookOpenText size={18} className="shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">Ledger</span>}
                  {isActive && <span className="absolute left-[-8px] w-[3px] h-[22px] rounded-r-[3px] bg-[#5A0000]" />}
                </>
              )}
            </NavLink>
          </div>

          {/* 12. Kisan Management */}
          <div className="nav-group w-full">
            <NavLink
              to="/admin/kisan-management"
              onClick={closeMobile}
              title={sidebarCollapsed ? "Kisan Management" : undefined}
              className={({ isActive }) =>
                `w-full text-slate-600 flex items-center gap-[11px] rounded-[8px] font-medium transition-all relative ${
                  isActive ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25" : "hover:text-white hover:bg-[#5A0000]"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  <Wheat size={18} className="shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">Kisan Management</span>}
                  {isActive && <span className="absolute left-[-8px] w-[3px] h-[22px] rounded-r-[3px] bg-[#5A0000]" />}
                </>
              )}
            </NavLink>
          </div>

          {/* 13. Investors */}
          <div className="nav-group w-full">
            <NavLink
              to="/admin/investors"
              onClick={closeMobile}
              title={sidebarCollapsed ? "Investors" : undefined}
              className={({ isActive }) =>
                `w-full text-slate-600 flex items-center gap-[11px] rounded-[8px] font-medium transition-all relative ${
                  isActive ? "active bg-[#5A0000] text-white font-bold shadow-md shadow-[#5A0000]/25" : "hover:text-white hover:bg-[#5A0000]"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`
              }
            >
              {({ isActive }) => (
                <>
                  <HandCoins size={18} className="shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">Investors</span>}
                  {isActive && <span className="absolute left-[-8px] w-[3px] h-[22px] rounded-r-[3px] bg-[#5A0000]" />}
                </>
              )}
            </NavLink>
          </div>
        </nav>

        {/* Desktop Collapse Toggle Bar */}
        {setSidebarCollapsed && (
          <div className="hidden lg:flex px-[2px] py-[6px] border-t border-slate-100 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              className="flex items-center gap-[8px] text-slate-500 hover:text-white hover:bg-[#5A0000] py-[6px] transition-colors w-full justify-center rounded-[6px] font-medium cursor-pointer text-xs"
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen size={16} />
              ) : (
                <>
                  <PanelLeftClose size={16} />
                  <span>Collapse sidebar</span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Sidebar Bottom (User mini + Logout button) - Compact Height */}
        <div className="sidebar-bottom h-[56px] border-t border-slate-100 flex items-center px-[4px] shrink-0">
          <div className="user-mini flex items-center gap-[10px] flex-1 min-w-0">
            <div className="avatar w-[34px] h-[34px] rounded-[8px] grid place-items-center bg-[#5A0000] text-white font-bold shadow-xs shrink-0 text-xs">
              RA
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col min-w-0">
                <strong className="text-slate-900 truncate text-xs font-bold leading-tight">Rajiv Admin</strong>
                <small className="text-slate-400 truncate text-[11px] mt-0.5">View profile</small>
              </div>
            )}
          </div>
          <button
            type="button"
            className="logout text-slate-400 p-[7px] hover:text-white hover:bg-[#5A0000] rounded-lg transition-colors shrink-0 cursor-pointer"
            onClick={handleLogout}
            title="Log Out"
            aria-label="Log Out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>
    </>
  );
}
