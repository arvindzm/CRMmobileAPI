import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Title,
} from "chart.js";
import { Bar, Line, Doughnut } from "react-chartjs-2";
import {
  Trophy,
  Award,
  TrendingUp,
  Users,
  Target,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  BellRing,
  X,
  Loader2,
  RefreshCw,
} from "lucide-react";
import api from "../../../../services/api";
import ReportShell from "./components/ReportShell";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Title
);

const formatRs = (v) =>
  `Rs. ${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function ClubIncomePerformance({ report, meta }) {
  const now = useMemo(() => new Date(), []);
  const [activeTab, setActiveTab] = useState("performance"); // "performance" | "club-tiers" | "promotions" | "awards"

  // Filters
  const [targetPeriod, setTargetPeriod] = useState("Monthly");
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [half, setHalf] = useState(now.getMonth() < 6 ? "H1" : "H2");
  const [designation, setDesignation] = useState("");
  const [associateType, setAssociateType] = useState("All");
  const [associateSearch, setAssociateSearch] = useState("");
  const [achievementStatus, setAchievementStatus] = useState("All");
  const [promotionStatus, setPromotionStatus] = useState("All");

  // Data
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [showPopup, setShowPopup] = useState(true);

  // Promotion Modal
  const [promoTarget, setPromoTarget] = useState(null);
  const [newDesignation, setNewDesignation] = useState("");
  const [promoNotes, setPromoNotes] = useState("");
  const [promoting, setPromoting] = useState(false);

  // Award Modal
  const [awardTarget, setAwardTarget] = useState(null);
  const [awardTitle, setAwardTitle] = useState("");
  const [awardCategory, setAwardCategory] = useState("Target Achievement");
  const [rewardValue, setRewardValue] = useState("");
  const [awardNotes, setAwardNotes] = useState("");
  const [awarding, setAwarding] = useState(false);
  const [desigTargets, setDesigTargets] = useState([]);
  const [promoRequests, setPromoRequests] = useState([]);
  const [desigForm, setDesigForm] = useState({
    designation: "",
    associateType: "Both",
    targetPeriod: "Monthly",
    targetAmount: "",
    status: "Active",
  });
  const [savingDesigTarget, setSavingDesigTarget] = useState(false);

  const periodKey = useMemo(() => {
    if (targetPeriod === "SixMonth") return `${year}-${half}`;
    return `${year}-${String(month).padStart(2, "0")}`;
  }, [targetPeriod, year, month, half]);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/club-performance/dashboard", {
        params: {
          targetPeriod,
          periodKey,
          designation,
          associateType,
          achievementStatus,
          promotionStatus,
        },
      });
      if (res.data?.success) {
        setData(res.data);
      }
      const [dtRes, prRes] = await Promise.all([
        api.get("/club-performance/designation-targets").catch(() => null),
        api.get("/club-performance/promotion-requests?status=Pending").catch(() => null),
      ]);
      if (dtRes?.data?.success) setDesigTargets(dtRes.data.configs || []);
      if (prRes?.data?.success) setPromoRequests(prRes.data.requests || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load performance dashboard.",
      });
    } finally {
      setLoading(false);
    }
  }, [targetPeriod, periodKey, designation, associateType, achievementStatus, promotionStatus]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const filterBySearch = (rows) => {
    const q = associateSearch.trim().toLowerCase();
    if (!q) return rows || [];
    return (rows || []).filter(
      (r) =>
        r.associateCode.toLowerCase().includes(q) ||
        r.associateName.toLowerCase().includes(q)
    );
  };

  const directRows = useMemo(
    () => filterBySearch(data?.directLeaderboard),
    [data?.directLeaderboard, associateSearch]
  );
  const levelRows = useMemo(
    () => filterBySearch(data?.levelLeaderboard),
    [data?.levelLeaderboard, associateSearch]
  );

  const handleApprovePromotion = async (e) => {
    e.preventDefault();
    if (!promoTarget || !newDesignation) return;
    try {
      setPromoting(true);
      const res = await api.post("/club-performance/promote", {
        achievementId: promoTarget.achievementId || promoTarget._id || null,
        associateCode: promoTarget.associateCode,
        newDesignation,
        notes: promoNotes,
      });
      if (res.data?.success) {
        setFeedback({ type: "success", text: res.data.message });
        setPromoTarget(null);
        setNewDesignation("");
        setPromoNotes("");
        await fetchDashboard();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to approve promotion.",
      });
    } finally {
      setPromoting(false);
    }
  };

  const handleAssignAward = async (e) => {
    e.preventDefault();
    if (!awardTarget || !awardTitle.trim()) return;
    try {
      setAwarding(true);
      const res = await api.post("/club-performance/awards", {
        associateCode: awardTarget.associateCode,
        achievementId: awardTarget.achievementId || null,
        periodKey: awardTarget.periodKey || periodKey,
        awardTitle: awardTitle.trim(),
        awardCategory,
        rewardValue,
        notes: awardNotes,
      });
      if (res.data?.success) {
        setFeedback({ type: "success", text: res.data.message });
        setAwardTarget(null);
        setAwardTitle("");
        setRewardValue("");
        setAwardNotes("");
        await fetchDashboard();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to grant award.",
      });
    } finally {
      setAwarding(false);
    }
  };

  const summary = data?.summary || {};
  const charts = data?.charts || {};
  const pendingAlerts = data?.pendingAchievements || [];
  const designations = data?.designations || [];

  const renderLeaderboardTable = (title, rows, isLevel) => (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Trophy size={16} />
          <span>{title}</span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
          {rows.length} Associate(s)
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-bold">
              <th className="px-3 py-2.5">Rank</th>
              <th className="px-3 py-2.5">Associate</th>
              <th className="px-3 py-2.5">Designation / IMR</th>
              <th className="px-3 py-2.5">Period</th>
              <th className="px-3 py-2.5 text-right">Target</th>
              {isLevel ? (
                <>
                  <th className="px-3 py-2.5 text-right">Self Biz</th>
                  <th className="px-3 py-2.5 text-right">Team Biz</th>
                </>
              ) : (
                <th className="px-3 py-2.5 text-right">Direct Biz</th>
              )}
              <th className="px-3 py-2.5 text-right">Achieved</th>
              <th className="px-3 py-2.5 text-right">Remaining</th>
              <th className="px-3 py-2.5 text-right">Ach %</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={isLevel ? 12 : 11} className="py-8 text-center text-slate-400">
                  No associates match the selected filters.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.associateCode} className="hover:bg-slate-50">
                  <td className="px-3 py-3 font-extrabold text-slate-900">
                    {r.rank != null ? `#${r.rank}` : <span className="text-slate-400 font-semibold">Unranked</span>}
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-bold text-slate-900">{r.associateName}</div>
                    <div className="text-[11px] text-slate-500">{r.associateCode}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-semibold text-slate-800">{r.designation}</span>
                    <span className="ml-1 text-[11px] text-slate-500">
                      ({r.commissionPercentage}%)
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{r.periodLabel}</td>
                  <td className="px-3 py-3 text-right whitespace-nowrap">
                    {formatRs(r.targetAmount)}
                  </td>
                  {isLevel ? (
                    <>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {formatRs(r.selfBusiness)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {formatRs(r.teamBusiness)}
                      </td>
                    </>
                  ) : (
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      {formatRs(r.directBusiness)}
                    </td>
                  )}
                  <td className="px-3 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                    {formatRs(r.achievedBusiness)}
                  </td>
                  <td className="px-3 py-3 text-right text-slate-600 whitespace-nowrap">
                    {formatRs(r.remainingBusiness)}
                  </td>
                  <td className="px-3 py-3 text-right font-extrabold">
                    <span
                      className={
                        r.achievementPercentage >= 100
                          ? "text-emerald-700"
                          : "text-slate-700"
                      }
                    >
                      {r.achievementPercentage}%
                    </span>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        r.achieved
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : r.targetAmount > 0
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {r.targetStatus}
                    </span>
                    {r.promotionStatus === "Promoted" && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                        Promoted
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-center whitespace-nowrap space-x-1.5">
                    {r.achieved && r.promotionStatus !== "Promoted" && (
                      <button
                        type="button"
                        onClick={() => {
                          setPromoTarget(r);
                          setNewDesignation("");
                        }}
                        className="px-2.5 py-1 rounded bg-[#5A0000] hover:bg-[#420000] text-white text-[11px] font-bold"
                      >
                        Promote
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAwardTarget(r);
                        setAwardTitle("");
                      }}
                      className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold"
                    >
                      Award
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Pending Promotion Requests Review Panel */}
      {promoRequests.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-xs p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-slate-900">
              Pending Promotion Requests ({promoRequests.length})
            </h2>
            <span className="text-[11px] font-semibold text-amber-700">
              Requires Admin Approval
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {promoRequests.map((pr) => (
              <div
                key={pr._id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-extrabold text-slate-900">
                    {pr.associateName} ({pr.associateCode})
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                    {pr.targetPeriod} • {pr.periodKey}
                  </span>
                </div>
                <div className="text-slate-700">
                  {pr.currentDesignation} ({pr.currentCommissionPercentage}%) →{" "}
                  <strong className="text-emerald-700">
                    {pr.proposedDesignation} ({pr.proposedCommissionPercentage}%)
                  </strong>
                </div>
                <div className="text-[11px] text-slate-500">{pr.eligibilityEvidence}</div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      const reason = window.prompt("Rejection reason (optional):", "Not eligible yet");
                      if (reason === null) return;
                      await api.post(`/club-performance/promotion-requests/${pr._id}/review`, {
                        decision: "Rejected",
                        notes: reason,
                      });
                      await fetchDashboard();
                    }}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.post(`/club-performance/promotion-requests/${pr._id}/review`, {
                        decision: "Approved",
                        proposedDesignation: pr.proposedDesignation,
                      });
                      await fetchDashboard();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Approve Promotion
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Designation-wise Target Configuration */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900">
              Designation-wise Target Configuration
            </h2>
            <p className="text-[11px] text-slate-500">
              Auto-assigned at registration; use Backfill to assign missing targets to existing Associates without overwriting.
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              const res = await api.post("/club-performance/targets/backfill", { targetPeriod });
              setFeedback({ type: "success", text: res.data?.message || "Backfill complete." });
              await fetchDashboard();
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Backfill Existing ({targetPeriod})
          </button>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!desigForm.designation || !desigForm.targetAmount) return;
            try {
              setSavingDesigTarget(true);
              const res = await api.post("/club-performance/designation-targets", {
                ...desigForm,
                targetAmount: Number(desigForm.targetAmount),
              });
              if (res.data?.success) {
                setFeedback({ type: "success", text: "Designation target saved." });
                setDesigForm({ ...desigForm, targetAmount: "" });
                await fetchDashboard();
              }
            } catch (err) {
              setFeedback({
                type: "error",
                text: err.response?.data?.message || "Failed to save designation target.",
              });
            } finally {
              setSavingDesigTarget(false);
            }
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs"
        >
          <select
            required
            value={desigForm.designation}
            onChange={(e) => setDesigForm({ ...desigForm, designation: e.target.value })}
            className="px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
          >
            <option value="">Select Designation</option>
            {(data?.designations || []).map((d) => (
              <option key={d._id || d.name} value={d.name}>
                {d.name} ({d.category})
              </option>
            ))}
          </select>
          <select
            value={desigForm.associateType}
            onChange={(e) => setDesigForm({ ...desigForm, associateType: e.target.value })}
            className="px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
          >
            <option value="Both">Direct &amp; Level</option>
            <option value="Direct">Direct Only</option>
            <option value="Level">Level Only</option>
          </select>
          <select
            value={desigForm.targetPeriod}
            onChange={(e) => setDesigForm({ ...desigForm, targetPeriod: e.target.value })}
            className="px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
          >
            <option value="Monthly">Monthly</option>
            <option value="SixMonth">Six-Month</option>
          </select>
          <input
            type="number"
            min="1"
            required
            placeholder="Target Amount (₹)"
            value={desigForm.targetAmount}
            onChange={(e) => setDesigForm({ ...desigForm, targetAmount: e.target.value })}
            className="px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
          />
          <select
            value={desigForm.status}
            onChange={(e) => setDesigForm({ ...desigForm, status: e.target.value })}
            className="px-2.5 py-2 rounded-lg border border-slate-300 font-semibold"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button
            type="submit"
            disabled={savingDesigTarget}
            className="px-3 py-2 rounded-lg bg-[#5A0000] text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {savingDesigTarget ? "Saving..." : "Save Config"}
          </button>
        </form>

        {desigTargets.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2 px-3">Designation</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Period</th>
                  <th className="py-2 px-3 text-right">Target Amount</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Toggle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {desigTargets.map((dt) => (
                  <tr key={dt._id}>
                    <td className="py-2 px-3 font-bold">{dt.designation}</td>
                    <td className="py-2 px-3">{dt.associateType}</td>
                    <td className="py-2 px-3">{dt.targetPeriod}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      {formatRs(dt.targetAmount)}
                    </td>
                    <td className="py-2 px-3">{dt.status}</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await api.patch(`/club-performance/designation-targets/${dt._id}`, {
                            status: dt.status === "Active" ? "Inactive" : "Active",
                          });
                          await fetchDashboard();
                        }}
                        className="px-2.5 py-1 rounded-md border border-slate-200 text-[11px] font-bold hover:bg-slate-50 cursor-pointer"
                      >
                        {dt.status === "Active" ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Header + Tabs */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Associate Performance
          </h1>
          <p className="text-xs text-slate-500">
            Track verified business collections, monthly & 6-month targets, leaderboards, promotions, awards, and Club Tiers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: "performance", label: "Performance Dashboard" },
            { id: "club-tiers", label: "Club Income Tiers (Legacy)" },
            { id: "promotions", label: `Promotions (${data?.promotions?.length || 0})` },
            { id: "awards", label: `Awards (${data?.awards?.length || 0})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                activeTab === t.id
                  ? "bg-[#5A0000] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between px-4 py-3 rounded-lg border text-xs font-semibold ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Blinking / Highlighted Target Achievement Popup */}
      {showPopup && pendingAlerts.length > 0 && activeTab === "performance" && (
        <div className="rounded-xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-yellow-50 to-emerald-50 p-4 shadow-md space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-amber-500 text-white animate-pulse">
                <BellRing size={16} />
              </span>
              <div>
                <div className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <span>Target Achievement Alert — Pending Promotion Review</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold animate-pulse">
                    {pendingAlerts.length} NEW
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Associates below achieved 100%+ of their configured target. Review and approve promotion manually.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPopup(false)}
              className="text-slate-500 hover:text-slate-800"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {pendingAlerts.map((a) => (
              <div
                key={a._id}
                className="flex items-center justify-between gap-3 bg-white rounded-lg border border-amber-200 p-3"
              >
                <div className="text-xs space-y-0.5">
                  <div className="font-extrabold text-slate-900">
                    {a.associateName} ({a.associateCode})
                  </div>
                  <div className="text-slate-600">
                    {a.designationAtAchievement} • {a.targetPeriod} ({a.periodKey})
                  </div>
                  <div className="text-emerald-700 font-bold">
                    Achieved: {formatRs(a.achievedBusiness)} / {formatRs(a.targetAmount)} (
                    {a.achievementPercentage}%)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPromoTarget({
                      ...a,
                      achievementId: a._id,
                      designation: a.designationAtAchievement,
                      commissionPercentage: a.commissionPercentageAtAchievement,
                    });
                    setNewDesignation("");
                  }}
                  className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5A0000] hover:bg-[#420000] text-white text-xs font-bold"
                >
                  <span>Promote</span>
                  <ArrowUpRight size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "club-tiers" && <ReportShell report={report} meta={meta} />}

      {activeTab === "promotions" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-[#5A0000] text-white px-5 py-3 font-bold text-sm">
            Associate Promotion History
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-bold">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Associate</th>
                  <th className="px-3 py-2.5">Previous</th>
                  <th className="px-3 py-2.5">Promoted To</th>
                  <th className="px-3 py-2.5">Period</th>
                  <th className="px-3 py-2.5 text-right">Achieved Biz</th>
                  <th className="px-3 py-2.5">Approved By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(data?.promotions || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      No promotions recorded yet.
                    </td>
                  </tr>
                ) : (
                  (data?.promotions || []).map((p) => (
                    <tr key={p._id}>
                      <td className="px-3 py-2.5">
                        {new Date(p.promotedAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 font-bold">
                        {p.associateName} ({p.associateCode})
                      </td>
                      <td className="px-3 py-2.5">
                        {p.previousDesignation} ({p.previousCommissionPercentage}%)
                      </td>
                      <td className="px-3 py-2.5 font-bold text-emerald-700">
                        {p.newDesignation} ({p.newCommissionPercentage}%)
                      </td>
                      <td className="px-3 py-2.5">{p.periodKey || "—"}</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatRs(p.achievedBusiness)}
                      </td>
                      <td className="px-3 py-2.5">{p.promotedByName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "awards" && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-[#5A0000] text-white px-5 py-3 font-bold text-sm">
            Associate Awards History
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] font-bold">
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Associate</th>
                  <th className="px-3 py-2.5">Award Title</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Period</th>
                  <th className="px-3 py-2.5">Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(data?.awards || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No awards granted yet.
                    </td>
                  </tr>
                ) : (
                  (data?.awards || []).map((aw) => (
                    <tr key={aw._id}>
                      <td className="px-3 py-2.5">
                        {new Date(aw.awardedAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="px-3 py-2.5 font-bold">
                        {aw.associateName} ({aw.associateCode})
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-amber-700">
                        {aw.awardTitle}
                      </td>
                      <td className="px-3 py-2.5">{aw.awardCategory}</td>
                      <td className="px-3 py-2.5">{aw.periodKey}</td>
                      <td className="px-3 py-2.5">{aw.rewardValue || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "performance" && (
        <>
          {/* Filters */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Target Period
              </label>
              <select
                value={targetPeriod}
                onChange={(e) => setTargetPeriod(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Monthly">Monthly Target</option>
                <option value="SixMonth">Six-Month Target</option>
              </select>
            </div>

            {targetPeriod === "Monthly" ? (
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Month
                </label>
                <select
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {[
                    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
                  ].map((m, i) => (
                    <option key={m} value={String(i + 1)}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Half-Year
                </label>
                <select
                  value={half}
                  onChange={(e) => setHalf(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="H1">Jan – Jun (H1)</option>
                  <option value="H2">Jul – Dec (H2)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Year
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(
                  (y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Designation
              </label>
              <select
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">All Designations</option>
                {designations.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Category
              </label>
              <select
                value={associateType}
                onChange={(e) => setAssociateType(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="All">Direct & Level</option>
                <option value="Direct">Direct Associate</option>
                <option value="Level">Level/Team Associate</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Target Status
              </label>
              <select
                value={achievementStatus}
                onChange={(e) => setAchievementStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="All">All</option>
                <option value="Achieved">Achieved (100%+)</option>
                <option value="InProgress">Not Achieved</option>
                <option value="NoTarget">No Target</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Promotion
              </label>
              <select
                value={promotionStatus}
                onChange={(e) => setPromotionStatus(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="All">All</option>
                <option value="Pending">Promotion Pending</option>
                <option value="Promoted">Promoted</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Associate
              </label>
              <input
                type="text"
                value={associateSearch}
                onChange={(e) => setAssociateSearch(e.target.value)}
                placeholder="Name / ID..."
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-36"
              />
            </div>

            <button
              type="button"
              onClick={fetchDashboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5A0000] text-white text-xs font-bold"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
              <Loader2 size={18} className="animate-spin" />
              <span>Loading real-time Associate Performance...</span>
            </div>
          ) : (
            <>
              {/* 8 Summary KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Associates", val: summary.totalAssociates ?? 0, icon: Users },
                  { label: "Total Eligible Business", val: formatRs(summary.totalBusiness), icon: TrendingUp },
                  { label: "Total Target", val: formatRs(summary.totalTarget), icon: Target },
                  { label: "Total Target Achieved", val: formatRs(summary.totalTargetAchieved), icon: CheckCircle2 },
                  { label: "Achievement Rate", val: `${summary.targetAchievementRate ?? 0}%`, icon: Sparkles },
                  { label: "Achieved Target Count", val: summary.associatesAchievedCount ?? 0, icon: Trophy },
                  { label: "Pending Promotions", val: summary.pendingPromotionsCount ?? 0, icon: BellRing },
                  { label: "Awards Earned", val: summary.awardsEarnedCount ?? 0, icon: Award },
                ].map((k) => {
                  const Icon = k.icon;
                  return (
                    <div
                      key={k.label}
                      className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="text-[11px] text-slate-500 font-semibold">{k.label}</div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">{k.val}</div>
                      </div>
                      <Icon size={20} className="text-[#5A0000]/80" />
                    </div>
                  );
                })}
              </div>

              {/* 7 Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    1. Associate-wise Business vs Target
                  </h3>
                  <Bar
                    data={{
                      labels: (charts.associateWise || []).map((x) => x.label),
                      datasets: [
                        {
                          label: "Achieved Business",
                          data: (charts.associateWise || []).map((x) => x.achievedBusiness),
                          backgroundColor: "#5A0000",
                        },
                        {
                          label: "Target",
                          data: (charts.associateWise || []).map((x) => x.targetAmount),
                          backgroundColor: "#cbd5e1",
                        },
                      ],
                    }}
                  />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    2. Target vs Achievement (Direct vs Level)
                  </h3>
                  <Bar
                    data={{
                      labels: (charts.targetVsAchievement || []).map((x) => x.label),
                      datasets: [
                        {
                          label: "Target",
                          data: (charts.targetVsAchievement || []).map((x) => x.target),
                          backgroundColor: "#94a3b8",
                        },
                        {
                          label: "Achieved",
                          data: (charts.targetVsAchievement || []).map((x) => x.achieved),
                          backgroundColor: "#059669",
                        },
                      ],
                    }}
                  />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    3. Monthly Performance Trend (Last 6 Months)
                  </h3>
                  <Line
                    data={{
                      labels: (charts.monthlyTrend || []).map((x) => x.label),
                      datasets: [
                        {
                          label: "Direct Business",
                          data: (charts.monthlyTrend || []).map((x) => x.directBusiness),
                          borderColor: "#0284c7",
                          backgroundColor: "#0284c7",
                        },
                        {
                          label: "Level/Team Business",
                          data: (charts.monthlyTrend || []).map((x) => x.levelBusiness),
                          borderColor: "#5A0000",
                          backgroundColor: "#5A0000",
                        },
                      ],
                    }}
                  />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    4. Six-Month Performance Comparison
                  </h3>
                  <Bar
                    data={{
                      labels: (charts.sixMonthTrend || []).map((x) => x.label),
                      datasets: [
                        {
                          label: "Direct Business",
                          data: (charts.sixMonthTrend || []).map((x) => x.directBusiness),
                          backgroundColor: "#0284c7",
                        },
                        {
                          label: "Level/Team Business",
                          data: (charts.sixMonthTrend || []).map((x) => x.levelBusiness),
                          backgroundColor: "#5A0000",
                        },
                      ],
                    }}
                  />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    5. Designation-wise Business Performance
                  </h3>
                  <Bar
                    data={{
                      labels: (charts.designationWise || []).map((x) => x.designation),
                      datasets: [
                        {
                          label: "Eligible Business",
                          data: (charts.designationWise || []).map((x) => x.business),
                          backgroundColor: "#7c3aed",
                        },
                      ],
                    }}
                  />
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    6. Direct vs Level (Self & Team) Breakdown
                  </h3>
                  <div className="max-w-xs mx-auto">
                    <Doughnut
                      data={{
                        labels: ["Direct Business", "Level Self Biz", "Level Team Biz"],
                        datasets: [
                          {
                            data: [
                              charts.directVsLevel?.directBusiness || 0,
                              charts.directVsLevel?.levelSelfBusiness || 0,
                              charts.directVsLevel?.levelTeamBusiness || 0,
                            ],
                            backgroundColor: ["#0284c7", "#059669", "#5A0000"],
                          },
                        ],
                      }}
                    />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs lg:col-span-2">
                  <h3 className="text-xs font-bold uppercase text-slate-600 mb-2">
                    7. Top Ranked Associates (Achievement % & Business)
                  </h3>
                  <Bar
                    options={{ indexAxis: "y" }}
                    data={{
                      labels: [
                        ...(charts.rankingChart?.directTop || []).map((x) => `[Direct] ${x.label}`),
                        ...(charts.rankingChart?.levelTop || []).map((x) => `[Level] ${x.label}`),
                      ],
                      datasets: [
                        {
                          label: "Achievement %",
                          data: [
                            ...(charts.rankingChart?.directTop || []).map((x) => x.achievementPercentage),
                            ...(charts.rankingChart?.levelTop || []).map((x) => x.achievementPercentage),
                          ],
                          backgroundColor: "#d97706",
                        },
                      ],
                    }}
                  />
                </div>
              </div>

              {/* Separate Leaderboards */}
              {associateType !== "Level" &&
                renderLeaderboardTable("Direct Associates Leaderboard", directRows, false)}
              {associateType !== "Direct" &&
                renderLeaderboardTable("Level / Team Associates Leaderboard", levelRows, true)}
            </>
          )}
        </>
      )}

      {/* Promotion Modal */}
      {promoTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleApprovePromotion}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Approve Associate Promotion
              </h3>
              <button type="button" onClick={() => setPromoTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="text-xs space-y-1 bg-slate-50 p-3 rounded-lg border">
              <div>
                <strong>Associate:</strong> {promoTarget.associateName} ({promoTarget.associateCode})
              </div>
              <div>
                <strong>Current Designation:</strong> {promoTarget.designation} (
                {promoTarget.commissionPercentage}%)
              </div>
              <div>
                <strong>Performance:</strong> {formatRs(promoTarget.achievedBusiness)} /{" "}
                {formatRs(promoTarget.targetAmount)} ({promoTarget.achievementPercentage}%)
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                New Designation / IMR
              </label>
              <select
                required
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              >
                <option value="">Select Next Designation</option>
                {designations.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name} ({d.commissionPercentage}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Promotion Notes (Optional)
              </label>
              <input
                type="text"
                value={promoNotes}
                onChange={(e) => setPromoNotes(e.target.value)}
                placeholder="Approved after monthly/6-month target achievement"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPromoTarget(null)}
                className="px-4 py-2 rounded-lg border text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={promoting}
                className="px-4 py-2 rounded-lg bg-[#5A0000] text-white text-xs font-bold disabled:opacity-50"
              >
                {promoting ? "Promoting..." : "Confirm Promotion"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Award Modal */}
      {awardTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleAssignAward}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-extrabold text-slate-900">
                Grant Associate Award
              </h3>
              <button type="button" onClick={() => setAwardTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="text-xs bg-amber-50 p-3 rounded-lg border border-amber-200">
              <strong>{awardTarget.associateName}</strong> ({awardTarget.associateCode}) — Period:{" "}
              <strong>{awardTarget.periodKey || periodKey}</strong>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Award Title
              </label>
              <input
                type="text"
                required
                value={awardTitle}
                onChange={(e) => setAwardTitle(e.target.value)}
                placeholder="e.g. Top Performer Gold Trophy"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={awardCategory}
                  onChange={(e) => setAwardCategory(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  <option value="Target Achievement">Target Achievement</option>
                  <option value="Top Ranker">Top Ranker</option>
                  <option value="Club Milestone">Club Milestone</option>
                  <option value="Special Recognition">Special Recognition</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Reward Value
                </label>
                <input
                  type="text"
                  value={rewardValue}
                  onChange={(e) => setRewardValue(e.target.value)}
                  placeholder="e.g. Trophy + Rs. 10,000"
                  className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAwardTarget(null)}
                className="px-4 py-2 rounded-lg border text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={awarding}
                className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold disabled:opacity-50"
              >
                {awarding ? "Saving..." : "Grant Award"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
