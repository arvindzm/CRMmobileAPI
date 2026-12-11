import React from "react";
import { Copy, FileSpreadsheet, FileText, Printer } from "lucide-react";
import * as XLSX from "xlsx";

const csvEscape = (val) => {
  const s = String(val ?? "");
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export const exportRowsToXlsx = (filename, columns, rows, formatCellValue) => {
  const exportCols = columns.filter((c) => c.type !== "action");
  const data = rows.map((row) => {
    const obj = {};
    for (const col of exportCols) {
      obj[col.label] = formatCellValue(row[col.key], col.format, row);
    }
    return obj;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Report");
  XLSX.writeFile(wb, `${filename}.xlsx`);
};

export default function ExportMenu({
  reportId,
  columns,
  rows,
  formatCellValue,
  onCopySuccess,
}) {
  const exportCols = columns.filter((c) => c.type !== "action");

  const handleCopy = async () => {
    const header = exportCols.map((c) => c.label).join("\t");
    const lines = rows.map((r) =>
      exportCols
        .map((c) => formatCellValue(r[c.key], c.format, r))
        .join("\t")
    );
    try {
      await navigator.clipboard.writeText([header, ...lines].join("\n"));
      onCopySuccess?.("Copied report rows to clipboard.");
    } catch {
      onCopySuccess?.("Unable to copy to clipboard.");
    }
  };

  const handleCsv = () => {
    const header = exportCols.map((c) => csvEscape(c.label)).join(",");
    const lines = rows.map((r) =>
      exportCols
        .map((c) => csvEscape(formatCellValue(r[c.key], c.format, r)))
        .join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${reportId}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExcel = () => {
    exportRowsToXlsx(reportId, columns, rows, formatCellValue);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
      >
        <Copy size={13} />
        <span>Copy</span>
      </button>
      <button
        type="button"
        onClick={handleCsv}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
      >
        <FileText size={13} />
        <span>CSV</span>
      </button>
      <button
        type="button"
        onClick={handleExcel}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-emerald-700 text-xs font-semibold cursor-pointer"
      >
        <FileSpreadsheet size={13} />
        <span>Excel</span>
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
      >
        <Printer size={13} />
        <span>Print</span>
      </button>
    </div>
  );
}
