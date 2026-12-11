import React, { useState, useRef, useEffect } from "react";
import { Columns3, Check } from "lucide-react";

export default function ColumnChooser({
  columns,
  visibleKeys,
  onToggleColumn,
  onResetColumns,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleableCols = columns.filter(
    (c) => !c.pinned && c.type !== "action"
  );

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
      >
        <Columns3 size={14} />
        <span>Columns</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl border border-slate-200 shadow-xl z-40 p-2">
          <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-100 mb-1">
            <span className="text-[11px] font-extrabold uppercase text-slate-500">
              Visible Columns
            </span>
            <button
              type="button"
              onClick={onResetColumns}
              className="text-[11px] font-bold text-[#5A0000] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-0.5">
            {toggleableCols.map((col) => {
              const checked = visibleKeys.includes(col.key);
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => onToggleColumn(col.key)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left text-xs text-slate-700 cursor-pointer"
                >
                  <span className="truncate font-medium">{col.label}</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      checked
                        ? "bg-[#5A0000] border-[#5A0000] text-white"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {checked && <Check size={11} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
