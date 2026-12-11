import React, { useState, useEffect } from "react";
import {
  Percent,
  Save,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
  ShieldCheck,
  Coins,
  History,
} from "lucide-react";
import api from "../../../../services/api";

export default function SetCharges() {
  const [tds, setTds] = useState("5");
  const [adminCharge, setAdminCharge] = useState("5");
  const [lastSaved, setLastSaved] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Fetch current saved charge settings & audit history from MongoDB
  const fetchCharges = async () => {
    try {
      setLoading(true);
      setFeedback(null);
      const [chargesRes, historyRes] = await Promise.all([
        api.get("/charges"),
        api.get("/charges/history").catch(() => ({ data: { history: [] } })),
      ]);

      if (chargesRes.data?.success && chargesRes.data.charges) {
        setTds(String(chargesRes.data.charges.tds ?? "5"));
        setAdminCharge(String(chargesRes.data.charges.adminCharge ?? "5"));
        setLastSaved(chargesRes.data.charges);
      }

      if (historyRes.data?.success && Array.isArray(historyRes.data.history)) {
        setHistory(historyRes.data.history);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Unable to load charge settings from server.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCharges();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const parsedTds = parseFloat(tds);
    const parsedAdmin = parseFloat(adminCharge);

    if (Number.isNaN(parsedTds) || parsedTds < 0 || parsedTds > 100) {
      setFeedback({
        type: "error",
        message: "TDS percentage must be a valid number between 0 and 100.",
      });
      return;
    }

    if (Number.isNaN(parsedAdmin) || parsedAdmin < 0 || parsedAdmin > 100) {
      setFeedback({
        type: "error",
        message: "Admin Charge percentage must be a valid number between 0 and 100.",
      });
      return;
    }

    try {
      setSaving(true);
      const res = await api.put("/charges", {
        tds: parsedTds,
        adminCharge: parsedAdmin,
      });

      if (res.data?.success) {
        setFeedback({
          type: "success",
          message:
            res.data.message ||
            "Charges successfully updated and saved in MongoDB.",
        });
        setLastSaved(res.data.charges);
        // Refresh audit trail
        api.get("/charges/history").then((histRes) => {
          if (histRes.data?.success && Array.isArray(histRes.data.history)) {
            setHistory(histRes.data.history);
          }
        }).catch(() => {});
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to save charge settings in database.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (lastSaved) {
      setTds(String(lastSaved.tds ?? "5"));
      setAdminCharge(String(lastSaved.adminCharge ?? "5"));
    } else {
      setTds("5");
      setAdminCharge("5");
    }
    setFeedback(null);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Page Title & Breadcrumb Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Coins className="w-7 h-7 text-[#5A0000]" />
            Set Charges
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Configure default TDS (%) and Admin Charge (%) applied to new eligible plot sale commissions
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-500">
          <span>Master</span>
          <span>/</span>
          <span>Add Bank</span>
          <span>/</span>
          <span className="text-[#5A0000] font-bold">Set Charges</span>
        </div>
      </div>

      {/* Main Setting Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Maroon Header Banner */}
        <div className="bg-[#5A0000] px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <Percent className="w-5 h-5 text-amber-300" />
            <h2 className="text-lg font-bold tracking-tight">
              Commission Deduction Settings
            </h2>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-white/15 text-amber-200 border border-white/20">
            Database Configuration
          </span>
        </div>

        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`m-6 mb-0 p-4 rounded-xl border flex items-center justify-between gap-3 text-sm font-semibold ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          </div>
        )}

        {/* Currently Saved Values Summary Strip */}
        {lastSaved && (
          <div className="m-6 mb-0 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Currently Active TDS
              </p>
              <p className="text-xl font-black text-[#5A0000] mt-0.5">
                {Number(lastSaved.tds).toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Currently Active Admin Charge
              </p>
              <p className="text-xl font-black text-amber-700 mt-0.5">
                {Number(lastSaved.adminCharge).toFixed(2)}%
              </p>
            </div>
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Last Updated By
              </p>
              <p className="text-sm font-bold text-slate-800 mt-1 flex items-center gap-1.5">
                <History className="w-4 h-4 text-slate-400" />
                {lastSaved.updatedByName || "Admin"}
              </p>
              {lastSaved.updatedAt && (
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  {new Date(lastSaved.updatedAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#5A0000]" />
              <p className="text-sm font-semibold">Loading charge settings from database...</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Field 1: TDS (%) */}
                <div>
                  <label
                    htmlFor="field-tds"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    TDS (%) <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="field-tds"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={tds}
                      onChange={(e) => setTds(e.target.value)}
                      placeholder="e.g. 5.00"
                      required
                      className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                    />
                    <span className="absolute right-3.5 top-3.5 text-slate-400 font-bold text-sm pointer-events-none">
                      %
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">
                    Tax Deducted at Source percentage applied to Gross Commission (0% – 100%).
                  </p>
                </div>

                {/* Field 2: Admin Charge (%) */}
                <div>
                  <label
                    htmlFor="field-admin-charge"
                    className="block text-sm font-bold text-slate-700 mb-1.5"
                  >
                    Admin Charge (%) <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="field-admin-charge"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={adminCharge}
                      onChange={(e) => setAdminCharge(e.target.value)}
                      placeholder="e.g. 5.00"
                      required
                      className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-300 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                    />
                    <span className="absolute right-3.5 top-3.5 text-slate-400 font-bold text-sm pointer-events-none">
                      %
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">
                    Administrative processing deduction applied to Gross Commission (0% – 100%).
                  </p>
                </div>
              </div>

              {/* Note / Policy Box */}
              <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm text-amber-900 space-y-1">
                <div className="flex items-center gap-2 font-bold text-amber-950">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                  Important Business Rule:
                </div>
                <p>
                  • TDS and Admin Charge are calculated strictly on <strong>Gross Designation Commission</strong>, NOT on the entire Plot Sale Price.
                </p>
                <p>
                  • Updating these percentages applies <strong>only to new eligible commission transactions</strong>. Past transactions and existing monthly payout records remain permanently preserved and unchanged in MongoDB.
                </p>
              </div>

              {/* Actions Footer */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#430000] text-white text-sm font-bold transition-all shadow-sm hover:shadow flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving Settings...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Save &amp; Update Charges
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </form>
      </div>

      {/* Audit Trail: Charge Update History from MongoDB */}
      {history && history.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5 text-slate-600" />
              <h3 className="text-sm font-bold text-slate-800 tracking-tight">
                Settings Update History (MongoDB Audit Trail)
              </h3>
            </div>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700">
              {history.length} Record(s) Preserved
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                  <th className="px-4 py-3">Version / Date</th>
                  <th className="px-4 py-3">Updated By</th>
                  <th className="px-4 py-3 text-right">TDS (%)</th>
                  <th className="px-4 py-3 text-right">Admin Charge (%)</th>
                  <th className="px-4 py-3 text-right">Total Deductions</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                {history.map((item, idx) => {
                  const isActive = idx === 0;
                  const totalPct = Number(item.tds || 0) + Number(item.adminCharge || 0);
                  const dateStr = item.createdAt
                    ? new Date(item.createdAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })
                    : "—";

                  return (
                    <tr
                      key={item.id || idx}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isActive ? "bg-amber-50/30" : ""
                      }`}
                    >
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-900">
                        {dateStr}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-semibold text-slate-800">
                          {item.updatedByName || "Admin"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#5A0000]">
                        {Number(item.tds).toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-amber-700">
                        {Number(item.adminCharge).toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-right font-black text-slate-900">
                        {totalPct.toFixed(2)}%
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            Currently Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Preserved Archive
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
