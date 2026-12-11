import React, { useState, useEffect, useMemo } from "react";
import { Printer, FileDown, FileText, X, ShieldCheck, Loader2 } from "lucide-react";
import api from "../../../../services/api";
import { exportRegistryToPDF, exportRegistryToWord } from "./registryExportUtils";

function fmtMoney(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "₹ 0";
  return "₹ " + Number(val).toLocaleString("en-IN");
}

function fmtDate(val) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(val);
  }
}

export default function RegistryDocumentPreview({ registry: initialRegistry, onClose }) {
  const [exportingWord, setExportingWord] = useState(false);
  const [liveRegistry, setLiveRegistry] = useState(initialRegistry);

  useEffect(() => {
    setLiveRegistry(initialRegistry);
    const regId = initialRegistry?.id || initialRegistry?._id;
    if (!regId) return;
    let mounted = true;
    api
      .get(`/plot-registries/${regId}`)
      .then((res) => {
        if (mounted && res.data?.success && res.data.registry) {
          setLiveRegistry(res.data.registry);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [initialRegistry]);

  const registry = liveRegistry || initialRegistry;

  const { dedupedPayments, totalVerifiedPayment } = useMemo(() => {
    const raw = Array.isArray(registry?.paymentHistory) ? registry.paymentHistory : [];
    const seen = new Set();
    const unique = [];
    for (const p of raw) {
      const key = p?.receiptNo ? `RCP:${String(p.receiptNo).trim().toUpperCase()}` : null;
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      unique.push(p);
    }
    const sum = unique.reduce((acc, p) => acc + (Number(p?.amount) || 0), 0);
    return {
      dedupedPayments: unique,
      totalVerifiedPayment: Math.round(sum * 100) / 100,
    };
  }, [registry]);

  if (!registry) return null;

  const companyInitials = (registry.companyName || "AT")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const handlePrint = () => {
    window.print();
  };

  const handlePDF = () => {
    exportRegistryToPDF(registry);
  };

  const handleWord = async () => {
    setExportingWord(true);
    try {
      await exportRegistryToWord(registry);
    } finally {
      setExportingWord(false);
    }
  };

  return (
    <div className="registry-preview-overlay fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm overflow-y-auto print:static print:inset-auto print:bg-white print:overflow-visible">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 14mm 14mm 18mm 14mm;
        }
        @media print {
          body * {
            visibility: hidden !important;
          }
          .registry-preview-overlay {
            position: static !important;
            overflow: visible !important;
            background: #ffffff !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          #registry-a4-sheet,
          #registry-a4-sheet * {
            visibility: visible !important;
          }
          #registry-a4-sheet {
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Sticky Action Bar */}
      <div className="no-print sticky top-0 z-10 bg-slate-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 shadow-lg">
        <div className="flex items-center gap-2.5">
          <FileText className="w-5 h-5 text-amber-400" />
          <div>
            <div className="font-bold text-sm sm:text-base">
              A4 Property Agreement Preview — {registry.registryNo || "DRAFT"}
            </div>
            <div className="text-[11px] text-slate-300">
              Company-Print Formatted Legal Conveyance & Registry Document
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print Agreement</span>
          </button>

          <button
            type="button"
            onClick={handlePDF}
            className="px-3.5 py-2 bg-[#701a28] hover:bg-[#5a1520] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition"
          >
            <FileDown className="w-4 h-4" />
            <span>Download PDF</span>
          </button>

          <button
            type="button"
            onClick={handleWord}
            disabled={exportingWord}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition disabled:opacity-60"
          >
            {exportingWord ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            <span>Download Word (.docx)</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-lg transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* A4 Portrait Agreement Sheet */}
      <div className="py-6 px-3 sm:px-6 flex justify-center print:p-0">
        <div
          id="registry-a4-sheet"
          className="bg-white w-full max-w-[210mm] min-h-[297mm] shadow-2xl border border-slate-300 p-8 sm:p-12 text-slate-900 font-serif text-[12.5px] leading-[1.65] space-y-5"
        >
          {/* Official Company Letterhead */}
          <header className="border-b-2 border-[#701a28] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {/* Corporate Crest / Logo */}
              <div className="w-14 h-14 rounded-lg border-2 border-[#c59a3f] bg-[#701a28] text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
                <span className="font-serif font-extrabold text-lg tracking-wider leading-none">
                  {companyInitials || "AT"}
                </span>
                <span className="text-[7px] uppercase tracking-widest text-amber-300 mt-0.5">
                  ESTATES
                </span>
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-[#701a28]">
                  {registry.companyName || "Developer / Seller"}
                </h1>
                <p className="text-[11px] text-slate-600 max-w-md font-sans">
                  {registry.companyAddress || "Registered Office Address"}
                </p>
                {registry.reraRegistrationNo && (
                  <p className="text-[10.5px] text-slate-500 font-sans">
                    RERA Reg. No.: <strong className="text-slate-700">{registry.reraRegistrationNo}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-right font-sans text-[11px] space-y-0.5 border-l-2 sm:border-l-0 border-slate-200 pl-3 sm:pl-0">
              <div className="font-bold text-slate-900 text-xs">
                Registry No: <span className="text-[#701a28]">{registry.registryNo || "DRAFT"}</span>
              </div>
              <div className="text-slate-600">Execution Date: {fmtDate(registry.registryDate)}</div>
              <div className="text-slate-600">
                Status: <strong className="uppercase text-emerald-700">{registry.status}</strong>
              </div>
            </div>
          </header>

          {/* Gold Secondary Rule */}
          <div className="h-0.5 bg-[#c59a3f] -mt-3"></div>

          {/* Formal Legal Title */}
          <div className="text-center py-2">
            <h2 className="text-base sm:text-lg font-bold uppercase tracking-widest text-slate-900 underline underline-offset-4 decoration-[#701a28]">
              Agreement for Plot Conveyance & Registry Record
            </h2>
            <p className="font-sans text-[11px] text-slate-500 mt-1">
              Booking Ref: {registry.bookingNo || "—"} | Document Ref: {registry.documentRefNo || "—"} | Sub-Registrar Office:{" "}
              {registry.registrationOffice || "—"}
            </p>
          </div>

          {/* Formal Legal Recital */}
          <p className="text-justify">
            <strong>THIS AGREEMENT AND PLOT REGISTRY RECORD</strong> is made and executed on{" "}
            <strong>{fmtDate(registry.registryDate)}</strong> by and between{" "}
            <strong>{registry.companyName || "the Seller / Developer"}</strong>, acting through its Authorized Representative{" "}
            <strong>{registry.authorizedRepresentative || "Authorized Signatory"}</strong> (hereinafter referred to as the{" "}
            <em>&ldquo;Seller / Developer&rdquo;</em>) of the <strong>FIRST PART</strong>, AND{" "}
            <strong>{registry.customerName}</strong>, S/o / D/o / W/o{" "}
            <strong>{registry.fatherOrHusbandName || "—"}</strong>, residing at{" "}
            <strong>{registry.permanentAddress || "—"}</strong> (hereinafter referred to as the{" "}
            <em>&ldquo;Buyer / Allottee&rdquo;</em>) of the <strong>SECOND PART</strong>.
          </p>

          {/* SECTION 1: PARTIES DETAILS */}
          <section className="avoid-break space-y-2">
            <h3 className="bg-[#701a28] text-white font-sans font-bold text-xs uppercase tracking-wider px-3 py-1.5">
              Section 1 — Particulars of Seller & Buyer
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-sans text-xs">
              <table className="w-full border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th colSpan="2" className="px-3 py-1.5 text-left font-bold text-[#701a28]">
                      First Part: Seller / Developer
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50 w-2/5">Entity Name</td>
                    <td className="px-3 py-1.5">{registry.companyName || "—"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Authorized Rep.</td>
                    <td className="px-3 py-1.5">{registry.authorizedRepresentative || "—"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Designation</td>
                    <td className="px-3 py-1.5">{registry.representativeDesignation || "—"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Signatory Ref</td>
                    <td className="px-3 py-1.5">{registry.signatoryDetails || "—"}</td>
                  </tr>
                </tbody>
              </table>

              <table className="w-full border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300">
                    <th colSpan="2" className="px-3 py-1.5 text-left font-bold text-[#701a28]">
                      Second Part: Buyer / Allottee
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50 w-2/5">Full Name</td>
                    <td className="px-3 py-1.5 font-bold">{registry.customerName}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Father / Husband</td>
                    <td className="px-3 py-1.5">{registry.fatherOrHusbandName || "—"}</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Mobile / Email</td>
                    <td className="px-3 py-1.5">
                      {registry.mobileNo || "—"} | {registry.email || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-semibold bg-slate-50">Identity / PAN</td>
                    <td className="px-3 py-1.5">
                      {registry.identityType || "ID"}: {registry.identityNumber || "—"} | PAN: {registry.panNumber || "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* SECTION 2: SCHEDULE OF PROPERTY */}
          <section className="avoid-break space-y-2">
            <h3 className="bg-[#701a28] text-white font-sans font-bold text-xs uppercase tracking-wider px-3 py-1.5">
              Section 2 — Schedule of Property & Plot Details
            </h3>
            <table className="w-full border border-slate-300 font-sans text-xs">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left w-1/4">Project / Site Name</th>
                  <td className="px-3 py-2 w-1/4 font-bold">{registry.siteName}</td>
                  <th className="bg-slate-50 px-3 py-2 text-left w-1/4">Plot Number</th>
                  <td className="px-3 py-2 w-1/4 font-bold text-[#701a28]">{registry.plotNumber}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Sector / Block</th>
                  <td className="px-3 py-2">
                    {registry.sectorName || "—"} / {registry.blockName || "—"}
                  </td>
                  <th className="bg-slate-50 px-3 py-2 text-left">Plot Size</th>
                  <td className="px-3 py-2">{registry.plotSize || "—"}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Dimensions</th>
                  <td className="px-3 py-2">{registry.dimension || "—"}</td>
                  <th className="bg-slate-50 px-3 py-2 text-left">Total Plot Area</th>
                  <td className="px-3 py-2">
                    {registry.areaSqFt || 0} {registry.unit || "Sq/Ft"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Property Address</th>
                  <td colSpan="3" className="px-3 py-2">
                    {registry.propertyAddress || "—"}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>

          {/* SECTION 3: FINANCIAL CONSIDERATION & PAYMENT LEDGER */}
          <section className="avoid-break space-y-2">
            <h3 className="bg-[#701a28] text-white font-sans font-bold text-xs uppercase tracking-wider px-3 py-1.5">
              Section 3 — Financial Consideration & Payment Details
            </h3>
            <table className="w-full border border-slate-300 font-sans text-xs">
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left w-1/4">Total Plot Consideration</th>
                  <td className="px-3 py-2 w-1/4 font-bold">{fmtMoney(registry.totalPlotAmount)}</td>
                  <th className="bg-slate-50 px-3 py-2 text-left w-1/4">Booking Amount</th>
                  <td className="px-3 py-2 w-1/4">{fmtMoney(registry.bookingAmount)}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Total Verified Payment Amount</th>
                  <td className="px-3 py-2 font-bold text-emerald-700">
                    {fmtMoney(
                      dedupedPayments.length > 0
                        ? totalVerifiedPayment
                        : registry.totalPaidAmount
                    )}
                  </td>
                  <th className="bg-slate-50 px-3 py-2 text-left">Outstanding Balance</th>
                  <td className="px-3 py-2 font-bold text-red-700">{fmtMoney(registry.outstandingAmount)}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Stamp Duty</th>
                  <td className="px-3 py-2">{fmtMoney(registry.stampDutyAmount)}</td>
                  <th className="bg-slate-50 px-3 py-2 text-left">Registration Fee</th>
                  <td className="px-3 py-2">{fmtMoney(registry.registrationFeeAmount)}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-3 py-2 text-left">Other Charges / Taxes</th>
                  <td className="px-3 py-2">{fmtMoney(registry.otherChargesAmount)}</td>
                  <th className="bg-slate-50 px-3 py-2 text-left">Payment Mode / Plan</th>
                  <td className="px-3 py-2">{registry.paymentSummaryText || "As per ledger"}</td>
                </tr>
              </tbody>
            </table>

            {dedupedPayments.length > 0 && (
              <div className="pt-1 font-sans">
                <div className="text-[11px] font-bold text-slate-700 mb-1 uppercase">
                  Verified Payment Receipts Snapshot
                </div>
                <table className="w-full text-[11px] border border-slate-300">
                  <thead className="bg-slate-100 border-b border-slate-300">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">Receipt No.</th>
                      <th className="px-2.5 py-1.5 text-left">Date</th>
                      <th className="px-2.5 py-1.5 text-left">Mode</th>
                      <th className="px-2.5 py-1.5 text-left">Type</th>
                      <th className="px-2.5 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {dedupedPayments.map((p, idx) => (
                      <tr key={p.receiptNo || idx}>
                        <td className="px-2.5 py-1 font-mono">{p.receiptNo || "—"}</td>
                        <td className="px-2.5 py-1">{fmtDate(p.paymentDate)}</td>
                        <td className="px-2.5 py-1">{p.paymentMode || "Cash"}</td>
                        <td className="px-2.5 py-1">{p.paymentType || "Payment"}</td>
                        <td className="px-2.5 py-1 text-right font-semibold">{fmtMoney(p.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-emerald-50/80 border-t-2 border-slate-300 font-bold text-slate-900">
                      <td colSpan="4" className="px-2.5 py-1.5 text-right uppercase tracking-wide">
                        TOTAL VERIFIED PAYMENT:
                      </td>
                      <td className="px-2.5 py-1.5 text-right text-emerald-800 text-xs font-extrabold">
                        {fmtMoney(totalVerifiedPayment)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          {/* SECTION 4: STATUTORY RERA DISCLOSURES */}
          <section className="avoid-break border border-amber-400 bg-amber-50/40 rounded p-4 space-y-2">
            <div className="flex items-center gap-2 font-sans font-bold text-xs uppercase text-amber-900">
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>
                Section 4 — Statutory RERA Disclosures ({registry.reraState || "State RERA Authority"})
              </span>
            </div>
            <p className="whitespace-pre-line text-[12px] text-slate-800">
              {registry.legalDeclarations}
            </p>
            <div className="pt-2 border-t border-amber-200">
              <div className="font-sans font-bold text-[11px] uppercase text-amber-900 mb-1">
                Prescribed RERA Terms & Conditions
              </div>
              <p className="whitespace-pre-line text-[12px] text-slate-800">
                {registry.reraTermsAndConditions}
              </p>
            </div>
          </section>

          {/* SECTION 5: COVENANTS & RESPONSIBILITIES */}
          <section className="space-y-3">
            <h3 className="bg-[#701a28] text-white font-sans font-bold text-xs uppercase tracking-wider px-3 py-1.5">
              Section 5 — Covenants, Responsibilities & Conditions
            </h3>

            <div className="avoid-break space-y-1">
              <h4 className="font-sans font-bold text-xs uppercase text-[#701a28]">
                5.1 Seller / Developer Responsibilities
              </h4>
              <p className="whitespace-pre-line text-justify">{registry.sellerResponsibilities}</p>
            </div>

            <div className="avoid-break space-y-1">
              <h4 className="font-sans font-bold text-xs uppercase text-[#701a28]">
                5.2 Buyer / Allottee Responsibilities
              </h4>
              <p className="whitespace-pre-line text-justify">{registry.buyerResponsibilities}</p>
            </div>

            <div className="avoid-break space-y-1">
              <h4 className="font-sans font-bold text-xs uppercase text-[#701a28]">
                5.3 Possession & Handover Conditions
              </h4>
              <p className="whitespace-pre-line text-justify">{registry.possessionConditions}</p>
            </div>

            <div className="avoid-break space-y-1">
              <h4 className="font-sans font-bold text-xs uppercase text-[#701a28]">
                5.4 Cancellation & Dispute Resolution
              </h4>
              <p className="whitespace-pre-line text-justify">{registry.disputeResolutionClauses}</p>
            </div>
          </section>

          {/* SECTION 6: WITNESSES & SUPPORTING DOCUMENTS */}
          <section className="avoid-break space-y-2">
            <h3 className="bg-[#701a28] text-white font-sans font-bold text-xs uppercase tracking-wider px-3 py-1.5">
              Section 6 — Witnesses & Supporting Documents
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-sans text-xs">
              <div className="border border-slate-300 p-3">
                <div className="font-bold uppercase text-slate-800 mb-1.5">Attesting Witnesses</div>
                {Array.isArray(registry.witnesses) && registry.witnesses.some((w) => w && w.name) ? (
                  <div className="space-y-2">
                    {registry.witnesses.map(
                      (w, i) =>
                        w.name && (
                          <div key={i} className="border-b border-slate-100 pb-1.5 last:border-0">
                            <div className="font-semibold">
                              {i + 1}. {w.name}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              S/o, W/o: {w.fatherOrHusbandName || "—"} | Mob: {w.mobileNo || "—"} | ID:{" "}
                              {w.idNumber || "—"}
                            </div>
                            {w.address && <div className="text-[11px] text-slate-500">{w.address}</div>}
                          </div>
                        )
                    )}
                  </div>
                ) : (
                  <p className="text-slate-500">Witnesses to sign at physical deed execution.</p>
                )}
              </div>

              <div className="border border-slate-300 p-3">
                <div className="font-bold uppercase text-slate-800 mb-1.5">Supporting Documents</div>
                {Array.isArray(registry.supportingDocuments) && registry.supportingDocuments.length > 0 ? (
                  <ul className="space-y-1">
                    {registry.supportingDocuments.map((d, i) => (
                      <li key={i} className="flex items-center justify-between text-[11px]">
                        <span>
                          {d.submitted ? "☑" : "☐"} {d.docName}
                        </span>
                        <span className="font-mono text-slate-500">{d.docRef || "—"}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-500">Standard KYC & Allotment Documents.</p>
                )}
                {registry.remarks && (
                  <div className="mt-2 pt-2 border-t border-slate-200 text-[11px]">
                    <strong>Remarks:</strong> {registry.remarks}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* SECTION 7: EXECUTION & SIGNATURES */}
          <section className="avoid-break pt-6 space-y-4">
            <p className="text-[12px] italic text-slate-700">
              IN WITNESS WHEREOF, the parties hereto have set and subscribed their respective hands and signatures on{" "}
              <strong>{fmtDate(registry.registryDate)}</strong> in the presence of the attesting witnesses.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 text-center font-sans text-xs">
              <div>
                <div className="h-12 border-b border-slate-500 mb-1.5"></div>
                <div className="font-bold text-slate-900">Buyer / Allottee Signature</div>
                <div className="text-[11px] text-slate-500">{registry.customerName}</div>
              </div>
              <div>
                <div className="h-12 border-b border-slate-500 mb-1.5"></div>
                <div className="font-bold text-slate-900">Witnesses Signature</div>
                <div className="text-[11px] text-slate-500">Witness 1 &amp; Witness 2</div>
              </div>
              <div>
                <div className="h-12 border-b border-slate-500 mb-1.5"></div>
                <div className="font-bold text-slate-900">Authorized Signatory</div>
                <div className="text-[11px] text-slate-500">
                  {registry.authorizedRepresentative || registry.companyName}
                </div>
              </div>
            </div>
          </section>

          {/* Footer */}
          <footer className="pt-4 border-t border-slate-300 flex items-center justify-between font-sans text-[10px] text-slate-500">
            <span>
              {registry.companyName || "Plot Registry"} | Registry No: {registry.registryNo || "DRAFT"}
            </span>
            <span>Execution Date: {fmtDate(registry.registryDate)}</span>
          </footer>
        </div>
      </div>
    </div>
  );
}
