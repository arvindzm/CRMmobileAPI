export const formatInrAmount = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
};

export const formatLedgerDateTime = (isoString) => {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export const STATUS_BADGE_MAP = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-sky-50 text-sky-800 border-sky-200",
  Paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-800 border-rose-200",
  Active: "bg-amber-50 text-amber-800 border-amber-200",
  "Partially Recovered": "bg-sky-50 text-sky-800 border-sky-200",
  Settled: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

