import React, { useState, useEffect, useCallback } from "react";
import { X, Printer, Loader2, AlertTriangle, Lock } from "lucide-react";
import adiShaktiLogo from "../../adi-shakti-logo.png";
import api from "../../../services/api";

const LETTER_TITLES = {
  welcome: "Welcome Letter",
  allotment: "Allotment Letter",
  agreement: "Agreement Letter",
};

const fmtMoney = (val) => `₹ ${Number(val || 0).toLocaleString("en-IN")}`;

export default function CustomerLetterPreviewModal({ booking, letterType, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [eligible, setEligible] = useState(false);
  const [eligibility, setEligibility] = useState(null);
  const [bookingSummary, setBookingSummary] = useState(null);
  const [content, setContent] = useState(null);

  const bookingId = booking?._id || booking?.id || booking?.bookingNo;

  const loadLetter = useCallback(async () => {
    if (!bookingId || !letterType) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.get(
        `/customers/me/letters/${encodeURIComponent(bookingId)}/${encodeURIComponent(letterType)}`
      );
      const data = res.data || {};
      setEligible(Boolean(data.eligible));
      setEligibility(data.eligibility || null);
      setBookingSummary(data.bookingSummary || null);
      setContent(data.eligible ? data.letter?.content || null : null);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load document.");
    } finally {
      setLoading(false);
    }
  }, [bookingId, letterType]);

  useEffect(() => {
    loadLetter();
  }, [loadLetter]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <style>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body * { visibility: hidden !important; }
          #customer-printable-letter, #customer-printable-letter * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #customer-printable-letter {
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
          .customer-watermark-print {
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
        {/* Header */}
        <div className="px-5 py-3 bg-[#0f172a] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-bold">
              {LETTER_TITLES[letterType] || "Document"} —{" "}
              {bookingSummary?.bookingNo || booking?.bookingNo || ""}
            </h2>
            <p className="text-[11px] text-slate-300">
              Plot {bookingSummary?.plotNumber || booking?.plotNumber || "—"} • Read-only Official Copy
            </p>
          </div>
          <div className="flex items-center gap-2">
            {eligible && content && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                <Printer size={14} />
                <span>Print / Save PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 size={18} className="animate-spin text-blue-600" />
              <span>Verifying document eligibility...</span>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700 font-semibold flex items-center gap-2">
              <AlertTriangle size={16} />
              <span>{error}</span>
            </div>
          ) : !eligible || !content ? (
            <div className="bg-white rounded-xl border border-amber-200 p-6 sm:p-8 max-w-xl mx-auto text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                <Lock size={22} />
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                {LETTER_TITLES[letterType]} Not Unlocked Yet
              </h3>
              <p className="text-xs sm:text-sm text-slate-600">
                {eligibility?.reason || "Required payment milestone has not been reached."}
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
            <div
              id="customer-printable-letter"
              className="relative bg-white mx-auto w-full max-w-[794px] min-h-[1000px] shadow-md border border-slate-300 overflow-hidden text-slate-900"
            >
              {/* Centered Transparent Adi Shakti Watermark */}
              <div
                aria-hidden="true"
                className="customer-watermark-print pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
              >
                <img
                  src={adiShaktiLogo}
                  alt="Adi Shakti Watermark"
                  className="w-[360px] max-w-[68%] h-auto object-contain opacity-[0.09]"
                />
              </div>

              <div className="relative z-10">
                {letterType === "welcome" && (
                  <div>
                    <div className="bg-[#232b34] text-white px-8 py-6 border-b-4 border-[#c9a15a] text-center space-y-2">
                      <img
                        src={adiShaktiLogo}
                        alt="Adi Shakti"
                        className="h-16 w-auto mx-auto object-contain bg-white/95 rounded-md px-2 py-1"
                      />
                      <div className="text-xs tracking-[0.2em] font-bold uppercase text-amber-200">
                        {content.companyName || "ADI SHAKTI"}
                      </div>
                      <div className="text-[11px] text-slate-300">{content.headerContact}</div>
                    </div>
                    <div className="px-10 py-10 space-y-5 text-[14px] leading-relaxed">
                      <h1 className="text-2xl font-bold text-center">{content.title}</h1>
                      <div className="space-y-1">
                        <div>
                          <span className="font-bold">Date: </span>
                          {content.letterDate}
                        </div>
                        <div className="font-bold pt-2">{content.recipientName}</div>
                        <div className="text-slate-700">{content.recipientAddress}</div>
                      </div>
                      <div className="pt-2">
                        <span className="font-bold">Subject: </span>
                        {content.subject}
                      </div>
                      <div>{content.salutation}</div>
                      <div className="space-y-4 text-justify">
                        {(content.paragraphs || []).map((p, i) => (
                          <p key={i}>{p}</p>
                        ))}
                      </div>
                      <div className="pt-6 space-y-2">
                        <div>{content.closingLine || "With appreciation,"}</div>
                        <div className="font-bold pt-4">{content.signatoryName}</div>
                      </div>
                    </div>
                  </div>
                )}

                {letterType === "allotment" && (
                  <div className="px-10 py-10 space-y-5 text-[13.5px] leading-relaxed font-serif">
                    <div className="flex items-center justify-between border-b border-slate-300 pb-3">
                      <img src={adiShaktiLogo} alt="Adi Shakti" className="h-14 w-auto object-contain" />
                      <div className="text-right">
                        <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                          {content.companyName || "ADI SHAKTI"}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Booking Ref: {bookingSummary?.bookingNo || booking?.bookingNo}
                        </div>
                      </div>
                    </div>
                    <div className="text-center space-y-0.5 pt-1">
                      <div className="text-xs font-bold">{content.headerSubtitle || "Format"}</div>
                      <h1 className="text-xl font-bold tracking-wide uppercase">{content.title}</h1>
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <div>
                        Allotment Letter Number:{" "}
                        <span className="font-bold">{content.allotmentNumber}</span>
                      </div>
                      <div>
                        Dated: <span className="font-bold">{content.letterDate}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold">To,</div>
                      <div className="pl-8 space-y-1">
                        <div>
                          Mr/Mrs./Ms. <span className="font-bold">{content.allotteeName}</span>
                        </div>
                        <div>S/o, W/o, D/o {content.relationLine || "—"}</div>
                        <div>R/o (Address) {content.residenceLine}</div>
                        <div>Telephone/mobile number: {content.phoneLine}</div>
                        <div>Email ID: {content.emailLine}</div>
                      </div>
                    </div>
                    <div>{content.salutation || "Dear Sir/Madam,"}</div>
                    {["paragraph1", "paragraph2", "paragraph3", "termsNote"].map((k) => (
                      <p key={k} className="indent-8 text-justify">
                        {content[k]}
                      </p>
                    ))}
                    <div className="pt-12 flex justify-end">
                      <div className="text-center w-60 space-y-1">
                        <div className="border-t border-slate-800 pt-1.5 font-bold">
                          {content.signatoryLabel || "Authorized Signatory"}
                        </div>
                        <div className="text-xs text-slate-600">
                          {content.signatoryCompany || "For Adi Shakti"}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {letterType === "agreement" && (
                  <div className="px-10 py-10 space-y-5 text-[13.5px] leading-relaxed">
                    <div className="flex items-center justify-between">
                      <div className="text-xs">
                        State of{" "}
                        <span className="font-semibold border-b border-slate-500 px-2">
                          {content.stateLine || "India"}
                        </span>
                      </div>
                      <img src={adiShaktiLogo} alt="Adi Shakti" className="h-14 w-auto object-contain" />
                    </div>
                    <div className="text-center border-b-4 border-double border-slate-900 pb-2">
                      <h1 className="text-2xl font-extrabold tracking-wide uppercase">
                        {content.title}
                      </h1>
                    </div>
                    <p>{content.effectiveDateLine}</p>
                    <div>
                      <div className="font-bold">Seller(s)</div>
                      <p className="pl-2">
                        <span className="font-semibold underline">{content.sellerName}</span>,
                        located at <span className="underline">{content.sellerAddress}</span>{" "}
                        (collectively &ldquo;Seller&rdquo;) and
                      </p>
                    </div>
                    <div>
                      <div className="font-bold">Buyer(s)</div>
                      <p className="pl-2">
                        <span className="font-semibold underline">
                          {content.buyerName}
                          {content.buyerCode ? ` (${content.buyerCode})` : ""}
                        </span>
                        , located at <span className="underline">{content.buyerAddress}</span>{" "}
                        (collectively &ldquo;Buyer&rdquo;).
                      </p>
                    </div>
                    <p>{content.partiesNote}</p>
                    <p className="font-semibold">The Parties agree as follows:</p>
                    <div className="space-y-3">
                      <p>
                        <span className="font-bold">{content.clause1Heading} </span>
                        {content.clause1Body}
                      </p>
                      <p>
                        <span className="font-bold">{content.clause2Heading} </span>
                        {content.clause2Body}
                      </p>
                      <div className="space-y-1.5">
                        <p>
                          <span className="font-bold">{content.clause3Heading} </span>
                          {content.paymentClauseIntro}
                        </p>
                        <div className="pl-6 space-y-1">
                          <div><strong>A.</strong> {content.scheduleItemA}</div>
                          <div><strong>B.</strong> {content.scheduleItemB}</div>
                          <div><strong>C.</strong> {content.scheduleItemC}</div>
                          <div><strong>D.</strong> {content.scheduleItemD}</div>
                        </div>
                      </div>
                    </div>

                    {/* Page 2 */}
                    <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                      <h2 className="text-base font-extrabold uppercase text-center border-b border-slate-300 pb-2">
                        Terms and Conditions
                      </h2>
                      <p>
                        <span className="font-bold">4. Property Details. </span>
                        Project: <strong>{content.propertyProjectName}</strong>, Address:{" "}
                        <strong>{content.propertyProjectAddress}</strong>, Sector:{" "}
                        <strong>{content.propertySector}</strong>, Block:{" "}
                        <strong>{content.propertyBlock}</strong>, Plot:{" "}
                        <strong>{content.propertyPlotNumber}</strong>, Area:{" "}
                        <strong>{content.propertyPlotArea} {content.propertyMeasurementUnit}</strong>,
                        Booking No: <strong>{content.propertyBookingNumber}</strong>.
                      </p>
                      <p><span className="font-bold">5. Seller&apos;s Representations. </span>{content.clause5Text}</p>
                      <p><span className="font-bold">6. Buyer&apos;s Acknowledgement and Inspection. </span>{content.clause6Text}</p>
                      <p><span className="font-bold">7. Documents and Approvals. </span>{content.clause7Text}</p>
                      <p><span className="font-bold">8. Additional Charges and Taxes. </span>{content.clause8Text}</p>
                      <p className="text-xs"><span className="font-semibold">Additional charges: </span>{content.additionalChargesDetails}</p>
                    </div>

                    {/* Page 3 */}
                    <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                      <h2 className="text-base font-extrabold uppercase text-center border-b border-slate-300 pb-2">
                        Payment, Possession and Default
                      </h2>
                      <p><span className="font-bold">9. Payment Records and Receipts. </span>{content.clause9Text}</p>
                      <p><span className="font-bold">10. Payment Default. </span>{content.clause10Text}</p>
                      <p><span className="font-bold">11. Possession of Property. </span>{content.clause11Text}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-4 text-xs">
                        <div><strong>Proposed Possession Date:</strong> {content.proposedPossessionDate}</div>
                        <div><strong>Actual Possession Date:</strong> {content.actualPossessionDate}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="font-bold">12. Buyer&apos;s Obligations. The Buyer agrees:</div>
                        {(content.clause12Items || []).map((l, i) => (
                          <div key={i} className="pl-5 text-xs">{l}</div>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <div className="font-bold">13. Seller&apos;s Obligations. The Seller agrees to:</div>
                        {(content.clause13Items || []).map((l, i) => (
                          <div key={i} className="pl-5 text-xs">{l}</div>
                        ))}
                      </div>
                      <p><span className="font-bold">14. Cancellation and Refund. </span>{content.clause14Text}</p>
                    </div>

                    {/* Page 4 */}
                    <div className="agreement-page-break pt-8 mt-8 border-t-2 border-dashed border-slate-300 space-y-4">
                      <h2 className="text-base font-extrabold uppercase text-center border-b border-slate-300 pb-2">
                        Transfer, Disputes and Execution
                      </h2>
                      <p><span className="font-bold">15. Transfer and Registration. </span>{content.clause15Text}</p>
                      <p><span className="font-bold">16. Transfer to Another Person. </span>{content.clause16Text}</p>
                      <div className="text-xs space-y-1 pl-4">
                        <div><strong>17. Notices — Seller Contact:</strong> {content.sellerContactDetails}</div>
                        <div><strong>Buyer Contact:</strong> {content.buyerContactDetails}</div>
                        <div><strong>Email / Mobile:</strong> {content.buyerEmailMobile}</div>
                      </div>
                      <p><span className="font-bold">18. Dispute Resolution and Jurisdiction. </span>{content.clause18Text}</p>
                      <p><span className="font-bold">19. Entire Agreement. </span>{content.clause19Text}</p>
                      <p><span className="font-bold">20. Severability. </span>{content.clause20Text}</p>
                      <p><span className="font-bold">21. Execution and Acceptance. </span>{content.clause21Text}</p>

                      <div className="avoid-break pt-6 grid grid-cols-2 gap-8 text-xs">
                        <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                          <div className="font-bold">Seller / Authorized Representative</div>
                          <div>Name: {content.sellerSignName}</div>
                          <div>Designation: {content.sellerSignDesignation}</div>
                          <div className="pt-6 border-b border-slate-400" />
                          <div className="text-[11px] text-slate-500">Signature / Date / Seal</div>
                        </div>
                        <div className="p-3 border border-slate-200 rounded-lg space-y-2">
                          <div className="font-bold">Buyer</div>
                          <div>Name: {content.buyerSignName || content.buyerName}</div>
                          <div>Address: {content.buyerSignAddress || content.buyerAddress}</div>
                          <div className="pt-6 border-b border-slate-400" />
                          <div className="text-[11px] text-slate-500">Signature / Date</div>
                        </div>
                      </div>

                      <div className="avoid-break pt-4 space-y-2">
                        <h3 className="text-sm font-extrabold uppercase">Annexure — Payment Details</h3>
                        <table className="w-full text-xs border-collapse border border-slate-300">
                          <tbody>
                            {[
                              ["Total Purchase Price", content.annexureTotalPrice],
                              ["Amount Previously Paid", content.annexurePreviouslyPaid],
                              ["Amount Paid on Agreement", content.annexurePaidOnAgreement],
                              ["Balance Amount", content.annexureBalanceAmount],
                              ["Installment Amount", content.annexureInstallmentAmount],
                              ["Installment Due Date", content.annexureInstallmentDueDate],
                            ].map(([label, val]) => (
                              <tr key={label}>
                                <td className="border border-slate-300 px-3 py-1.5 font-medium">{label}</td>
                                <td className="border border-slate-300 px-3 py-1.5 text-right font-bold">{val || "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <p className="text-[11px] text-slate-500 italic">{content.annexureLegalNote}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
