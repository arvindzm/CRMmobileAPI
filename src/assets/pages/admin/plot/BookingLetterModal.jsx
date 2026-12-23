import React, { useState, useEffect, useCallback } from "react";
import {
  X,
  Printer,
  Edit3,
  Save,
  RotateCcw,
  Eye,
  History,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import adiShaktiLogo from "../../../adi-shakti-logo.png";
import api from "../../../../services/api";

const LETTER_TITLES = {
  welcome: "Welcome Letter",
  allotment: "Allotment Letter",
  agreement: "Agreement Letter",
};

function fmtMoney(val) {
  const n = Number(val || 0);
  return "₹ " + n.toLocaleString("en-IN");
}

function getIsAdminUser() {
  try {
    const raw =
      localStorage.getItem("user") ||
      localStorage.getItem("userInfo") ||
      localStorage.getItem("authUser");
    if (!raw) return true; // PlotListPage is inside admin/authorized routes; backend enforces admin on PUT
    const parsed = JSON.parse(raw);
    const role = String(parsed?.role || "").trim().toLowerCase();
    return !role || role === "admin";
  } catch {
    return true;
  }
}

export default function BookingLetterModal({ booking, letterType, onClose }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveMsg, setSaveMsg] = useState("");

  const [eligible, setEligible] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [bookingSummary, setBookingSummary] = useState(null);
  const [letterMeta, setLetterMeta] = useState(null);
  const [draft, setDraft] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const isAdmin = getIsAdminUser();
  const bookingId = booking?.id || booking?._id || booking?.bookingNo;

  const fetchLetter = useCallback(async () => {
    if (!bookingId || !letterType) return;
    setLoading(true);
    setError("");
    setSaveMsg("");
    try {
      const res = await api.get(
        `/bookings/${encodeURIComponent(bookingId)}/letters/${encodeURIComponent(letterType)}`
      );
      const data = res.data || {};
      setEligible(Boolean(data.eligible));
      setEligibility(data.eligibility || null);
      setBookingSummary(data.bookingSummary || null);
      if (data.eligible && data.letter) {
        setLetterMeta(data.letter);
        setDraft(structuredClone(data.letter.content || data.defaultContent));
      } else {
        setLetterMeta(null);
        setDraft(null);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load customer letter.");
    } finally {
      setLoading(false);
    }
  }, [bookingId, letterType]);

  useEffect(() => {
    fetchLetter();
  }, [fetchLetter]);

  const handleFieldChange = (field, value) => {
    setDraft((prev) => ({ ...(prev || {}), [field]: value }));
  };

  const handleParagraphChange = (idx, value) => {
    setDraft((prev) => {
      const next = [...(prev?.paragraphs || [])];
      next[idx] = value;
      return { ...(prev || {}), paragraphs: next };
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    setError("");
    setSaveMsg("");
    try {
      const res = await api.put(
        `/bookings/${encodeURIComponent(bookingId)}/letters/${encodeURIComponent(letterType)}`,
        { action: "edit", content: draft }
      );
      if (res.data?.success) {
        setLetterMeta(res.data.letter);
        setDraft(structuredClone(res.data.letter.content));
        setIsEditing(false);
        setSaveMsg("Letter changes saved.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save letter changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetToTemplate = async () => {
    const confirmed = window.confirm(
      "Reset this letter back to the official template? Your previous edits will remain saved in Edit History."
    );
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSaveMsg("");
    try {
      const res = await api.put(
        `/bookings/${encodeURIComponent(bookingId)}/letters/${encodeURIComponent(letterType)}`,
        { action: "reset" }
      );
      if (res.data?.success) {
        setLetterMeta(res.data.letter);
        setDraft(structuredClone(res.data.letter.content));
        setIsEditing(false);
        setSaveMsg("Letter reset to official template.");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to reset letter.");
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    if (isEditing) setIsEditing(false);
    setTimeout(() => window.print(), 60);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      {/* Print-only CSS: isolate #printable-customer-letter and preserve watermark */}
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body * { visibility: hidden !important; }
          #printable-customer-letter, #printable-customer-letter * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #printable-customer-letter {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
          }
          .letter-watermark-print {
            position: fixed !important;
            inset: 0 !important;
          }
          .agreement-page-break {
            page-break-before: always;
            break-before: page;
          }
          .avoid-break {
            page-break-inside: avoid;
            break-inside: avoid;
          }
        }
      `}</style>

      <div
        className="bg-slate-100 rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div
          className="px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-white shrink-0"
          style={{ backgroundColor: "#5A0000" }}
        >
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold">
                {LETTER_TITLES[letterType] || "Customer Letter"} —{" "}
                {booking?.bookingNo || bookingSummary?.bookingNo || ""}
              </h2>
              {letterMeta?.isCustomized && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-300 text-slate-900">
                  Edited
                </span>
              )}
            </div>
            <p className="text-[11px] text-white/80">
              {booking?.customerName || bookingSummary?.customerName || "Customer"} • Plot{" "}
              {booking?.plotNumber || bookingSummary?.plotNumber || "—"}
              {letterMeta?.lastEditedAt && (
                <>
                  {" "}
                  • Last edited by {letterMeta.lastEditedByName || "Admin"} on{" "}
                  {new Date(letterMeta.lastEditedAt).toLocaleString("en-IN")}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {eligible && draft && (
              <>
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditing((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
                    >
                      {isEditing ? <Eye size={14} /> : <Edit3 size={14} />}
                      <span>{isEditing ? "Preview" : "Edit Letter"}</span>
                    </button>

                    {isEditing && (
                      <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                        <span>Save Changes</span>
                      </button>
                    )}

                    {letterMeta?.isCustomized && (
                      <button
                        type="button"
                        onClick={handleResetToTemplate}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw size={13} />
                        <span>Reset Template</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
                >
                  <History size={14} />
                  <span>History ({letterMeta?.editHistory?.length || 0})</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Print Letter</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Feedback Banners */}
        {(error || saveMsg) && (
          <div className="px-4 pt-3 shrink-0">
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{error}</span>
              </div>
            )}
            {saveMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 size={14} />
                <span>{saveMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm font-semibold text-slate-500 flex items-center justify-center gap-2">
              <Loader2 size={18} className="animate-spin" />
              <span>Verifying payment eligibility &amp; loading letter...</span>
            </div>
          ) : !eligible ? (
            <div className="bg-white rounded-xl border border-red-200 p-6 sm:p-8 max-w-xl mx-auto text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-700 flex items-center justify-center mx-auto">
                <Lock size={22} />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {LETTER_TITLES[letterType]} Not Eligible Yet
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                {eligibility?.reason ||
                  "Required payment threshold has not been met for this booking."}
              </p>
              {eligibility && !eligibility.isCancelled && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-2">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-slate-400">Net Amount</div>
                    <div className="font-bold text-slate-900">{fmtMoney(eligibility.netAmount)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                    <div className="text-amber-700">Required</div>
                    <div className="font-bold text-amber-900">{fmtMoney(eligibility.requiredAmount)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-700">Received ({eligibility.paidPercentage}%)</div>
                    <div className="font-bold text-emerald-900">{fmtMoney(eligibility.receivedAmount)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                    <div className="text-red-700">Shortfall</div>
                    <div className="font-bold text-red-900">{fmtMoney(eligibility.shortfallAmount)}</div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Edit History Drawer */}
              {showHistory && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs max-w-[794px] mx-auto">
                  <div className="font-bold text-slate-800 flex items-center justify-between">
                    <span>Edit History</span>
                    <button
                      type="button"
                      onClick={() => setShowHistory(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {(!letterMeta?.editHistory || letterMeta.editHistory.length === 0) ? (
                    <p className="text-slate-500">No edits recorded yet. Showing official template.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {letterMeta.editHistory.map((h) => (
                        <div
                          key={`${h.version}-${h.editedAt}`}
                          className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <div>
                            <span className="font-bold text-slate-800">v{h.version}</span>{" "}
                            <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                              {h.action}
                            </span>{" "}
                            <span className="text-slate-600">{h.changeNote}</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-500">
                            <span>
                              {h.editedByName || "Admin"} •{" "}
                              {new Date(h.editedAt).toLocaleString("en-IN")}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDraft(structuredClone(h.content));
                                  setIsEditing(true);
                                }}
                                className="px-2 py-0.5 rounded bg-slate-800 text-white text-[10px] font-semibold cursor-pointer"
                              >
                                Load v{h.version}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* A4 Letter Sheet (Screen + Print) */}
              {draft && (
                <div
                  id="printable-customer-letter"
                  className="relative bg-white mx-auto w-full max-w-[794px] min-h-[1040px] shadow-md border border-slate-300 overflow-hidden text-slate-900"
                >
                  {/* Centered Light Transparent Company Watermark */}
                  <div
                    aria-hidden="true"
                    className="letter-watermark-print pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
                  >
                    <img
                      src={adiShaktiLogo}
                      alt="Adi Shakti Watermark"
                      className="w-[360px] max-w-[68%] h-auto object-contain opacity-[0.09]"
                    />
                  </div>

                  {/* Letter Foreground Content */}
                  <div className="relative z-10">
                    {/* 1. WELCOME LETTER (Matches uploaded Welcome Letter layout) */}
                    {letterType === "welcome" && (
                      <div>
                        {/* Dark Top Banner */}
                        <div className="bg-[#232b34] text-white px-8 py-6 border-b-4 border-[#c9a15a] text-center space-y-2">
                          <img
                            src={adiShaktiLogo}
                            alt="Adi Shakti"
                            className="h-16 w-auto mx-auto object-contain bg-white/95 rounded-md px-2 py-1"
                          />
                          <div className="text-xs tracking-[0.2em] font-bold uppercase text-amber-200">
                            {draft.companyName || "ADI SHAKTI"}
                          </div>
                          <div className="text-[11px] text-slate-300">
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.headerContact || ""}
                                onChange={(e) => handleFieldChange("headerContact", e.target.value)}
                                className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-center text-white text-xs w-72"
                              />
                            ) : (
                              draft.headerContact
                            )}
                          </div>
                        </div>

                        <div className="px-10 py-10 space-y-5 text-[14px] leading-relaxed">
                          <h1 className="text-2xl font-bold text-center text-slate-900 pb-2">
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.title || ""}
                                onChange={(e) => handleFieldChange("title", e.target.value)}
                                className="w-full text-center border border-slate-300 rounded px-2 py-1 text-xl font-bold"
                              />
                            ) : (
                              draft.title
                            )}
                          </h1>

                          <div className="space-y-1">
                            <div>
                              <span className="font-bold">Date: </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.letterDate || ""}
                                  onChange={(e) => handleFieldChange("letterDate", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm"
                                />
                              ) : (
                                draft.letterDate
                              )}
                            </div>
                            <div className="font-bold pt-2">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.recipientName || ""}
                                  onChange={(e) => handleFieldChange("recipientName", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-72"
                                />
                              ) : (
                                draft.recipientName
                              )}
                            </div>
                            <div className="text-slate-700">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.recipientAddress || ""}
                                  onChange={(e) => handleFieldChange("recipientAddress", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-full"
                                />
                              ) : (
                                draft.recipientAddress
                              )}
                            </div>
                          </div>

                          <div className="pt-2">
                            <span className="font-bold">Subject: </span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.subject || ""}
                                onChange={(e) => handleFieldChange("subject", e.target.value)}
                                className="border border-slate-300 rounded px-2 py-0.5 text-sm w-full mt-1"
                              />
                            ) : (
                              <span>{draft.subject}</span>
                            )}
                          </div>

                          <div>
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.salutation || ""}
                                onChange={(e) => handleFieldChange("salutation", e.target.value)}
                                className="border border-slate-300 rounded px-2 py-0.5 text-sm w-72"
                              />
                            ) : (
                              draft.salutation
                            )}
                          </div>

                          <div className="space-y-4 text-justify">
                            {(draft.paragraphs || []).map((para, idx) =>
                              isEditing ? (
                                <textarea
                                  key={idx}
                                  rows={3}
                                  value={para}
                                  onChange={(e) => handleParagraphChange(idx, e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-sm"
                                />
                              ) : (
                                <p key={idx}>{para}</p>
                              )
                            )}
                          </div>

                          <div className="pt-6 space-y-2">
                            <div>{draft.closingLine || "With appreciation,"}</div>
                            <div className="font-bold pt-4">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.signatoryName || ""}
                                  onChange={(e) => handleFieldChange("signatoryName", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-72"
                                />
                              ) : (
                                draft.signatoryName
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 2. ALLOTMENT LETTER (Matches uploaded Allotment Letter layout) */}
                    {letterType === "allotment" && (
                      <div className="px-10 py-10 space-y-5 text-[13.5px] leading-relaxed font-serif">
                        <div className="flex items-center justify-between border-b border-slate-300 pb-3">
                          <img
                            src={adiShaktiLogo}
                            alt="Adi Shakti"
                            className="h-14 w-auto object-contain"
                          />
                          <div className="text-right">
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                              {draft.companyName || "ADI SHAKTI"}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Booking Ref: {bookingSummary?.bookingNo || booking?.bookingNo}
                            </div>
                          </div>
                        </div>

                        <div className="text-center space-y-0.5 pt-1">
                          <div className="text-xs font-bold">{draft.headerSubtitle || "Format"}</div>
                          <h1 className="text-xl font-bold tracking-wide uppercase">
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.title || ""}
                                onChange={(e) => handleFieldChange("title", e.target.value)}
                                className="border border-slate-300 rounded px-2 py-0.5 text-center font-bold"
                              />
                            ) : (
                              draft.title
                            )}
                          </h1>
                        </div>

                        <div className="flex flex-wrap justify-between gap-2 text-sm">
                          <div>
                            Allotment Letter Number:{" "}
                            <span className="font-bold">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.allotmentNumber || ""}
                                  onChange={(e) => handleFieldChange("allotmentNumber", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm"
                                />
                              ) : (
                                draft.allotmentNumber
                              )}
                            </span>
                          </div>
                          <div>
                            Dated:{" "}
                            <span className="font-bold">
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.letterDate || ""}
                                  onChange={(e) => handleFieldChange("letterDate", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm"
                                />
                              ) : (
                                draft.letterDate
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="font-semibold">To,</div>
                          <div className="pl-8 space-y-1">
                            <div>
                              Mr/Mrs./Ms.{" "}
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.allotteeName || ""}
                                  onChange={(e) => handleFieldChange("allotteeName", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-64"
                                />
                              ) : (
                                <span className="font-bold">{draft.allotteeName}</span>
                              )}
                            </div>
                            <div>
                              S/o, W/o, D/o{" "}
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.relationLine || ""}
                                  onChange={(e) => handleFieldChange("relationLine", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-64"
                                />
                              ) : (
                                <span>{draft.relationLine || "—"}</span>
                              )}
                            </div>
                            <div>
                              R/o (Address){" "}
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.residenceLine || ""}
                                  onChange={(e) => handleFieldChange("residenceLine", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-full"
                                />
                              ) : (
                                <span>{draft.residenceLine}</span>
                              )}
                            </div>
                            <div>
                              Telephone/mobile number:{" "}
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.phoneLine || ""}
                                  onChange={(e) => handleFieldChange("phoneLine", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-48"
                                />
                              ) : (
                                <span>{draft.phoneLine}</span>
                              )}
                            </div>
                            <div>
                              Email ID:{" "}
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.emailLine || ""}
                                  onChange={(e) => handleFieldChange("emailLine", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-sm w-64"
                                />
                              ) : (
                                <span>{draft.emailLine}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div>{draft.salutation || "Dear Sir/Madam,"}</div>

                        {["paragraph1", "paragraph2", "paragraph3", "termsNote"].map((key) =>
                          isEditing ? (
                            <textarea
                              key={key}
                              rows={3}
                              value={draft[key] || ""}
                              onChange={(e) => handleFieldChange(key, e.target.value)}
                              className="w-full border border-slate-300 rounded p-2 text-sm font-sans"
                            />
                          ) : (
                            <p key={key} className="indent-8 text-justify">
                              {draft[key]}
                            </p>
                          )
                        )}

                        <div className="pt-12 flex justify-end">
                          <div className="text-center w-60 space-y-1">
                            <div className="border-t border-slate-800 pt-1.5 font-bold">
                              {draft.signatoryLabel || "Authorized Signatory"}
                            </div>
                            <div className="text-xs text-slate-600">
                              {draft.signatoryCompany || "For Adi Shakti"}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 3. AGREEMENT LETTER (Matches uploaded Purchase Agreement layout) */}
                    {letterType === "agreement" && (
                      <div className="px-10 py-10 space-y-5 text-[13.5px] leading-relaxed">
                        <div className="flex items-center justify-between">
                          <div className="text-xs">
                            State of{" "}
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.stateLine || ""}
                                onChange={(e) => handleFieldChange("stateLine", e.target.value)}
                                className="border border-slate-300 rounded px-2 py-0.5 text-xs w-40"
                              />
                            ) : (
                              <span className="font-semibold border-b border-slate-500 px-2">
                                {draft.stateLine || "India"}
                              </span>
                            )}
                          </div>
                          <img
                            src={adiShaktiLogo}
                            alt="Adi Shakti"
                            className="h-14 w-auto object-contain"
                          />
                        </div>

                        <div className="text-center border-b-4 border-double border-slate-900 pb-2">
                          <h1 className="text-2xl font-extrabold tracking-wide uppercase">
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.title || ""}
                                onChange={(e) => handleFieldChange("title", e.target.value)}
                                className="border border-slate-300 rounded px-2 py-0.5 text-center font-bold"
                              />
                            ) : (
                              draft.title
                            )}
                          </h1>
                        </div>

                        <div>
                          {isEditing ? (
                            <textarea
                              rows={2}
                              value={draft.effectiveDateLine || ""}
                              onChange={(e) => handleFieldChange("effectiveDateLine", e.target.value)}
                              className="w-full border border-slate-300 rounded p-2 text-sm"
                            />
                          ) : (
                            <p>{draft.effectiveDateLine}</p>
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="font-bold">Seller(s)</div>
                          <div className="pl-2">
                            {isEditing ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={draft.sellerName || ""}
                                  onChange={(e) => handleFieldChange("sellerName", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-1 text-sm"
                                />
                                <input
                                  type="text"
                                  value={draft.sellerAddress || ""}
                                  onChange={(e) => handleFieldChange("sellerAddress", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                            ) : (
                              <p>
                                <span className="font-semibold underline">{draft.sellerName}</span>,
                                located at{" "}
                                <span className="underline">{draft.sellerAddress}</span>{" "}
                                (collectively &ldquo;Seller&rdquo;) and
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="font-bold">Buyer(s)</div>
                          <div className="pl-2">
                            {isEditing ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={draft.buyerName || ""}
                                  onChange={(e) => handleFieldChange("buyerName", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-1 text-sm"
                                />
                                <input
                                  type="text"
                                  value={draft.buyerAddress || ""}
                                  onChange={(e) => handleFieldChange("buyerAddress", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-1 text-sm"
                                />
                              </div>
                            ) : (
                              <p>
                                <span className="font-semibold underline">
                                  {draft.buyerName}
                                  {draft.buyerCode ? ` (${draft.buyerCode})` : ""}
                                </span>
                                , located at{" "}
                                <span className="underline">{draft.buyerAddress}</span>{" "}
                                (collectively &ldquo;Buyer&rdquo;).
                              </p>
                            )}
                          </div>
                        </div>

                        <p>{draft.partiesNote}</p>
                        <p className="font-semibold">The Parties agree as follows:</p>

                        <div className="space-y-3">
                          <div>
                            <span className="font-bold">{draft.clause1Heading} </span>
                            {isEditing ? (
                              <textarea
                                rows={2}
                                value={draft.clause1Body || ""}
                                onChange={(e) => handleFieldChange("clause1Body", e.target.value)}
                                className="w-full border border-slate-300 rounded p-2 text-sm mt-1"
                              />
                            ) : (
                              <span>{draft.clause1Body}</span>
                            )}
                          </div>

                          <div>
                            <span className="font-bold">{draft.clause2Heading} </span>
                            {isEditing ? (
                              <textarea
                                rows={2}
                                value={draft.clause2Body || ""}
                                onChange={(e) => handleFieldChange("clause2Body", e.target.value)}
                                className="w-full border border-slate-300 rounded p-2 text-sm mt-1"
                              />
                            ) : (
                              <span>{draft.clause2Body}</span>
                            )}
                          </div>

                          <div className="space-y-2">
                            <div>
                              <span className="font-bold">{draft.clause3Heading} </span>
                              {isEditing ? (
                                <textarea
                                  rows={2}
                                  value={draft.paymentClauseIntro || ""}
                                  onChange={(e) => handleFieldChange("paymentClauseIntro", e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-sm mt-1"
                                />
                              ) : (
                                <span>{draft.paymentClauseIntro}</span>
                              )}
                            </div>

                            <div className="pl-6 space-y-1.5">
                              {[
                                ["A.", "scheduleItemA"],
                                ["B.", "scheduleItemB"],
                                ["C.", "scheduleItemC"],
                                ["D.", "scheduleItemD"],
                              ].map(([prefix, field]) => (
                                <div key={field} className="flex items-start gap-2">
                                  <span className="font-bold shrink-0">{prefix}</span>
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={draft[field] || ""}
                                      onChange={(e) => handleFieldChange(field, e.target.value)}
                                      className="flex-1 border border-slate-300 rounded px-2 py-0.5 text-sm"
                                    />
                                  ) : (
                                    <span>{draft[field]}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* PAGE 2 — TERMS AND CONDITIONS */}
                        <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                          <div className="text-center border-b border-slate-300 pb-2">
                            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                              Purchase Agreement — Page 2
                            </div>
                            <h2 className="text-base font-extrabold uppercase tracking-wide">
                              Terms and Conditions
                            </h2>
                          </div>

                          <div className="space-y-2">
                            <p>
                              <span className="font-bold">4. Property Details. </span>
                              The Property agreed to be purchased under this Agreement shall be identified by the following details:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 pl-4 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-200">
                              {[
                                ["Project / Site Name", "propertyProjectName"],
                                ["Project Address", "propertyProjectAddress"],
                                ["Sector", "propertySector"],
                                ["Block", "propertyBlock"],
                                ["Plot Number", "propertyPlotNumber"],
                                ["Plot Area", "propertyPlotArea"],
                                ["Measurement Unit", "propertyMeasurementUnit"],
                                ["Booking Number", "propertyBookingNumber"],
                              ].map(([label, field]) => (
                                <div key={field} className="flex items-center justify-between gap-2 border-b border-slate-200/70 py-1">
                                  <span className="font-semibold text-slate-600">{label}:</span>
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={draft[field] || ""}
                                      onChange={(e) => handleFieldChange(field, e.target.value)}
                                      className="border border-slate-300 rounded px-2 py-0.5 text-xs w-40 bg-white"
                                    />
                                  ) : (
                                    <span className="font-bold text-slate-900 text-right">{draft[field] || "—"}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                            <p className="text-xs text-slate-600">
                              The above details shall be read together with the approved project layout and the relevant property documents.
                            </p>
                          </div>

                          {[
                            ["5. Seller's Representations.", "clause5Text"],
                            ["6. Buyer's Acknowledgement and Inspection.", "clause6Text"],
                            ["7. Documents and Approvals.", "clause7Text"],
                            ["8. Additional Charges and Taxes.", "clause8Text"],
                          ].map(([heading, field]) => (
                            <div key={field} className="text-justify">
                              <span className="font-bold">{heading} </span>
                              {isEditing ? (
                                <textarea
                                  rows={3}
                                  value={draft[field] || ""}
                                  onChange={(e) => handleFieldChange(field, e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-xs mt-1"
                                />
                              ) : (
                                <span>{draft[field]}</span>
                              )}
                            </div>
                          ))}

                          <div className="text-xs">
                            <span className="font-semibold">Details of additional charges, if any: </span>
                            {isEditing ? (
                              <input
                                type="text"
                                value={draft.additionalChargesDetails || ""}
                                onChange={(e) => handleFieldChange("additionalChargesDetails", e.target.value)}
                                className="w-full border border-slate-300 rounded px-2 py-1 text-xs mt-1"
                              />
                            ) : (
                              <span className="underline">{draft.additionalChargesDetails || "—"}</span>
                            )}
                          </div>
                        </div>

                        {/* PAGE 3 — PAYMENT, POSSESSION AND DEFAULT */}
                        <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                          <div className="text-center border-b border-slate-300 pb-2">
                            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                              Purchase Agreement — Page 3
                            </div>
                            <h2 className="text-base font-extrabold uppercase tracking-wide">
                              Payment, Possession and Default
                            </h2>
                          </div>

                          {[
                            ["9. Payment Records and Receipts.", "clause9Text"],
                            ["10. Payment Default.", "clause10Text"],
                            ["11. Possession of Property.", "clause11Text"],
                          ].map(([heading, field]) => (
                            <div key={field} className="text-justify">
                              <span className="font-bold">{heading} </span>
                              {isEditing ? (
                                <textarea
                                  rows={3}
                                  value={draft[field] || ""}
                                  onChange={(e) => handleFieldChange(field, e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-xs mt-1"
                                />
                              ) : (
                                <span>{draft[field]}</span>
                              )}
                            </div>
                          ))}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-4 text-xs">
                            <div>
                              <span className="font-semibold">Proposed Possession Date: </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.proposedPossessionDate || ""}
                                  onChange={(e) => handleFieldChange("proposedPossessionDate", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-xs w-48"
                                />
                              ) : (
                                <span className="underline">{draft.proposedPossessionDate || "—"}</span>
                              )}
                            </div>
                            <div>
                              <span className="font-semibold">Actual Possession Date: </span>
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={draft.actualPossessionDate || ""}
                                  onChange={(e) => handleFieldChange("actualPossessionDate", e.target.value)}
                                  className="border border-slate-300 rounded px-2 py-0.5 text-xs w-48"
                                />
                              ) : (
                                <span className="underline">{draft.actualPossessionDate || "—"}</span>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="font-bold">12. Buyer's Obligations. The Buyer agrees:</div>
                            <div className="pl-5 space-y-1 text-xs">
                              {(draft.clause12Items || []).map((line, i) =>
                                isEditing ? (
                                  <input
                                    key={i}
                                    type="text"
                                    value={line}
                                    onChange={(e) => {
                                      const next = [...(draft.clause12Items || [])];
                                      next[i] = e.target.value;
                                      handleFieldChange("clause12Items", next);
                                    }}
                                    className="w-full border border-slate-300 rounded px-2 py-0.5 text-xs"
                                  />
                                ) : (
                                  <div key={i}>{line}</div>
                                )
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="font-bold">13. Seller's Obligations. The Seller agrees to:</div>
                            <div className="pl-5 space-y-1 text-xs">
                              {(draft.clause13Items || []).map((line, i) =>
                                isEditing ? (
                                  <input
                                    key={i}
                                    type="text"
                                    value={line}
                                    onChange={(e) => {
                                      const next = [...(draft.clause13Items || [])];
                                      next[i] = e.target.value;
                                      handleFieldChange("clause13Items", next);
                                    }}
                                    className="w-full border border-slate-300 rounded px-2 py-0.5 text-xs"
                                  />
                                ) : (
                                  <div key={i}>{line}</div>
                                )
                              )}
                            </div>
                          </div>

                          <div className="text-justify">
                            <span className="font-bold">14. Cancellation and Refund. </span>
                            {isEditing ? (
                              <textarea
                                rows={3}
                                value={draft.clause14Text || ""}
                                onChange={(e) => handleFieldChange("clause14Text", e.target.value)}
                                className="w-full border border-slate-300 rounded p-2 text-xs mt-1"
                              />
                            ) : (
                              <span>{draft.clause14Text}</span>
                            )}
                          </div>
                        </div>

                        {/* PAGE 4 — TRANSFER, DISPUTES, EXECUTION & ANNEXURE */}
                        <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                          <div className="text-center border-b border-slate-300 pb-2">
                            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-500">
                              Purchase Agreement — Page 4
                            </div>
                            <h2 className="text-base font-extrabold uppercase tracking-wide">
                              Transfer, Disputes and Execution
                            </h2>
                          </div>

                          {[
                            ["15. Transfer and Registration.", "clause15Text"],
                            ["16. Transfer to Another Person.", "clause16Text"],
                          ].map(([heading, field]) => (
                            <div key={field} className="text-justify">
                              <span className="font-bold">{heading} </span>
                              {isEditing ? (
                                <textarea
                                  rows={2}
                                  value={draft[field] || ""}
                                  onChange={(e) => handleFieldChange(field, e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-xs mt-1"
                                />
                              ) : (
                                <span>{draft[field]}</span>
                              )}
                            </div>
                          ))}

                          <div className="space-y-1">
                            <div className="font-bold">
                              17. Notices and Communication.
                            </div>
                            <div className="pl-4 text-xs space-y-1">
                              <div>
                                <span className="font-semibold">Seller Contact Details: </span>
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={draft.sellerContactDetails || ""}
                                    onChange={(e) => handleFieldChange("sellerContactDetails", e.target.value)}
                                    className="border border-slate-300 rounded px-2 py-0.5 text-xs w-64"
                                  />
                                ) : (
                                  <span>{draft.sellerContactDetails}</span>
                                )}
                              </div>
                              <div>
                                <span className="font-semibold">Buyer Contact Details: </span>
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={draft.buyerContactDetails || ""}
                                    onChange={(e) => handleFieldChange("buyerContactDetails", e.target.value)}
                                    className="border border-slate-300 rounded px-2 py-0.5 text-xs w-64"
                                  />
                                ) : (
                                  <span>{draft.buyerContactDetails}</span>
                                )}
                              </div>
                              <div>
                                <span className="font-semibold">Email / Mobile: </span>
                                {isEditing ? (
                                  <input
                                    type="text"
                                    value={draft.buyerEmailMobile || ""}
                                    onChange={(e) => handleFieldChange("buyerEmailMobile", e.target.value)}
                                    className="border border-slate-300 rounded px-2 py-0.5 text-xs w-64"
                                  />
                                ) : (
                                  <span>{draft.buyerEmailMobile}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {[
                            ["18. Dispute Resolution and Jurisdiction.", "clause18Text"],
                            ["19. Entire Agreement.", "clause19Text"],
                            ["20. Severability.", "clause20Text"],
                            ["21. Execution and Acceptance.", "clause21Text"],
                          ].map(([heading, field]) => (
                            <div key={field} className="text-justify">
                              <span className="font-bold">{heading} </span>
                              {isEditing ? (
                                <textarea
                                  rows={2}
                                  value={draft[field] || ""}
                                  onChange={(e) => handleFieldChange(field, e.target.value)}
                                  className="w-full border border-slate-300 rounded p-2 text-xs mt-1"
                                />
                              ) : (
                                <span>{draft[field]}</span>
                              )}
                            </div>
                          ))}

                          {/* SIGNATURES */}
                          <div className="avoid-break pt-4 space-y-4">
                            <h3 className="text-sm font-extrabold uppercase tracking-wider border-b border-slate-300 pb-1">
                              Signatures
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                              <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                                <div className="font-bold uppercase text-slate-700">
                                  Seller / Authorized Representative
                                </div>
                                <div>Name: {draft.sellerSignName || "________________"}</div>
                                <div>Designation: {draft.sellerSignDesignation || "________________"}</div>
                                <div className="pt-6 border-b border-slate-400" />
                                <div className="flex justify-between text-[11px] text-slate-500">
                                  <span>Signature</span>
                                  <span>Date / Company Seal</span>
                                </div>
                              </div>

                              <div className="p-3 rounded-lg border border-slate-200 space-y-2">
                                <div className="font-bold uppercase text-slate-700">Buyer</div>
                                <div>Name: {draft.buyerSignName || draft.buyerName}</div>
                                <div>Address: {draft.buyerSignAddress || draft.buyerAddress}</div>
                                <div className="pt-6 border-b border-slate-400" />
                                <div className="flex justify-between text-[11px] text-slate-500">
                                  <span>Signature</span>
                                  <span>Date</span>
                                </div>
                              </div>
                            </div>

                            {/* Co-Buyer & Witnesses */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                              <div className="p-2.5 rounded-lg border border-slate-200 space-y-1.5">
                                <div className="font-bold text-slate-700">Co-Buyer (If Applicable)</div>
                                <div>Name: {draft.coBuyerName || "________________"}</div>
                                <div className="pt-5 border-b border-slate-400" />
                                <div className="text-[11px] text-slate-500">Signature / Date</div>
                              </div>
                              <div className="p-2.5 rounded-lg border border-slate-200 space-y-1.5">
                                <div className="font-bold text-slate-700">Witness 1</div>
                                <div>Name: {draft.witness1Name || "________________"}</div>
                                <div>Address: {draft.witness1Address || "________________"}</div>
                                <div className="pt-4 border-b border-slate-400" />
                                <div className="text-[11px] text-slate-500">Signature</div>
                              </div>
                              <div className="p-2.5 rounded-lg border border-slate-200 space-y-1.5">
                                <div className="font-bold text-slate-700">Witness 2</div>
                                <div>Name: {draft.witness2Name || "________________"}</div>
                                <div>Address: {draft.witness2Address || "________________"}</div>
                                <div className="pt-4 border-b border-slate-400" />
                                <div className="text-[11px] text-slate-500">Signature</div>
                              </div>
                            </div>
                          </div>

                          {/* ANNEXURE — PAYMENT DETAILS */}
                          <div className="avoid-break pt-4 space-y-2">
                            <h3 className="text-sm font-extrabold uppercase tracking-wider">
                              Annexure — Payment Details
                            </h3>
                            <table className="w-full text-xs border-collapse border border-slate-300">
                              <thead>
                                <tr className="bg-slate-100">
                                  <th className="border border-slate-300 px-3 py-2 text-left font-bold">
                                    Particulars
                                  </th>
                                  <th className="border border-slate-300 px-3 py-2 text-right font-bold">
                                    Amount
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {[
                                  ["Total Purchase Price", "annexureTotalPrice"],
                                  ["Amount Previously Paid", "annexurePreviouslyPaid"],
                                  ["Amount Paid on Agreement", "annexurePaidOnAgreement"],
                                  ["Balance Amount", "annexureBalanceAmount"],
                                  ["Installment Amount (if applicable)", "annexureInstallmentAmount"],
                                  ["Installment Due Date", "annexureInstallmentDueDate"],
                                ].map(([label, field]) => (
                                  <tr key={field}>
                                    <td className="border border-slate-300 px-3 py-1.5 font-medium">
                                      {label}
                                    </td>
                                    <td className="border border-slate-300 px-3 py-1.5 text-right font-bold">
                                      {isEditing ? (
                                        <input
                                          type="text"
                                          value={draft[field] || ""}
                                          onChange={(e) => handleFieldChange(field, e.target.value)}
                                          className="border border-slate-300 rounded px-2 py-0.5 text-xs text-right w-44"
                                        />
                                      ) : (
                                        draft[field] || "—"
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <p className="text-[11px] text-slate-600 italic pt-1">
                              {draft.annexureLegalNote}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
