export const HRMS_DOMAIN_GRANULAR_KEYS = {
  hrms_department_manage: [
    "hrms_department_view",
    "hrms_department_create",
    "hrms_department_edit",
    "hrms_department_delete",
  ],
  hrms_site_manage: [
    "hrms_site_view",
    "hrms_site_create",
    "hrms_site_edit",
    "hrms_site_delete",
  ],
  hrms_employee_manage: [
    "hrms_employee_view",
    "hrms_employee_create",
    "hrms_employee_edit",
    "hrms_employee_delete",
  ],
  hrms_shift_manage: [
    "hrms_shift_view",
    "hrms_shift_create",
    "hrms_shift_edit",
    "hrms_shift_delete",
  ],
  hrms_attendance_manage: [
    "hrms_attendance_view",
    "hrms_attendance_create",
    "hrms_attendance_edit",
    "hrms_attendance_approve",
  ],
  hrms_leave_manage: [
    "hrms_leave_view",
    "hrms_leave_create",
    "hrms_leave_edit",
    "hrms_leave_approve",
  ],
  hrms_holiday_manage: [
    "hrms_holiday_view",
    "hrms_holiday_create",
    "hrms_holiday_edit",
    "hrms_holiday_delete",
  ],
  hrms_overtime_manage: [
    "hrms_overtime_view",
    "hrms_overtime_create",
    "hrms_overtime_approve",
  ],
  hrms_salary_manage: [
    "hrms_salary_view",
    "hrms_salary_create",
    "hrms_salary_edit",
  ],
};

export function hasHrmsAction(me, requiredKey, legacyKey = null) {
  if (!me) return false;
  if (me.hrmsRole === "hr_super_admin" || me.hrmsRole === "hr_manager") {
    return true;
  }

  const perms = Array.isArray(me.permissions) ? me.permissions : [];
  if (perms.includes("hrms_full_access")) {
    return true;
  }

  if (requiredKey && perms.includes(requiredKey)) {
    return true;
  }

  if (legacyKey && perms.includes(legacyKey)) {
    const domainKeys = HRMS_DOMAIN_GRANULAR_KEYS[legacyKey] || [];
    const hasExplicitDomainKey = domainKeys.some((k) => perms.includes(k));
    if (!hasExplicitDomainKey) {
      return true;
    }
  }

  return false;
}
