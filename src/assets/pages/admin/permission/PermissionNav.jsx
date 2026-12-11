import React from "react";
import { Link, useLocation } from "react-router-dom";
import { UserPlus, Users, ShieldCheck, ChevronRight } from "lucide-react";

export const permissionSteps = [
  {
    step: 1,
    label: "Add User",
    path: "/admin/permission/add-user",
    icon: UserPlus,
    description: "Create or edit user accounts",
  },
  {
    step: 2,
    label: "User List",
    path: "/admin/permission/user-list",
    icon: Users,
    description: "Manage system users & status",
  },
  {
    step: 3,
    label: "Set Permission",
    path: "/admin/permission/set-permission",
    icon: ShieldCheck,
    description: "Assign module permissions & access",
  },
];

export default function PermissionNav() {
  const location = useLocation();

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 sm:p-3 shadow-2xs">
      <div className="flex items-center justify-between gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
        {permissionSteps.map((item, index) => {
          const isActive =
            location.pathname === item.path ||
            location.pathname.startsWith(`${item.path}/`);
          const Icon = item.icon;

          return (
            <React.Fragment key={item.step}>
              <Link
                to={item.path}
                className={`group flex items-center gap-2.5 px-3 sm:px-4 py-2 rounded-xl border transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-[#5A0000]/10 border-[#5A0000]/25 shadow-2xs"
                    : "border-transparent hover:bg-slate-50 hover:border-slate-200"
                }`}
                title={`Submodule ${item.step}: ${item.label}`}
              >
                <span
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-xs transition-all shrink-0 ${
                    isActive
                      ? "bg-[#5A0000] text-white shadow-xs ring-2 ring-[#5A0000]/20"
                      : "bg-slate-100 text-slate-500 border border-slate-200 group-hover:bg-slate-200 group-hover:text-slate-800"
                  }`}
                >
                  <Icon size={14} />
                </span>
                <div className="flex flex-col text-left">
                  <span
                    className={`text-xs sm:text-[13px] font-bold tracking-tight transition-colors whitespace-nowrap ${
                      isActive
                        ? "text-[#5A0000]"
                        : "text-slate-700 group-hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium hidden md:block">
                    {item.description}
                  </span>
                </div>
              </Link>
              {index < permissionSteps.length - 1 && (
                <ChevronRight
                  size={14}
                  className="text-slate-300 shrink-0 hidden sm:block"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}
