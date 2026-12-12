import React from "react";
import { Link, useOutletContext } from "react-router-dom";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";

export default function OfficePermissionGuard({
  requiredPermission,
  altPermission,
  moduleTitle = "this module",
  children,
}) {
  const { currentUser: contextUser } = useOutletContext() || {};
  let user = contextUser;
  if (!user || !user.loginId) {
    try {
      user = JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      user = {};
    }
  }
  const userPermissions = Array.isArray(user?.permissions) ? user.permissions : [];

  const isAuthorized =
    userPermissions.includes(requiredPermission) ||
    (altPermission && userPermissions.includes(altPermission));

  if (!isAuthorized) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock size={26} />
        </div>
        <div className="space-y-1">
          <h2 className="text-lg font-black text-slate-900">Access Denied</h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
            You do not have permission to view or manage{" "}
            <strong className="text-slate-800">{moduleTitle}</strong>. Access must be granted by the System Administrator in the Set Permission module.
          </p>
        </div>
        <div className="pt-2">
          <Link
            to="/office/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-bold shadow-md shadow-[#5A0000]/20 transition-all"
          >
            <ArrowLeft size={14} />
            <span>Return to Office Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
