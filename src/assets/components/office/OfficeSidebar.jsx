import React, { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Gauge,
  FolderKanban,
  Building2,
  MapPin,
  Grid2X2,
  Maximize2,
  Layers,
  Landmark,
  Percent,
  Network,
  UserCheck,
  Users,
  UserPlus,
  FileText,
  HandCoins,
  UsersRound,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  X,
  LogOut,
  Building,
  Clock,
  PlaneTakeoff,
} from "lucide-react";

// Definitions of all application modules and submodules mapped to backend permission keys
export const OFFICE_MODULE_DEFINITIONS = [
  {
    moduleKey: "dashboard",
    title: "Dashboard",
    icon: Gauge,
    permissionKey: "dashboard_view",
    path: "/office/dashboard",
    isSingle: true,
  },
  {
    moduleKey: "my_attendance",
    title: "My Attendance",
    icon: Clock,
    permissionKey: "dashboard_view",
    path: "/office/attendance",
    isSingle: true,
  },
  {
    moduleKey: "my_leaves",
    title: "My Leaves",
    icon: PlaneTakeoff,
    permissionKey: "dashboard_view",
    path: "/office/leaves",
    isSingle: true,
  },
  {
    moduleKey: "masters",
    title: "Master",
    icon: FolderKanban,
    submodules: [
      {
        title: "Project Master",
        path: "/office/master/project",
        icon: Building2,
        permissionKey: "master_project_view",
      },
      {
        title: "Sector Master",
        path: "/office/master/sector",
        icon: MapPin,
        permissionKey: "master_sector_view",
      },
      {
        title: "Block Master",
        path: "/office/master/block",
        icon: Grid2X2,
        permissionKey: "master_block_view",
      },
      {
        title: "Plot Size Master",
        path: "/office/master/plot-size",
        icon: Maximize2,
        permissionKey: "master_plotsize_view",
      },
      {
        title: "PLC Master",
        path: "/office/master/plc",
        icon: Layers,
        permissionKey: "master_plc_view",
      },
      {
        title: "Plot Master",
        path: "/office/master/plot",
        icon: FolderKanban,
        permissionKey: "master_plot_view",
      },
      {
        title: "Add Bank",
        path: "/office/master/bank",
        icon: Landmark,
        permissionKey: "master_bank_view",
      },
      {
        title: "Set Charges",
        path: "/office/master/set-charges",
        icon: Percent,
        permissionKey: "master_charges_view",
        altPermissionKey: "master_setcharges_view",
      },
    ],
  },
  {
    moduleKey: "associate",
    title: "Associate",
    icon: Users,
    submodules: [
      {
        title: "Level Registration",
        path: "/office/associate/level-registration",
        icon: UserPlus,
        permissionKey: "assoc_level_reg_view",
      },
      {
        title: "Level Associate List",
        path: "/office/associate/level-list",
        icon: Users,
        permissionKey: "assoc_level_list_view",
      },
      {
        title: "Direct Registration",
        path: "/office/associate/direct-registration",
        icon: UserCheck,
        permissionKey: "assoc_direct_reg_view",
      },
      {
        title: "Direct Associate List",
        path: "/office/associate/direct-list",
        icon: FileText,
        permissionKey: "assoc_direct_list_view",
      },
      {
        title: "Monthly Payouts",
        path: "/office/monthly-payouts",
        icon: HandCoins,
        permissionKey: "assoc_monthly_payouts_view",
      },
    ],
  },
  {
    moduleKey: "customer",
    title: "Customer",
    icon: UsersRound,
    submodules: [
      {
        title: "Registration",
        path: "/office/customer/registration",
        icon: UserPlus,
        permissionKey: "cust_reg_view",
      },
      {
        title: "List",
        path: "/office/customer/list",
        icon: UsersRound,
        permissionKey: "cust_list_view",
      },
    ],
  },
  {
    moduleKey: "team",
    title: "Team",
    icon: Network,
    submodules: [
      {
        title: "Tree",
        path: "/office/team/tree",
        icon: Network,
        permissionKey: "team_tree_view",
      },
      {
        title: "Direct",
        path: "/office/team/direct",
        icon: UserCheck,
        permissionKey: "team_direct_view",
      },
    ],
  },
  {
    moduleKey: "permission",
    title: "Permission",
    icon: ShieldCheck,
    submodules: [
      {
        title: "Add User",
        path: "/office/permission/add-user",
        icon: UserPlus,
        permissionKey: "perm_adduser_view",
      },
      {
        title: "User List",
        path: "/office/permission/user-list",
        icon: Users,
        permissionKey: "perm_userlist_view",
      },
      {
        title: "Set Permission",
        path: "/office/permission/set-permission",
        icon: ShieldCheck,
        permissionKey: "perm_setpermission_view",
      },
    ],
  },
];

export default function OfficeSidebar({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Retrieve permissions of the authenticated user
  let userPermissions = [];
  let currentUser = {};
  try {
    currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
    userPermissions = Array.isArray(currentUser.permissions)
      ? currentUser.permissions
      : [];
  } catch (e) {
    userPermissions = [];
  }

  // Filter modules and submodules according to userPermissions
  // Rule: If user does not have permission, hide it completely!
  const authorizedModules = OFFICE_MODULE_DEFINITIONS.map((mod) => {
    if (mod.isSingle) {
      // Dashboard is accessible to all logged-in office users as the main workspace
      return mod;
    }

    // Filter submodules by permission
    const allowedSubmodules = (mod.submodules || []).filter((sub) => {
      return (
        userPermissions.includes(sub.permissionKey) ||
        (sub.altPermissionKey && userPermissions.includes(sub.altPermissionKey))
      );
    });

    return {
      ...mod,
      submodules: allowedSubmodules,
    };
  }).filter((mod) => mod.isSingle || (mod.submodules && mod.submodules.length > 0));

  // State to track expanded accordion menus
  const [openMenus, setOpenMenus] = useState(() => {
    const initial = {};
    authorizedModules.forEach((mod) => {
      if (
        !mod.isSingle &&
        mod.submodules?.some((s) => location.pathname.startsWith(s.path))
      ) {
        initial[mod.moduleKey] = true;
      }
    });
    return initial;
  });

  const toggleMenu = (key) => {
    setOpenMenus((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    navigate("/login", { replace: true });
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#5A0000] text-white flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Sidebar Header */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white text-[#5A0000] flex items-center justify-center font-black text-sm shadow">
              A
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-wide block leading-none">
                AUCTECH
              </span>
              <span className="text-[10px] text-white/70 font-semibold tracking-wider uppercase">
                Office Workspace
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* User Card inside Sidebar */}
        <div className="p-4 border-b border-white/10 bg-black/15">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-white/20 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(currentUser.name || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {currentUser.name || "Employee"}
              </div>
              <div className="text-[10px] text-white/70 truncate flex items-center gap-1.5">
                <span className="font-mono">{currentUser.employeeCode || currentUser.loginId}</span>
                <span>•</span>
                <span>{currentUser.userType || "Staff"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 scrollbar-thin scrollbar-thumb-white/20">
          <div className="px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-white/50">
            Assigned Modules
          </div>

          {authorizedModules.length === 0 || (authorizedModules.length === 1 && authorizedModules[0].isSingle && userPermissions.length === 0) ? (
            <div className="p-3 my-2 bg-white/5 rounded-xl border border-white/10 text-center text-xs text-white/70 space-y-1">
              <ShieldAlert size={20} className="mx-auto text-amber-300" />
              <p className="font-bold text-white">No Modules Assigned</p>
              <p className="text-[10px] text-white/60">
                Contact administrator to grant access to system modules.
              </p>
            </div>
          ) : null}

          {authorizedModules.map((item) => {
            const Icon = item.icon;

            // Single item (Dashboard)
            if (item.isSingle) {
              const isActive = location.pathname === item.path;
              return (
                <NavLink
                  key={item.moduleKey}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-white text-[#5A0000] shadow-sm font-extrabold"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon size={16} />
                  <span>{item.title}</span>
                </NavLink>
              );
            }

            // Accordion Module with authorized submodules
            const isMenuOpen = Boolean(openMenus[item.moduleKey]);
            const isAnySubActive = item.submodules.some((s) =>
              location.pathname.startsWith(s.path)
            );

            return (
              <div key={item.moduleKey} className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleMenu(item.moduleKey)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isAnySubActive
                      ? "bg-white/15 text-white"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={16} />
                    <span>{item.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-semibold bg-white/15 px-1.5 py-0.2 rounded-full">
                      {item.submodules.length}
                    </span>
                    {isMenuOpen ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                  </div>
                </button>

                {/* Submodule Links */}
                {isMenuOpen && (
                  <div className="pl-6 pr-1 space-y-1 py-1">
                    {item.submodules.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive =
                        location.pathname === sub.path ||
                        location.pathname.startsWith(`${sub.path}/`);

                      return (
                        <NavLink
                          key={sub.path}
                          to={sub.path}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            isSubActive
                              ? "bg-white text-[#5A0000] font-bold shadow-xs"
                              : "text-white/70 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <SubIcon size={13} />
                          <span className="truncate">{sub.title}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
