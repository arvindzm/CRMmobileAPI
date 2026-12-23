import React, { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Plus,
  Edit3,
  Trash2,
  Search,
  Upload,
  FileText,
  Eye,
  X,
} from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import { hasHrmsAction } from "../utils/hrmsPermissions";
import {
  ConfirmDialog,
  EmptyState,
  FeedbackBanner,
  LoadingState,
  StatusBadge,
} from "../components/HrmsUi";

const emptyForm = {
  employeeCode: "",
  userId: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  departmentId: "",
  siteId: "",
  reportingManagerId: "",
  designation: "",
  employmentType: "Full-Time",
  joiningDate: "",
  status: "Active",
};

export default function HrmsEmployees() {
  const { me } = useOutletContext() || {};
  const canCreate = hasHrmsAction(me, "hrms_employee_create", "hrms_employee_manage");
  const canEdit = hasHrmsAction(me, "hrms_employee_edit", "hrms_employee_manage");
  const canDelete = hasHrmsAction(me, "hrms_employee_delete", "hrms_employee_manage");
  const canUpload =
    hasHrmsAction(me, "hrms_file_upload") || canCreate || canEdit;

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [eligibleUsers, setEligibleUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [profileEmp, setProfileEmp] = useState(null);
  const [profileExtras, setProfileExtras] = useState({ shifts: [], balances: [], attendance: [] });
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadMeta = useCallback(async () => {
    try {
      const [dRes, sRes] = await Promise.all([
        hrmsApi.listDepartments({ activeOnly: "true" }),
        hrmsApi.listSites({ activeOnly: "true" }),
      ]);
      setDepartments(dRes.data || []);
      setSites(sRes.data || []);
    } catch {
      // Handled per-view
    }
  }, []);

  const loadEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const res = await hrmsApi.listEmployees({
        search,
        departmentId: departmentId || undefined,
        siteId: siteId || undefined,
        status: statusFilter,
        page,
        limit: 15,
      });
      setItems(res.data || []);
      setTotalPages(res.pagination?.totalPages || 1);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load employees.",
      });
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, siteId, statusFilter, page]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const openProfile = async (emp) => {
    setProfileEmp(emp);
    setProfileExtras({ shifts: [], balances: [], attendance: [] });
    try {
      const [sh, bal, att] = await Promise.all([
        hrmsApi.listShiftAssignments({ employeeId: emp._id }),
        hrmsApi.listLeaveBalances({ employeeId: emp._id, year: new Date().getFullYear() }),
        hrmsApi.listAttendance({ employeeId: emp._id, limit: 5 }),
      ]);
      setProfileExtras({
        shifts: sh.data || [],
        balances: bal.data || [],
        attendance: att.data || [],
      });
    } catch {
      // Partial profile still renders
    }
  };

  const loadEligibleUsers = useCallback(async (includeEmployeeId = null) => {
    try {
      setLoadingUsers(true);
      const res = await hrmsApi.listEligibleEmployeeUsers(
        includeEmployeeId ? { includeEmployeeId } : undefined
      );
      setEligibleUsers(res.data || []);
    } catch {
      setEligibleUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const applyUserDetailsToForm = useCallback((prev, userObj, overwriteCode = true) => {
    if (!userObj) return prev;
    const nameParts = String(userObj.name || "").trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ");
    const rawJoin = String(userObj.joiningDate || "").trim();
    const normalizedJoin = /^\d{4}-\d{2}-\d{2}$/.test(rawJoin)
      ? rawJoin
      : /^\d{2}-\d{2}-\d{4}$/.test(rawJoin)
      ? `${rawJoin.slice(6, 10)}-${rawJoin.slice(3, 5)}-${rawJoin.slice(0, 2)}`
      : prev.joiningDate;
    return {
      ...prev,
      userId: userObj._id,
      employeeCode: overwriteCode
        ? (userObj.employeeCode || userObj.loginId || prev.employeeCode).toUpperCase()
        : prev.employeeCode,
      firstName: firstName || prev.firstName,
      lastName: lastName || prev.lastName,
      email: userObj.email || prev.email,
      phone: userObj.phone || prev.phone,
      joiningDate: normalizedJoin,
      designation: prev.designation || userObj.userType || "",
    };
  }, []);

  const handleEmployeeCodeChange = (val) => {
    const clean = val.trim().toLowerCase();
    const matchedUser =
      !editing && clean
        ? eligibleUsers.find(
            (u) =>
              String(u.loginId || "").toLowerCase() === clean ||
              String(u.employeeCode || "").toLowerCase() === clean
          )
        : null;
    setForm((prev) => {
      const next = { ...prev, employeeCode: val };
      return matchedUser ? applyUserDetailsToForm(next, matchedUser, false) : next;
    });
  };

  const handleSelectLinkedUser = (selectedId) => {
    if (!selectedId) {
      setForm((prev) => ({ ...prev, userId: "" }));
      return;
    }
    const matchedUser = eligibleUsers.find((u) => String(u._id) === String(selectedId));
    setForm((prev) =>
      matchedUser && !editing
        ? applyUserDetailsToForm(prev, matchedUser, true)
        : { ...prev, userId: selectedId }
    );
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
    loadEligibleUsers(null);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      employeeCode: emp.employeeCode || "",
      userId: emp.userId?._id || emp.userId || "",
      firstName: emp.firstName || "",
      lastName: emp.lastName || "",
      email: emp.email || "",
      phone: emp.phone || "",
      departmentId: emp.departmentId?._id || emp.departmentId || "",
      siteId: emp.siteId?._id || emp.siteId || "",
      reportingManagerId: emp.reportingManagerId?._id || emp.reportingManagerId || "",
      designation: emp.designation || "",
      employmentType: emp.employmentType || "Full-Time",
      joiningDate: emp.joiningDate || "",
      status: emp.status || "Active",
    });
    setModalOpen(true);
    loadEligibleUsers(emp._id);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const payload = {
        ...form,
        userId: form.userId || null,
        departmentId: form.departmentId || null,
        siteId: form.siteId || null,
        reportingManagerId: form.reportingManagerId || null,
      };
      if (editing) {
        await hrmsApi.updateEmployee(editing._id, payload);
        setFeedback({ type: "success", text: "Employee updated successfully." });
      } else {
        await hrmsApi.createEmployee(payload);
        setFeedback({ type: "success", text: "Employee created successfully." });
      }
      setModalOpen(false);
      loadEmployees();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    try {
      await hrmsApi.deleteEmployee(confirmDelete._id);
      setFeedback({ type: "success", text: "Employee deleted." });
      setConfirmDelete(null);
      loadEmployees();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Delete failed." });
    }
  };

  const handleUploadDoc = async (empId, file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("entityType", "HrmsEmployee");
    fd.append("entityId", empId);
    fd.append("category", "EmployeeDocument");
    try {
      await hrmsApi.uploadPrivateFile(fd);
      setFeedback({ type: "success", text: "Private document uploaded securely." });
      loadEmployees();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.message || "Upload failed." });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black text-slate-900">Employee Master</h2>
        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer"
          >
            <Plus size={14} /> Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Code, name, phone, email..."
            className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
          />
        </div>
        <select
          value={departmentId}
          onChange={(e) => { setDepartmentId(e.target.value); setPage(1); }}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
        >
          <option value="">All Departments</option>
          {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <select
          value={siteId}
          onChange={(e) => { setSiteId(e.target.value); setPage(1); }}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
        >
          <option value="">All Sites</option>
          {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
        >
          <option value="All">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="On Leave">On Leave</option>
          <option value="Terminated">Terminated</option>
        </select>
      </div>

      <FeedbackBanner feedback={feedback} onClose={() => setFeedback(null)} />

      {loading ? (
        <LoadingState text="Loading employees..." />
      ) : items.length === 0 ? (
        <EmptyState text="No employees found matching your filters." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Department / Site</th>
                <th className="py-2.5 px-3">Private Docs</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((emp) => (
                <tr key={emp._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono font-bold text-[#5A0000]">{emp.employeeCode}</td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{emp.fullName}</div>
                    <div className="text-[11px] text-slate-500">{emp.designation || emp.employmentType}</div>
                    {emp.userId?.loginId && (
                      <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        User: {emp.userId.loginId}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    <div>{emp.departmentId?.name || "—"}</div>
                    <div className="text-[11px] text-slate-400">{emp.siteId?.name || "—"}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-1">
                      {(emp.documents || []).map((doc) => (
                        <button
                          key={doc.fileId}
                          type="button"
                          onClick={() => hrmsApi.openPrivateFile(doc.fileId, doc.fileName)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold cursor-pointer"
                          title={doc.fileName}
                        >
                          <FileText size={11} /> View
                        </button>
                      ))}
                      {canUpload && (
                        <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[11px] font-bold cursor-pointer">
                          <Upload size={11} /> Upload
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => handleUploadDoc(emp._id, e.target.files?.[0])}
                          />
                        </label>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3"><StatusBadge status={emp.status} /></td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button type="button" onClick={() => openProfile(emp)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer" title="View Profile"><Eye size={13} /></button>
                    {canEdit && (
                      <button type="button" onClick={() => openEdit(emp)} className="p-1.5 rounded-lg bg-sky-50 text-sky-700 cursor-pointer" title="Edit"><Edit3 size={13} /></button>
                    )}
                    {canDelete && (
                      <button type="button" onClick={() => setConfirmDelete(emp)} className="p-1.5 rounded-lg bg-rose-50 text-rose-700 cursor-pointer" title="Delete"><Trash2 size={13} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Prev</button>
          <span className="font-bold">Page {page} / {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1 rounded border disabled:opacity-40 cursor-pointer">Next</button>
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl w-full max-w-lg p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">{editing ? "Edit Employee" : "New Employee"}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required disabled={Boolean(editing)} placeholder="Employee Code / Login ID" value={form.employeeCode} onChange={(e) => handleEmployeeCodeChange(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold disabled:bg-slate-100" />
              <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Link Existing Staff / Office User Account (Optional)
              </label>
              <select
                value={form.userId}
                onChange={(e) => handleSelectLinkedUser(e.target.value)}
                disabled={loadingUsers}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white disabled:bg-slate-100"
              >
                <option value="">
                  {loadingUsers
                    ? "Loading eligible accounts..."
                    : editing?.userId
                    ? "-- Unlink User Account --"
                    : "-- Not Linked --"}
                </option>
                {eligibleUsers.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} — {u.loginId}{u.email ? ` (${u.email})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="First Name" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input placeholder="Last Name" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
              <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">Select Department</option>
                {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
              <select value={form.siteId} onChange={(e) => setForm({ ...form, siteId: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="">Select Site</option>
                {sites.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Intern">Intern</option>
              </select>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
                <option value="Terminated">Terminated</option>
              </select>
              <input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#5A0000] text-white text-xs font-bold cursor-pointer">{saving ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      {/* Employee Profile Detail Modal */}
      {profileEmp && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl p-5 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">{profileEmp.fullName}</h3>
                <p className="text-xs font-mono text-[#5A0000] font-bold">{profileEmp.employeeCode} • {profileEmp.designation || profileEmp.employmentType}</p>
              </div>
              <button type="button" onClick={() => setProfileEmp(null)} className="text-slate-400 cursor-pointer"><X size={18} /></button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div><span className="text-slate-500 block">Department</span><strong>{profileEmp.departmentId?.name || "—"}</strong></div>
              <div><span className="text-slate-500 block">Site</span><strong>{profileEmp.siteId?.name || "—"}</strong></div>
              <div><span className="text-slate-500 block">Status</span><StatusBadge status={profileEmp.status} /></div>
              <div><span className="text-slate-500 block">Email</span><strong>{profileEmp.email || "—"}</strong></div>
              <div><span className="text-slate-500 block">Phone</span><strong>{profileEmp.phone || "—"}</strong></div>
              <div><span className="text-slate-500 block">Joined</span><strong>{profileEmp.joiningDate || "—"}</strong></div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                <h4 className="font-black text-slate-800">Assigned Shifts</h4>
                {profileExtras.shifts.length === 0 ? <p className="text-slate-400">No shift assignments.</p> : profileExtras.shifts.map((s) => (
                  <div key={s._id} className="flex justify-between">
                    <span>{s.shiftId?.name} ({s.shiftId?.startTime}–{s.shiftId?.endTime})</span>
                    <span className="font-mono text-slate-500">{s.effectiveFrom}</span>
                  </div>
                ))}
              </div>
              <div className="border border-slate-200 rounded-xl p-3 space-y-1.5">
                <h4 className="font-black text-slate-800">Leave Balances ({new Date().getFullYear()})</h4>
                {profileExtras.balances.length === 0 ? <p className="text-slate-400">No balances set.</p> : profileExtras.balances.map((b) => (
                  <div key={b._id} className="flex justify-between">
                    <span>{b.leaveTypeId?.name}</span>
                    <strong className="text-emerald-700">{b.remaining} / {b.openingBalance + b.credited}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
              <h4 className="font-black text-slate-800">Private Documents ({(profileEmp.documents || []).length})</h4>
              {(profileEmp.documents || []).length === 0 ? <p className="text-slate-400">No documents attached.</p> : (
                <div className="flex flex-wrap gap-2">
                  {profileEmp.documents.map((d) => (
                    <button key={d.fileId} type="button" onClick={() => hrmsApi.openPrivateFile(d.fileId, d.fileName)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer">
                      <FileText size={12} /> {d.fileName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Employee?"
        message={`Permanently delete ${confirmDelete?.fullName} (${confirmDelete?.employeeCode})?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
}
