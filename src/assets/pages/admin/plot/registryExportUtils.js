import { jsPDF } from "jspdf";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  HeadingLevel,
  Header,
  Footer,
  PageNumber,
} from "docx";

function fmtMoney(val) {
  if (val == null || val === "" || isNaN(Number(val))) return "Rs. 0";
  return "Rs. " + Number(val).toLocaleString("en-IN");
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

/**
 * Generates and downloads a multi-page A4 PDF for a Plot Registry record.
 */
export function exportRegistryToPDF(registry) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  const ensureSpace = (needed = 12) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = 18;
    }
  };

  const addSectionTitle = (title) => {
    ensureSpace(14);
    doc.setFillColor(112, 26, 40); // #701a28
    doc.rect(margin, y, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text(title.toUpperCase(), margin + 3, y + 4.8);
    doc.setTextColor(30, 41, 59);
    y += 10;
  };

  const addKeyValueRow = (label1, val1, label2, val2) => {
    ensureSpace(8);
    const colW = contentWidth / 2;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${label1}:`, margin + 1, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const lines1 = doc.splitTextToSize(String(val1 || "—"), colW - 36);
    doc.text(lines1, margin + 35, y);

    let lines2 = [""];
    if (label2) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(71, 85, 105);
      doc.text(`${label2}:`, margin + colW + 1, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(15, 23, 42);
      lines2 = doc.splitTextToSize(String(val2 || "—"), colW - 36);
      doc.text(lines2, margin + colW + 35, y);
    }

    const maxLines = Math.max(lines1.length, lines2.length);
    y += maxLines * 4.2 + 2.5;
  };

  const addParagraphBlock = (subtitle, text) => {
    if (!text) return;
    ensureSpace(14);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(112, 26, 40);
    doc.text(subtitle, margin, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    const lines = doc.splitTextToSize(String(text), contentWidth);
    for (const line of lines) {
      ensureSpace(5);
      doc.text(line, margin, y);
      y += 4.2;
    }
    y += 3;
  };

  // Formal Company Letterhead & Crest
  const initials = (registry.companyName || "AT")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  doc.setFillColor(112, 26, 40);
  doc.roundedRect(margin, y - 3, 13, 13, 1.5, 1.5, "F");
  doc.setDrawColor(197, 154, 63);
  doc.setLineWidth(0.5);
  doc.roundedRect(margin, y - 3, 13, 13, 1.5, 1.5, "S");
  doc.setFont("times", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(initials || "AT", margin + 6.5, y + 5, { align: "center" });

  doc.setFont("times", "bold");
  doc.setFontSize(14);
  doc.setTextColor(112, 26, 40);
  doc.text((registry.companyName || "Developer / Seller").toUpperCase(), pageWidth / 2 + 4, y + 2, {
    align: "center",
  });
  y += 6.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const addrLines = doc.splitTextToSize(registry.companyAddress || "", contentWidth - 20);
  doc.text(addrLines, pageWidth / 2 + 4, y, { align: "center" });
  y += addrLines.length * 4 + 3;

  doc.setDrawColor(112, 26, 40);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setDrawColor(197, 154, 63);
  doc.setLineWidth(0.4);
  doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);
  y += 7;

  doc.setFont("times", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("AGREEMENT FOR PLOT CONVEYANCE & REGISTRY RECORD", pageWidth / 2, y, {
    align: "center",
  });
  y += 6;

  // Legal Recital
  doc.setFont("times", "normal");
  doc.setFontSize(9.2);
  doc.setTextColor(30, 41, 59);
  const recital = `THIS AGREEMENT AND PLOT REGISTRY RECORD is made and executed on ${fmtDate(
    registry.registryDate
  )} between ${registry.companyName || "Seller / Developer"} (through Authorized Representative ${
    registry.authorizedRepresentative || "Authorized Signatory"
  }) of the FIRST PART, and ${registry.customerName || "Buyer"} (S/o, W/o ${
    registry.fatherOrHusbandName || "—"
  }) residing at ${registry.permanentAddress || "—"} of the SECOND PART.`;
  const recitalLines = doc.splitTextToSize(recital, contentWidth);
  doc.text(recitalLines, margin, y);
  y += recitalLines.length * 4.3 + 4;

  addKeyValueRow("Registry No", registry.registryNo, "Registry Date", fmtDate(registry.registryDate));
  addKeyValueRow("Status", registry.status, "Document Ref", registry.documentRefNo || "—");
  addKeyValueRow("Booking No", registry.bookingNo || "—", "Sub-Registrar", registry.registrationOffice || "—");

  // 1. Property Details
  addSectionTitle("1. Property & Plot Details");
  addKeyValueRow("Project / Site", registry.siteName, "Plot Number", registry.plotNumber);
  addKeyValueRow("Sector / Block", `${registry.sectorName || "—"} / ${registry.blockName || "—"}`, "Plot Size", registry.plotSize || "—");
  addKeyValueRow("Dimensions", registry.dimension || "—", "Plot Area", `${registry.areaSqFt || 0} ${registry.unit || "Sq/Ft"}`);
  addKeyValueRow("Property Address", registry.propertyAddress || "—", "", "");

  // 2. Buyer Details
  addSectionTitle("2. Customer / Buyer Details");
  addKeyValueRow("Buyer Name", registry.customerName, "Father / Husband", registry.fatherOrHusbandName || "—");
  addKeyValueRow("Mobile No", registry.mobileNo || "—", "Email", registry.email || "—");
  addKeyValueRow("Identity Type", `${registry.identityType || "ID"}: ${registry.identityNumber || "—"}`, "PAN Number", registry.panNumber || "—");
  addKeyValueRow("Permanent Address", registry.permanentAddress || "—", "", "");

  // 3. Seller Details
  addSectionTitle("3. Seller / Developer Details");
  addKeyValueRow("Company Name", registry.companyName || "—", "Auth. Rep.", registry.authorizedRepresentative || "—");
  addKeyValueRow("Designation", registry.representativeDesignation || "—", "RERA Reg. No.", registry.reraRegistrationNo || registry.companyReraNo || "—");
  addKeyValueRow("Signatory Ref", registry.signatoryDetails || "—", "", "");

  // 4. Financial Consideration & Payments
  addSectionTitle("4. Financial Consideration & Payment Summary");
  addKeyValueRow("Total Plot Amt", fmtMoney(registry.totalPlotAmount), "Booking Amount", fmtMoney(registry.bookingAmount));
  addKeyValueRow("Total Paid Amt", fmtMoney(registry.totalPaidAmount), "Outstanding Amt", fmtMoney(registry.outstandingAmount));
  addKeyValueRow("Stamp Duty", fmtMoney(registry.stampDutyAmount), "Registration Fee", fmtMoney(registry.registrationFeeAmount));
  addKeyValueRow("Other Charges", fmtMoney(registry.otherChargesAmount), "", "");

  if (Array.isArray(registry.paymentHistory) && registry.paymentHistory.length > 0) {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Verified Payment Receipts Snapshot:", margin, y);
    y += 5;
    let totalVerified = 0;
    const seen = new Set();
    for (const p of registry.paymentHistory) {
      const key = p?.receiptNo ? String(p.receiptNo).trim().toUpperCase() : null;
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      totalVerified += Number(p.amount) || 0;
      ensureSpace(6);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        `• ${p.receiptNo || "Receipt"} | ${fmtDate(p.paymentDate)} | ${fmtMoney(p.amount)} | ${p.paymentMode || "Cash"} (${p.paymentType || "Payment"})`,
        margin + 2,
        y
      );
      y += 4.3;
    }
    ensureSpace(6);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(`TOTAL VERIFIED PAYMENT: ${fmtMoney(totalVerified)}`, margin + 2, y);
    y += 5;
  }

  // 5. Legal Declarations & RERA Clauses
  addSectionTitle("5. Statutory RERA Disclosures & Legal Clauses");
  addParagraphBlock(`RERA Authority / State: ${registry.reraState || "Configurable"}`, registry.legalDeclarations);
  addParagraphBlock("RERA Terms & Conditions", registry.reraTermsAndConditions);
  addParagraphBlock("Seller / Developer Responsibilities", registry.sellerResponsibilities);
  addParagraphBlock("Buyer Responsibilities", registry.buyerResponsibilities);
  addParagraphBlock("Possession & Handover Conditions", registry.possessionConditions);
  addParagraphBlock("Cancellation & Dispute Resolution", registry.disputeResolutionClauses);

  // 6. Witnesses & Supporting Docs
  addSectionTitle("6. Witnesses & Supporting Documents");
  if (Array.isArray(registry.witnesses) && registry.witnesses.length > 0) {
    registry.witnesses.forEach((w, idx) => {
      if (w?.name) {
        addKeyValueRow(
          `Witness ${idx + 1}`,
          `${w.name} (S/o, W/o: ${w.fatherOrHusbandName || "—"})`,
          "Mobile / ID",
          `${w.mobileNo || "—"} | ${w.idNumber || "—"}`
        );
      }
    });
  } else {
    addKeyValueRow("Witnesses", "As per physical deed execution", "", "");
  }

  // 7. Signatures
  ensureSpace(32);
  y += 8;
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, y, margin + 55, y);
  doc.line(pageWidth - margin - 55, y, pageWidth - margin, y);
  y += 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Signature of Buyer / Customer", margin, y);
  doc.text("Authorized Signatory (Seller/Developer)", pageWidth - margin - 55, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(registry.customerName || "", margin, y);
  doc.text(registry.authorizedRepresentative || registry.companyName || "", pageWidth - margin - 55, y);

  // Footer page numbers on all pages
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Registry No: ${registry.registryNo}  |  Generated: ${fmtDate(new Date())}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: "right",
    });
  }

  doc.save(`${registry.registryNo || "Plot_Registry"}.pdf`);
}

/**
 * Generates and downloads an editable Word (.docx) document for a Plot Registry record.
 */
export async function exportRegistryToWord(registry) {
  const makeCell = (text, bold = false, shaded = false) =>
    new TableCell({
      shading: shaded ? { fill: "F1F5F9" } : undefined,
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [
        new Paragraph({
          children: [
            new TextRun({
              text: String(text || "—"),
              bold,
              size: 19,
              font: "Calibri",
            }),
          ],
        }),
      ],
    });

  const makeKVTable = (rows) =>
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        left: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        right: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
        insideVertical: { style: BorderStyle.SINGLE, size: 4, color: "E2E8F0" },
      },
      rows: rows.map(
        ([k1, v1, k2, v2]) =>
          new TableRow({
            children: [
              makeCell(k1, true, true),
              makeCell(v1, false, false),
              makeCell(k2, true, true),
              makeCell(v2, false, false),
            ],
          })
      ),
    });

  const makeSectionHeading = (title) =>
    new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 260, after: 100 },
      children: [
        new TextRun({
          text: title,
          bold: true,
          color: "701A28",
          size: 24,
          font: "Calibri",
        }),
      ],
    });

  const makeClauseParagraphs = (heading, body) => {
    if (!body) return [];
    const lines = String(body).split("\n").filter(Boolean);
    return [
      new Paragraph({
        spacing: { before: 140, after: 60 },
        children: [
          new TextRun({
            text: heading,
            bold: true,
            size: 20,
            color: "1E293B",
            font: "Calibri",
          }),
        ],
      }),
      ...lines.map(
        (line) =>
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: line,
                size: 19,
                font: "Calibri",
              }),
            ],
          })
      ),
    ];
  };

  const doc = new Document({
    sections: [
      {
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${registry.companyName || "Plot Registry"} | Reg No: ${registry.registryNo}`,
                    size: 16,
                    color: "64748B",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: "Page ", size: 16, color: "64748B" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: "64748B" }),
                  new TextRun({ text: " of ", size: 16, color: "64748B" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: "64748B" }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: registry.companyName || "Developer / Seller",
                bold: true,
                size: 30,
                color: "701A28",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: registry.companyAddress || "",
                size: 18,
                color: "475569",
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 80, after: 140 },
            children: [
              new TextRun({
                text: "AGREEMENT FOR PLOT CONVEYANCE & REGISTRY RECORD",
                bold: true,
                size: 26,
                underline: {},
                font: "Georgia",
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `THIS AGREEMENT AND PLOT REGISTRY RECORD is made and executed on ${fmtDate(
                  registry.registryDate
                )} between ${
                  registry.companyName || "Seller / Developer"
                } (through Authorized Representative ${
                  registry.authorizedRepresentative || "Authorized Signatory"
                }) of the FIRST PART, and ${registry.customerName || "Buyer"} (S/o, W/o ${
                  registry.fatherOrHusbandName || "—"
                }) residing at ${
                  registry.permanentAddress || "—"
                } of the SECOND PART.`,
                size: 20,
                font: "Georgia",
              }),
            ],
          }),
          makeKVTable([
            ["Registry No", registry.registryNo, "Registry Date", fmtDate(registry.registryDate)],
            ["Status", registry.status, "Document Ref No", registry.documentRefNo || "—"],
            ["Booking No", registry.bookingNo || "—", "Sub-Registrar Office", registry.registrationOffice || "—"],
          ]),

          makeSectionHeading("1. Property & Plot Details"),
          makeKVTable([
            ["Project / Site", registry.siteName, "Plot Number", registry.plotNumber],
            ["Sector / Block", `${registry.sectorName || "—"} / ${registry.blockName || "—"}`, "Plot Size", registry.plotSize || "—"],
            ["Dimensions", registry.dimension || "—", "Plot Area", `${registry.areaSqFt || 0} ${registry.unit || "Sq/Ft"}`],
            ["Property Address", registry.propertyAddress || "—", "RERA Reg No", registry.reraRegistrationNo || "—"],
          ]),

          makeSectionHeading("2. Customer / Buyer Details"),
          makeKVTable([
            ["Buyer Name", registry.customerName, "Father / Husband", registry.fatherOrHusbandName || "—"],
            ["Mobile Number", registry.mobileNo || "—", "Email", registry.email || "—"],
            ["Identity", `${registry.identityType || "ID"}: ${registry.identityNumber || "—"}`, "PAN Number", registry.panNumber || "—"],
            ["Permanent Address", registry.permanentAddress || "—", "Customer Code", registry.customerCode || "—"],
          ]),

          makeSectionHeading("3. Seller / Developer Details"),
          makeKVTable([
            ["Company Name", registry.companyName || "—", "Authorized Rep.", registry.authorizedRepresentative || "—"],
            ["Designation", registry.representativeDesignation || "—", "Signatory Details", registry.signatoryDetails || "—"],
          ]),

          makeSectionHeading("4. Financial Consideration & Payment Details"),
          makeKVTable([
            ["Total Plot Amount", fmtMoney(registry.totalPlotAmount), "Booking Amount", fmtMoney(registry.bookingAmount)],
            ["Total Paid Amount", fmtMoney(registry.totalPaidAmount), "Outstanding Amount", fmtMoney(registry.outstandingAmount)],
            ["Stamp Duty", fmtMoney(registry.stampDutyAmount), "Registration Fee", fmtMoney(registry.registrationFeeAmount)],
            ["Other Charges", fmtMoney(registry.otherChargesAmount), "Payment Summary", registry.paymentSummaryText || "As per ledger"],
          ]),

          makeSectionHeading("5. Statutory RERA Disclosures & Legal Terms"),
          ...makeClauseParagraphs(`State RERA Authority: ${registry.reraState || "Configurable"}`, registry.legalDeclarations),
          ...makeClauseParagraphs("RERA Terms & Conditions", registry.reraTermsAndConditions),
          ...makeClauseParagraphs("Seller / Developer Responsibilities", registry.sellerResponsibilities),
          ...makeClauseParagraphs("Buyer Responsibilities", registry.buyerResponsibilities),
          ...makeClauseParagraphs("Possession & Handover Conditions", registry.possessionConditions),
          ...makeClauseParagraphs("Cancellation & Dispute Resolution", registry.disputeResolutionClauses),

          makeSectionHeading("6. Witnesses & Execution Signatures"),
          makeKVTable(
            (Array.isArray(registry.witnesses) && registry.witnesses.length > 0
              ? registry.witnesses
              : [{ name: "Witness 1", mobileNo: "—" }, { name: "Witness 2", mobileNo: "—" }]
            ).map((w, idx) => [
              `Witness ${idx + 1} Name`,
              w.name || "—",
              "Mobile / ID",
              `${w.mobileNo || "—"} | ${w.idNumber || "—"}`,
            ])
          ),

          new Paragraph({
            spacing: { before: 400, after: 80 },
            children: [
              new TextRun({
                text: "Buyer Signature: ________________________          Authorized Signatory (Seller): ________________________",
                bold: true,
                size: 20,
                font: "Calibri",
              }),
            ],
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `(${registry.customerName || "Buyer"})                                                  (${registry.authorizedRepresentative || registry.companyName || "Seller"})`,
                size: 18,
                color: "475569",
                font: "Calibri",
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${registry.registryNo || "Plot_Registry"}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
