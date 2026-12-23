import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams, Link } from "react-router-dom";
import PermissionNav from "./PermissionNav";
import {
  ShieldCheck,
  Users,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
  RotateCcw,
  User,
  Shield,
  Layers,
  CheckSquare,
  Square,
  Save,
  HelpCircle,
  FolderKanban,
  FileSpreadsheet,
  Network,
  UsersRound,
  LayoutDashboard,
  Building2,
} from "lucide-react";
import api from "../../../../services/api";

const MODULE_ICONS = {
  masters: FolderKanban,
  permission: ShieldCheck,
  team: Network,
  associate: Users,
  customer: UsersRound,
  dashboard: LayoutDashboard,
  hrms: Building2,
};

export default function SetPermission() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUserId = searchParams.get("user") || "";

  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const [catalog, setCatalog] = useState([]);
  const [allKeys, setAllKeys] = useState([]);
  const [userPermissions, setUserPermissions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadingUserPerms, setLoadingUserPerms] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Load initial data: users list and permissions catalog
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        setLoading(true);
        const [usersRes, catalogRes] = await Promise.all([
          api.get("/users"),
          api.get("/users/permissions/catalog").catch(() => ({ data: { success: false } })),
        ]);

        if (!isMounted) return;

        if (usersRes.data?.success) {
          const list = usersRes.data.users || [];
          setUsers(list);

          // If no initialUserId or invalid, select the first user (prefer non-admin or first in list)
          if (!selectedUserId && list.length > 0) {
            const defaultUser = list.find((u) => u.role !== "admin") || list[0];
            setSelectedUserId(defaultUser.id || defaultUser._id);
          }
        }

        if (catalogRes.data?.success && catalogRes.data.catalog) {
          setCatalog(catalogRes.data.catalog);
          setAllKeys(catalogRes.data.allKeys || []);
        }
      } catch (err) {
        console.error("Init SetPermission Error:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            message: "Failed to initialize permissions page.",
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    init();
    return () => {
      isMounted = false;
    };
  }, []);

  // When selectedUserId changes, fetch that user's current permissions
  useEffect(() => {
    if (!selectedUserId) return;

    let isMounted = true;
    const fetchUser = async () => {
      try {
        setLoadingUserPerms(true);
        const res = await api.get(`/users/${selectedUserId}`);
        if (res.data?.success && res.data.user && isMounted) {
          const user = res.data.user;
          // Strictly load permissions assigned in MongoDB
          setUserPermissions(Array.isArray(user.permissions) ? user.permissions : []);
        }
      } catch (err) {
        console.error("Fetch User Permissions Error:", err);
      } finally {
        if (isMounted) setLoadingUserPerms(false);
      }
    };

    fetchUser();
    return () => {
      isMounted = false;
    };
  }, [selectedUserId, allKeys]);

  const selectedUser = useMemo(() => {
    return users.find((u) => (u.id || u._id) === selectedUserId) || null;
  }, [users, selectedUserId]);

  // Handle User Change in dropdown
  const handleUserSelect = (e) => {
    const newId = e.target.value;
    setSelectedUserId(newId);
    setSearchParams({ user: newId });
    setFeedback(null);
  };

  // Toggle single action permission
  const togglePermission = (key) => {
    setUserPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // Toggle all permissions for a specific module
  const toggleModulePermissions = (module) => {
    const moduleActionKeys = module.submodules.flatMap((s) =>
      s.actions.map((a) => a.key)
    );
    const hasAll = moduleActionKeys.every((k) => userPermissions.includes(k));

    if (hasAll) {
      // Remove all for this module
      setUserPermissions((prev) =>
        prev.filter((k) => !moduleActionKeys.includes(k))
      );
    } else {
      // Add all for this module
      setUserPermissions((prev) => [
        ...new Set([...prev, ...moduleActionKeys]),
      ]);
    }
  };

  // Toggle all permissions in a submodule
  const toggleSubmodulePermissions = (submodule) => {
    const subActionKeys = submodule.actions.map((a) => a.key);
    const hasAll = subActionKeys.every((k) => userPermissions.includes(k));

    if (hasAll) {
      setUserPermissions((prev) =>
        prev.filter((k) => !subActionKeys.includes(k))
      );
    } else {
      setUserPermissions((prev) => [...new Set([...prev, ...subActionKeys])]);
    }
  };

  // Grant All Permissions
  const handleGrantAll = () => {
    setUserPermissions([...allKeys]);
  };

  // Revoke All Permissions
  const handleRevokeAll = () => {
    setUserPermissions([]);
  };

  // Save Permissions to MongoDB
  const handleSave = async () => {
    if (!selectedUserId) {
      setFeedback({ type: "error", message: "Please select a user first." });
      return;
    }

    try {
      setSaving(true);
      setFeedback(null);
      const res = await api.put(`/users/${selectedUserId}/permissions`, {
        permissions: userPermissions,
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message: `Permissions updated successfully for ${
            selectedUser?.name || "user"
          } (${userPermissions.length} granted).`,
        });
      }
    } catch (err) {
      console.error("Save Permissions Error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to save permissions. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Page Title & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <ShieldCheck className="text-[#5A0000]" size={28} />
            Set User Permissions
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Assign granular feature privileges and operational access to system user accounts.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/admin/permission/user-list"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
          >
            <Users size={14} className="text-[#5A0000]" />
            User List
          </Link>
          <Link
            to="/admin/permission/add-user"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 transition-colors cursor-pointer"
          >
            <UserPlus size={14} className="text-slate-600" />
            + Add User
          </Link>
        </div>
      </div>

      {/* Permission Submodules Navigation */}
      <PermissionNav />

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-start gap-3 text-xs sm:text-sm font-semibold transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
              : "bg-rose-50 text-rose-800 border border-rose-200/80"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* User Selection & Actions Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* User Dropdown Selector */}
          <div className="flex-1 max-w-xl space-y-1.5">
            <label className="text-xs font-black text-slate-700 tracking-wide flex items-center gap-1.5">
              <User size={14} className="text-[#5A0000]" />
              Select User to Configure Permissions <span className="text-rose-500">*</span>
            </label>
            <select
              value={selectedUserId}
              onChange={handleUserSelect}
              disabled={loading}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/15 focus:border-[#5A0000] bg-white cursor-pointer"
            >
              <option value="">-- Choose a user --</option>
              {users.map((u) => (
                <option key={u.id || u._id} value={u.id || u._id}>
                  {u.name} ({u.loginId}) — [{u.role?.toUpperCase()}]
                </option>
              ))}
            </select>
          </div>

          {/* Quick Permission Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-end">
            <button
              type="button"
              onClick={handleGrantAll}
              disabled={!selectedUserId || loadingUserPerms}
              className="px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <CheckSquare size={14} />
              Grant All
            </button>

            <button
              type="button"
              onClick={handleRevokeAll}
              disabled={!selectedUserId || loadingUserPerms}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Square size={14} />
              Revoke All
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedUserId || saving || loadingUserPerms}
              className="px-5 py-2 rounded-xl bg-[#5A0000] hover:bg-[#450000] active:scale-[0.99] text-white text-xs font-black shadow-md shadow-[#5A0000]/25 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed inline-flex items-center gap-2 shrink-0"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={15} />
                  Save Permissions
                </>
              )}
            </button>
          </div>
        </div>

        {/* Selected User Summary Banner */}
        {selectedUser && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="font-bold text-slate-700">
                Editing: <span className="text-slate-900 font-black">{selectedUser.name}</span>
              </span>
              <span className="text-slate-400">|</span>
              <span className="font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                ID: {selectedUser.loginId}
              </span>
              <span className="text-slate-400">|</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold uppercase text-[10px] bg-slate-100 text-slate-700">
                {selectedUser.role}
              </span>
            </div>

            <div className="text-xs font-bold text-[#5A0000]">
              {userPermissions.length} of {allKeys.length} permissions active
            </div>
          </div>
        )}
      </div>

      {/* Permissions Matrix */}
      {loading || loadingUserPerms ? (
        <div className="py-24 bg-white rounded-2xl border border-slate-200/80 flex flex-col items-center justify-center gap-3 text-slate-400 shadow-2xs">
          <Loader2 className="animate-spin text-[#5A0000]" size={36} />
          <span className="text-sm font-semibold">
            Loading permissions configuration...
          </span>
        </div>
      ) : (
        <div className="space-y-6">
          {catalog.map((mod) => {
            const ModIcon = MODULE_ICONS[mod.moduleKey] || FolderKanban;
            const moduleActionKeys = mod.submodules.flatMap((s) =>
              s.actions.map((a) => a.key)
            );
            const grantedInMod = moduleActionKeys.filter((k) =>
              userPermissions.includes(k)
            ).length;
            const isAllInMod =
              moduleActionKeys.length > 0 &&
              grantedInMod === moduleActionKeys.length;

            return (
              <div
                key={mod.moduleKey}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden"
              >
                {/* Module Header Bar */}
                <div className="p-4 sm:p-5 bg-slate-50/70 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#5A0000]/10 text-[#5A0000] flex items-center justify-center shrink-0">
                      <ModIcon size={18} />
                    </div>
                    <div>
                      <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                        {mod.moduleTitle}
                      </h2>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {grantedInMod} / {moduleActionKeys.length} actions allowed
                      </span>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer self-start sm:self-auto bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={isAllInMod}
                      onChange={() => toggleModulePermissions(mod)}
                      className="rounded text-[#5A0000] focus:ring-[#5A0000] cursor-pointer"
                    />
                    <span>Select All in {mod.moduleTitle}</span>
                  </label>
                </div>

                {/* Submodules Grid */}
                <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {mod.submodules.map((sub) => {
                    const subActionKeys = sub.actions.map((a) => a.key);
                    const isAllInSub =
                      subActionKeys.length > 0 &&
                      subActionKeys.every((k) => userPermissions.includes(k));

                    return (
                      <div
                        key={sub.key}
                        className="p-4 rounded-xl border border-slate-200/90 hover:border-slate-300 bg-slate-50/40 hover:bg-white transition-all space-y-3"
                      >
                        {/* Submodule Title + Header Checkbox */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/60">
                          <span className="font-extrabold text-xs sm:text-[13px] text-slate-900">
                            {sub.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleSubmodulePermissions(sub)}
                            className="text-[10px] font-bold text-[#5A0000] hover:underline cursor-pointer"
                          >
                            {isAllInSub ? "Clear All" : "Check All"}
                          </button>
                        </div>

                        {/* Actions Checkboxes */}
                        <div className="grid grid-cols-2 gap-2 pt-0.5">
                          {sub.actions.map((act) => {
                            const isChecked = userPermissions.includes(act.key);

                            return (
                              <label
                                key={act.key}
                                className={`flex items-center gap-2 p-2 rounded-lg border text-xs font-semibold cursor-pointer transition-all ${
                                  isChecked
                                    ? "bg-[#5A0000]/5 border-[#5A0000]/25 text-[#5A0000]"
                                    : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => togglePermission(act.key)}
                                  className="rounded text-[#5A0000] focus:ring-[#5A0000] cursor-pointer"
                                />
                                <span className="select-none">{act.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bottom Save Action Bar */}
      <div className="sticky bottom-4 z-20 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-300/80 p-4 shadow-xl flex items-center justify-between gap-4">
        <div className="text-xs text-slate-600">
          Selected User:{" "}
          <strong className="text-slate-900">
            {selectedUser?.name || "None"}
          </strong>{" "}
          ({userPermissions.length} permissions assigned)
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={!selectedUserId || saving}
          className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-black shadow-md shadow-[#5A0000]/25 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed shrink-0"
        >
          {saving ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save size={14} />
              Save Permissions
            </>
          )}
        </button>
      </div>
    </div>
  );
}
