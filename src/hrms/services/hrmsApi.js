import axios from "axios";
import { API_ORIGIN } from "../../services/api";

const hrmsClient = axios.create({
  baseURL: `${API_ORIGIN}/api/v1/hrms`,
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

hrmsClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const hrmsApi = {
  getMe: () => hrmsClient.get("/auth/me").then((r) => r.data),
  getOverview: () => hrmsClient.get("/overview").then((r) => r.data),

  // Departments
  listDepartments: (params) =>
    hrmsClient.get("/departments", { params }).then((r) => r.data),
  createDepartment: (payload) =>
    hrmsClient.post("/departments", payload).then((r) => r.data),
  updateDepartment: (id, payload) =>
    hrmsClient.put(`/departments/${id}`, payload).then((r) => r.data),
  deleteDepartment: (id) =>
    hrmsClient.delete(`/departments/${id}`).then((r) => r.data),

  // Sites
  listSites: (params) =>
    hrmsClient.get("/sites", { params }).then((r) => r.data),
  createSite: (payload) =>
    hrmsClient.post("/sites", payload).then((r) => r.data),
  updateSite: (id, payload) =>
    hrmsClient.put(`/sites/${id}`, payload).then((r) => r.data),
  deleteSite: (id) =>
    hrmsClient.delete(`/sites/${id}`).then((r) => r.data),

  // Employees
  listEmployees: (params) =>
    hrmsClient.get("/employees", { params }).then((r) => r.data),
  listEmployeeLookup: () =>
    hrmsClient.get("/employees/lookup").then((r) => r.data),
  listEligibleEmployeeUsers: (params) =>
    hrmsClient.get("/employees/eligible-users", { params }).then((r) => r.data),
  createEmployee: (payload) =>
    hrmsClient.post("/employees", payload).then((r) => r.data),
  updateEmployee: (id, payload) =>
    hrmsClient.put(`/employees/${id}`, payload).then((r) => r.data),
  deleteEmployee: (id) =>
    hrmsClient.delete(`/employees/${id}`).then((r) => r.data),

  // Audit Logs
  listAuditLogs: (params) =>
    hrmsClient.get("/audit-logs", { params }).then((r) => r.data),

  // Private Storage
  uploadPrivateFile: (formData) =>
    hrmsClient
      .post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),

  openPrivateFile: async (fileId, fileName) => {
    const res = await hrmsClient.get(`/files/${fileId}`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.download = fileName || "document";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },

  // Phase 2: Shifts & Assignments
  listShifts: (params) =>
    hrmsClient.get("/shifts", { params }).then((r) => r.data),
  createShift: (payload) =>
    hrmsClient.post("/shifts", payload).then((r) => r.data),
  updateShift: (id, payload) =>
    hrmsClient.put(`/shifts/${id}`, payload).then((r) => r.data),
  deactivateShift: (id) =>
    hrmsClient.put(`/shifts/${id}/deactivate`).then((r) => r.data),
  listShiftAssignments: (params) =>
    hrmsClient.get("/shift-assignments", { params }).then((r) => r.data),
  assignShift: (payload) =>
    hrmsClient.post("/shift-assignments", payload).then((r) => r.data),
  deactivateShiftAssignment: (id) =>
    hrmsClient.put(`/shift-assignments/${id}/deactivate`).then((r) => r.data),

  // Phase 2: Attendance & Regularization
  listAttendance: (params) =>
    hrmsClient.get("/attendance", { params }).then((r) => r.data),
  getMonthlyAttendance: (params) =>
    hrmsClient.get("/attendance/monthly-summary", { params }).then((r) => r.data),
  checkIn: (payload) =>
    hrmsClient.post("/attendance/check-in", payload).then((r) => r.data),
  checkOut: (payload) =>
    hrmsClient.post("/attendance/check-out", payload).then((r) => r.data),
  requestRegularization: (payload) =>
    hrmsClient.post("/attendance/regularize", payload).then((r) => r.data),
  reviewRegularization: (id, payload) =>
    hrmsClient.put(`/attendance/${id}/regularize/review`, payload).then((r) => r.data),

  // Phase 3: Holidays
  listHolidays: (params) =>
    hrmsClient.get("/holidays", { params }).then((r) => r.data),
  createHoliday: (payload) =>
    hrmsClient.post("/holidays", payload).then((r) => r.data),
  updateHoliday: (id, payload) =>
    hrmsClient.put(`/holidays/${id}`, payload).then((r) => r.data),
  deactivateHoliday: (id) =>
    hrmsClient.put(`/holidays/${id}/deactivate`).then((r) => r.data),

  // Phase 3: Leave Types, Balances & Applications
  listLeaveTypes: (params) =>
    hrmsClient.get("/leave-types", { params }).then((r) => r.data),
  createLeaveType: (payload) =>
    hrmsClient.post("/leave-types", payload).then((r) => r.data),
  updateLeaveType: (id, payload) =>
    hrmsClient.put(`/leave-types/${id}`, payload).then((r) => r.data),
  listLeaveBalances: (params) =>
    hrmsClient.get("/leave-balances", { params }).then((r) => r.data),
  upsertLeaveBalance: (payload) =>
    hrmsClient.post("/leave-balances", payload).then((r) => r.data),
  triggerLeaveAccrual: (payload = {}) =>
    hrmsClient.post("/leave-balances/accrue", payload).then((r) => r.data),
  listLeaves: (params) =>
    hrmsClient.get("/leaves", { params }).then((r) => r.data),
  applyLeave: (payload) =>
    hrmsClient.post("/leaves", payload).then((r) => r.data),
  reviewLeave: (id, payload) =>
    hrmsClient.put(`/leaves/${id}/review`, payload).then((r) => r.data),
  requestLeaveCancel: (id, payload) =>
    hrmsClient.put(`/leaves/${id}/cancel-request`, payload).then((r) => r.data),
  cancelLeave: (id) =>
    hrmsClient.put(`/leaves/${id}/cancel`).then((r) => r.data),

  // Phase 3: Overtime
  listOvertime: (params) =>
    hrmsClient.get("/overtime", { params }).then((r) => r.data),
  getOvertimeSummary: (params) =>
    hrmsClient.get("/overtime/summary", { params }).then((r) => r.data),
  createOvertime: (payload) =>
    hrmsClient.post("/overtime", payload).then((r) => r.data),
  reviewOvertime: (id, payload) =>
    hrmsClient.put(`/overtime/${id}/review`, payload).then((r) => r.data),

  // Phase 4: Payroll Rules, Salary Structures, Payroll, Payments & Payslips
  getPayrollConfig: () =>
    hrmsClient.get("/payroll/config").then((r) => r.data),
  savePayrollConfig: (payload) =>
    hrmsClient.put("/payroll/config", payload).then((r) => r.data),
  listSalaryStructures: (params) =>
    hrmsClient.get("/salary-structures", { params }).then((r) => r.data),
  createSalaryStructure: (payload) =>
    hrmsClient.post("/salary-structures", payload).then((r) => r.data),
  listPayrolls: (params) =>
    hrmsClient.get("/payrolls", { params }).then((r) => r.data),
  generatePayroll: (payload) =>
    hrmsClient.post("/payrolls/generate", payload).then((r) => r.data),
  submitPayroll: (id) =>
    hrmsClient.put(`/payrolls/${id}/submit`).then((r) => r.data),
  reviewPayroll: (id, payload) =>
    hrmsClient.put(`/payrolls/${id}/review`, payload).then((r) => r.data),
  payPayroll: (id, payload) =>
    hrmsClient.post(`/payrolls/${id}/pay`, payload).then((r) => r.data),
  reconcilePayrollPayments: (payload = {}) =>
    hrmsClient.post("/payrolls/reconcile-payments", payload).then((r) => r.data),
  listPayslips: (params) =>
    hrmsClient.get("/payslips", { params }).then((r) => r.data),
  getPayslip: (id) =>
    hrmsClient.get(`/payslips/${id}`).then((r) => r.data),

  // Employee Advances
  listAdvances: (params) =>
    hrmsClient.get("/advances", { params }).then((r) => r.data),
  getEmployeeAdvanceSummary: (employeeId) =>
    hrmsClient.get(`/advances/employee/${employeeId}/summary`).then((r) => r.data),
  createAdvance: (payload) =>
    hrmsClient.post("/advances", payload).then((r) => r.data),
  reviewAdvance: (id, payload) =>
    hrmsClient.put(`/advances/${id}/review`, payload).then((r) => r.data),
  disburseAdvance: (id, payload) =>
    hrmsClient.put(`/advances/${id}/disburse`, payload).then((r) => r.data),
  cancelAdvance: (id, payload) =>
    hrmsClient.put(`/advances/${id}/cancel`, payload || {}).then((r) => r.data),

  // Employee Bonuses
  listBonuses: (params) =>
    hrmsClient.get("/bonuses", { params }).then((r) => r.data),
  createBonus: (payload) =>
    hrmsClient.post("/bonuses", payload).then((r) => r.data),
  reviewBonus: (id, payload) =>
    hrmsClient.put(`/bonuses/${id}/review`, payload).then((r) => r.data),
  cancelBonus: (id, payload) =>
    hrmsClient.put(`/bonuses/${id}/cancel`, payload || {}).then((r) => r.data),

  // Phase 5A: Reports
  getReport: (category, params) =>
    hrmsClient.get(`/reports/${category}`, { params }).then((r) => r.data),

  // Employee Self-Service Attendance
  getMyAttendance: (params) =>
    hrmsClient.get("/my-attendance", { params }).then((r) => r.data),
  myCheckIn: (payload) =>
    hrmsClient.post("/my-attendance/check-in", payload).then((r) => r.data),
  myCheckOut: (payload) =>
    hrmsClient.post("/my-attendance/check-out", payload).then((r) => r.data),
  myRegularize: (payload) =>
    hrmsClient.post("/my-attendance/regularize", payload).then((r) => r.data),
  uploadMyPhoto: (formData) =>
    hrmsClient
      .post("/my-attendance/photo", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),
  fetchPhotoBlobUrl: async (fileId, isSelf = false) => {
    const path = isSelf ? `/my-attendance/photo/${fileId}` : `/files/${fileId}`;
    const res = await hrmsClient.get(path, { responseType: "blob" });
    return URL.createObjectURL(res.data);
  },
  getAttendanceCalendar: (params) =>
    hrmsClient.get("/attendance/calendar", { params }).then((r) => r.data),

  // Employee Self-Service Leaves
  getMyLeaves: (params) =>
    hrmsClient.get("/my-leaves", { params }).then((r) => r.data),
  applyMyLeave: (payload) =>
    hrmsClient.post("/my-leaves", payload).then((r) => r.data),
  uploadMyLeaveDocument: (formData) =>
    hrmsClient
      .post("/my-leaves/document", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),
  cancelMyLeave: (id, payload) =>
    hrmsClient.put(`/my-leaves/${id}/cancel`, payload || {}).then((r) => r.data),
  markMyLeaveNotificationsRead: () =>
    hrmsClient.patch("/my-leaves/notifications/read-all").then((r) => r.data),
};

export default hrmsApi;
