import React from "react";
import { Eye, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

const PAGE_SIZE = 10;

export const defaultFormatCell = (val, format) => {
  if (val === null || val === undefined || val === "") return "—";
  if (format === "currency") {
    return `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (format === "number") {
    return Number(val || 0).toLocaleString("en-IN");
  }
  if (format === "percent") {
    return `${Number(val || 0).toFixed(2)}%`;
  }
  if (format === "area") {
    return `${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} Sq/Ft`;
  }
  if (format === "date") {
    const dt = new Date(val);
    if (Number.isNaN(dt.getTime())) return String(val);
    return dt.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }
  return String(val);
};

export default function ReportTable({
  columns,
  groupedHeaders,
  rows,
  sortKey,
  sortDir,
  onSort,
  currentPage,
  onPageChange,
  onRowAction,
}) {
  const totalEntries = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalEntries / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = rows.slice(startIdx, startIdx + PAGE_SIZE);

  const hasTotals = columns.some((c) => c.sumTotal);
  const totalsMap = {};
  if (hasTotals) {
    for (const c of columns) {
      if (c.sumTotal) {
        totalsMap[c.key] = rows.reduce(
          (sum, r) => sum + (Number(r[c.key]) || 0),
          0
        );
      }
    }
  }

  const renderBadge = (val) => {
    const str = String(val || "—");
    const lower = str.toLowerCase();
    let cls = "bg-slate-100 text-slate-700 border-slate-200";
    if (
      ["paid", "verified", "success", "qualified", "self", "registered"].some(
        (k) => lower.includes(k)
      )
    ) {
      cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
    } else if (
      ["overdue", "cancelled", "bounced", "rejected"].some((k) =>
        lower.includes(k)
      )
    ) {
      cls = "bg-rose-50 text-rose-700 border-rose-200";
    } else if (
      ["approved", "due", "pending", "in progress", "team"].some((k) =>
        lower.includes(k)
      )
    ) {
      cls = "bg-amber-50 text-amber-700 border-amber-200";
    }
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cls}`}
      >
        {str}
      </span>
    );
  };

  return (
    <div>
      {/* Responsive table container with pinned left principal column */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm border-collapse">
          <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold border-b border-slate-200">
            {Array.isArray(groupedHeaders) && groupedHeaders.length > 0 && (
              <tr className="border-b border-slate-200 bg-slate-100/80">
                {groupedHeaders.map((gh, idx) => (
                  <th
                    key={idx}
                    colSpan={gh.colSpan}
                    className="py-2 px-3.5 text-center font-extrabold text-[#5A0000] border-x border-slate-200/70"
                  >
                    {gh.label}
                  </th>
                ))}
              </tr>
            )}
            <tr>
              {columns.map((col) => {
                const isPinned = Boolean(col.pinned);
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    onClick={() => col.sortable && onSort(col.key)}
                    className={`py-3 px-3.5 whitespace-nowrap select-none ${
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                        ? "text-center"
                        : "text-left"
                    } ${col.sortable ? "cursor-pointer hover:text-[#5A0000]" : ""} ${
                      isPinned
                        ? "sticky left-0 z-20 bg-slate-50 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]"
                        : ""
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>{col.label}</span>
                      {col.sortable &&
                        (isSorted ? (
                          sortDir === "asc" ? (
                            <ArrowUp size={12} />
                          ) : (
                            <ArrowDown size={12} />
                          )
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400" />
                        ))}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 bg-white">
            {paginatedRows.map((row, idx) => (
              <tr key={row.id || idx} className="hover:bg-slate-50/70 group">
                {columns.map((col) => {
                  const isPinned = Boolean(col.pinned);
                  const pinnedCls = isPinned
                    ? "sticky left-0 z-10 bg-white group-hover:bg-slate-50 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] font-bold text-slate-900"
                    : "";

                  if (col.type === "action") {
                    return (
                      <td
                        key={col.key}
                        className="py-3 px-3.5 text-center whitespace-nowrap"
                      >
                        <button
                          type="button"
                          onClick={() => onRowAction?.(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:text-[#5A0000] hover:border-[#5A0000] text-xs font-bold cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>View</span>
                        </button>
                      </td>
                    );
                  }

                  const raw = row[col.key];
                  return (
                    <td
                      key={col.key}
                      className={`py-3 px-3.5 whitespace-nowrap ${
                        col.align === "right"
                          ? "text-right tabular-nums"
                          : col.align === "center"
                          ? "text-center"
                          : "text-left"
                      } ${pinnedCls}`}
                    >
                      {col.format === "badge"
                        ? renderBadge(raw)
                        : defaultFormatCell(raw, col.format)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          {hasTotals && rows.length > 0 && (
            <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-extrabold text-slate-900">
              <tr>
                {columns.map((col, idx) => {
                  if (idx === 0) {
                    return (
                      <td key={col.key} className="py-3 px-3.5 whitespace-nowrap">
                        Grand Total
                      </td>
                    );
                  }
                  if (col.sumTotal) {
                    return (
                      <td
                        key={col.key}
                        className={`py-3 px-3.5 whitespace-nowrap tabular-nums text-[#5A0000] ${
                          col.align === "right" ? "text-right" : "text-left"
                        }`}
                      >
                        {defaultFormatCell(totalsMap[col.key], col.format)}
                      </td>
                    );
                  }
                  return <td key={col.key} />;
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pagination */}
      <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-500 bg-white">
        <div>
          Showing {totalEntries === 0 ? 0 : startIdx + 1} to{" "}
          {Math.min(startIdx + PAGE_SIZE, totalEntries)} of {totalEntries} entries
        </div>
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Previous
          </button>
          <span className="px-3 py-1.5 rounded-lg bg-[#5A0000] text-white font-bold">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages || totalEntries === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
