import React from "react";
import { Search } from "lucide-react";
import ColumnChooser from "./ColumnChooser";
import ExportMenu from "./ExportMenu";

export default function ReportToolbar({
  reportId,
  columns,
  visibleKeys,
  onToggleColumn,
  onResetColumns,
  searchTerm,
  onSearchChange,
  rows,
  formatCellValue,
  onCopySuccess,
}) {
  return (
    <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white">
      <ExportMenu
        reportId={reportId}
        columns={columns}
        rows={rows}
        formatCellValue={formatCellValue}
        onCopySuccess={onCopySuccess}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search in table..."
            className="w-48 sm:w-56 pl-8 pr-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#5A0000]"
          />
        </div>

        <ColumnChooser
          columns={columns}
          visibleKeys={visibleKeys}
          onToggleColumn={onToggleColumn}
          onResetColumns={onResetColumns}
        />
      </div>
    </div>
  );
}
