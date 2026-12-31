// Report downloads for the chatbot (CSV / Excel / PDF) using the packages the
// portal already has (xlsx, jspdf; loaded only when a download is asked for).
// The rows come from the server's read-only report download, which checks the
// user's permission again and returns only sanitized, allowed fields.

const prettyKey = (k) =>
  String(k)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

const isPlain = (v) => v === null || v === undefined || ["string", "number", "boolean"].includes(typeof v);
const columnsOf = (rows) => [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => isPlain(r[k]))))];
const fileBase = (title, period) =>
  `${title} ${period || ""}`.trim().replace(/[^\w\- ]+/g, " ").replace(/\s+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "report";

// A cell that starts with = + - @ is opened by spreadsheet programs as a
// formula; it is written as text instead.
const safeCell = (v) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
};

function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const headerLines = (report) => [
  report.title,
  report.period ? `Period: ${report.period}` : "",
  `Generated on: ${report.generatedOn || ""}`,
  ...Object.entries(report.summary || {}).filter(([, v]) => isPlain(v)).map(([k, v]) => `${k}: ${v ?? ""}`),
].filter(Boolean);

export function downloadCsv(report) {
  const rows = report.rows || [];
  const cols = columnsOf(rows);
  const esc = (v) => `"${safeCell(v).replace(/"/g, '""')}"`;
  const lines = [
    ...headerLines(report).map((l) => esc(l)),
    "",
    cols.map((c) => esc(prettyKey(c))).join(","),
    ...rows.map((r) => cols.map((c) => esc(r[c])).join(",")),
  ];
  save(new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" }), `${fileBase(report.title, report.period)}.csv`);
}

export async function downloadXlsx(report) {
  const XLSX = await import("xlsx");
  const rows = report.rows || [];
  const cols = columnsOf(rows);
  const aoa = [
    ...headerLines(report).map((l) => [safeCell(l)]),
    [],
    cols.map(prettyKey),
    ...rows.map((r) => cols.map((c) => (typeof r[c] === "number" ? r[c] : safeCell(r[c])))),
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  XLSX.writeFile(wb, `${fileBase(report.title, report.period)}.xlsx`);
}

export async function downloadPdf(report) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  // The built-in PDF font has no ₹ sign.
  const txt = (v) => String(v ?? "").replace(/₹/g, "Rs. ");
  const rows = report.rows || [];
  const cols = columnsOf(rows).slice(0, 12);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 30;
  const colW = (pageW - margin * 2) / Math.max(cols.length, 1);
  const fit = (s) => {
    let out = txt(s);
    while (out.length > 1 && doc.getTextWidth(out) > colW - 4) out = out.slice(0, -1);
    return out.length < txt(s).length ? `${out.slice(0, -1)}…` : out;
  };
  let y = margin;
  doc.setFontSize(12);
  for (const [i, line] of headerLines(report).entries()) {
    doc.setFontSize(i === 0 ? 13 : 9);
    doc.text(txt(line), margin, y);
    y += i === 0 ? 18 : 12;
  }
  y += 6;
  const header = () => {
    doc.setFontSize(8);
    doc.setFont(undefined, "bold");
    cols.forEach((c, i) => doc.text(fit(prettyKey(c)), margin + i * colW + 2, y));
    doc.setFont(undefined, "normal");
    y += 4;
    doc.line(margin, y, pageW - margin, y);
    y += 10;
  };
  header();
  for (const r of rows) {
    if (y > pageH - margin) {
      doc.addPage();
      y = margin;
      header();
    }
    cols.forEach((c, i) => doc.text(fit(r[c]), margin + i * colW + 2, y));
    y += 12;
  }
  doc.save(`${fileBase(report.title, report.period)}.pdf`);
}
