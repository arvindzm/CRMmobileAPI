/**
 * In-memory-only store for newly created user credentials within the current
 * browser tab session. Never persisted to localStorage, sessionStorage, or DB.
 * Cleared automatically on page refresh or tab close.
 */
const sessionCredentialsMap = new Map();

export function setSessionCredentials(userId, credentials) {
  if (!userId || !credentials?.password) return;
  sessionCredentialsMap.set(String(userId), {
    id: String(userId),
    employeeCode: credentials.employeeCode || "",
    loginId: credentials.loginId || "",
    password: credentials.password,
    name: credentials.name || "",
    userType: credentials.userType || "",
  });
}

export function getSessionCredentials(userId) {
  if (!userId) return null;
  return sessionCredentialsMap.get(String(userId)) || null;
}
