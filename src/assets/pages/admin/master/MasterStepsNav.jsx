import React from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export const masterSteps = [
  { step: 1, label: "Project", path: "/admin/master/project" },
  { step: 2, label: "Sector", path: "/admin/master/sector" },
  { step: 3, label: "Block", path: "/admin/master/block" },
  { step: 4, label: "Size", path: "/admin/master/plot-size" },
  { step: 5, label: "PLC", path: "/admin/master/plc" },
  { step: 6, label: "Plot", path: "/admin/master/plot" },
  { step: 7, label: "Bank", path: "/admin/master/bank" },
];

export default function MasterStepsNav() {
  const location = useLocation();

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-2.5 sm:p-3 shadow-2xs">
      <div className="flex items-center justify-between gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
        {masterSteps.map((item, index) => {
          const isActive =
            location.pathname === item.path ||
            location.pathname.startsWith(`${item.path}/`);
          return (
            <React.Fragment key={item.step}>
              <Link
                to={item.path}
                className={`group flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-[#5A0000]/10 border-[#5A0000]/25 shadow-2xs"
                    : "border-transparent hover:bg-slate-50 hover:border-slate-200"
                }`}
                title={`Step ${item.step}: ${item.label}`}
              >
                <span
                  className={`w-7 h-7 sm:w-7.5 sm:h-7.5 rounded-full flex items-center justify-center font-black text-xs transition-all shrink-0 ${
                    isActive
                      ? "bg-[#5A0000] text-white shadow-xs ring-2 ring-[#5A0000]/20"
                      : "bg-slate-100 text-slate-500 border border-slate-200 group-hover:bg-slate-200 group-hover:text-slate-800"
                  }`}
                >
                  {item.step}
                </span>
                <span
                  className={`text-xs sm:text-[13px] font-bold tracking-tight transition-colors whitespace-nowrap ${
                    isActive
                      ? "text-[#5A0000]"
                      : "text-slate-600 group-hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
              {index < masterSteps.length - 1 && (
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
