// UI-only hint for showing or hiding write buttons on pages shared by Admin and Office users.
// The backend enforces the same keys on every request; hiding a button never grants anything.
export const OFFICE_WRITE_KEYS = {
  collectPayment: ["plot_pay_amount_create"],
  editPayment: ["plot_pay_amount_edit"],
  createHold: ["plot_hold_create"],
  approveHold: ["plot_approvals_action"],
  convertHold: ["booking_create"],
  saveRegistry: ["plot_registry_create"],
  editRegistryTemplate: [], // system administrator only
  cancelBooking: ["booking_create"],
  changePlotStatus: ["master_plot_edit"],
};

export const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("currentUser") || "{}") || {};
  } catch {
    return {};
  }
};

const isAdminSession = (u) =>
  u?.loginId === "123654" || u?.accountType === "system_admin" || u?.accountType === "admin";

/** true when the logged-in user may use the action (admin always; office users need a key). */
export const canPerform = (action, user = getStoredUser()) => {
  if (isAdminSession(user)) return true;
  if (user?.accountType !== "office_user") return true;
  const perms = Array.isArray(user?.permissions) ? user.permissions : [];
  return (OFFICE_WRITE_KEYS[action] || []).some((k) => perms.includes(k));
};
