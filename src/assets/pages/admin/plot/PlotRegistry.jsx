import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FileText,
  Save,
  RotateCcw,
  Eye,
  Edit2,
  FileDown,
  ShieldCheck,
  Building2,
  User,
  DollarSign,
  Users,
  X,
  Settings,
} from "lucide-react";
import api from "../../../../services/api";
import { canPerform } from "../../../../utils/officePermissions";
import RegistryDocumentPreview from "./RegistryDocumentPreview";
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

const DEFAULT_SUPPORTING_DOCS = [
  { docName: "Allotment / Booking Letter", docRef: "", submitted: false },
  { docName: "Payment Receipts & Ledger", docRef: "", submitted: false },
  { docName: "Buyer Aadhaar / Identity Proof", docRef: "", submitted: false },
  { docName: "Buyer PAN Card", docRef: "", submitted: false },
  { docName: "No Dues Certificate (NDC)", docRef: "", submitted: false },
];

const EMPTY_WITNESSES = [
  { name: "", fatherOrHusbandName: "", mobileNo: "", address: "", idNumber: "" },
  { name: "", fatherOrHusbandName: "", mobileNo: "", address: "", idNumber: "" },
];

export default function PlotRegistry({ listOnly = false }) {
  // ── Lookup State (Card 1: Find Plot for Registry) ─────────────────────────
  const [site, setSite] = useState("");
  const [sector, setSector] = useState("");
  const [block, setBlock] = useState("");
  const [plotNumber, setPlotNumber] = useState("");

  const [siteOptions, setSiteOptions] = useState([]);
  const [sectorOptions, setSectorOptions] = useState([]);
  const [blockOptions, setBlockOptions] = useState([]);

  const [searching, setSearching] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);

  // ── Registry Form State ───────────────────────────────────────────────────
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    registryNo: "",
    registryDate: new Date().toISOString().slice(0, 10),
    status: "Registered",
    documentRefNo: "",
    registrationOffice: "",

    plotId: "",
    bookingId: "",
    bookingNo: "",
    siteName: "",
    sectorName: "",
    blockName: "",
    plotNumber: "",
    plotSize: "",
    dimension: "",
    areaSqFt: 0,
    unit: "Sq/Ft",
    propertyAddress: "",

    customerId: "",
    customerCode: "",
    customerName: "",
    fatherOrHusbandName: "",
    mobileNo: "",
    email: "",
    permanentAddress: "",
    identityType: "Aadhaar",
    identityNumber: "",
    panNumber: "",

    companyName: "",
    authorizedRepresentative: "",
    representativeDesignation: "",
    companyAddress: "",
    companyReraNo: "",
    signatoryDetails: "",

    totalPlotAmount: 0,
    bookingAmount: 0,
    totalPaidAmount: 0,
    outstandingAmount: 0,
    stampDutyAmount: 0,
    registrationFeeAmount: 0,
    otherChargesAmount: 0,
    paymentSummaryText: "",
    paymentHistory: [],

    witnesses: EMPTY_WITNESSES,
    supportingDocuments: DEFAULT_SUPPORTING_DOCS,
    remarks: "",

    reraState: "",
    reraRegistrationNo: "",
    legalDeclarations: "",
    reraTermsAndConditions: "",
    buyerResponsibilities: "",
    sellerResponsibilities: "",
    possessionConditions: "",
    disputeResolutionClauses: "",
  });

  // ── Registry Directory Table State ────────────────────────────────────────
  const [registries, setRegistries] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [listStatus, setListStatus] = useState("all");

  // ── Preview & Template Modal State ────────────────────────────────────────
  const [previewRegistry, setPreviewRegistry] = useState(null);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateForm, setTemplateForm] = useState(null);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // ── Fetch Filter Metadata & Registry List ─────────────────────────────────
  const fetchLocationMeta = useCallback(async (selectedSite = "", selectedSector = "") => {
    try {
      const res = await api.get("/plots/filters-meta", {
        params: { site: selectedSite, sector: selectedSector },
      });
      if (res.data?.filtersMeta) {
        const m = res.data.filtersMeta;
        setSiteOptions(m.sites || []);
        setSectorOptions(m.sectors || []);
        setBlockOptions(m.blocks || []);
      }
    } catch (err) {
      console.error("Failed to fetch location meta:", err);
    }
  }, []);

  const fetchRegistries = useCallback(async () => {
    setListLoading(true);
    try {
      const res = await api.get("/plot-registries", {
        params: {
          search: listSearch.trim(),
          status: listStatus,
          limit: 50,
        },
      });
      if (res.data?.success) {
        setRegistries(res.data.registries || []);
      } else {
        setRegistries([]);
      }
    } catch (err) {
      console.error("Failed to fetch registries:", err);
    } finally {
      setListLoading(false);
    }
  }, [listSearch, listStatus]);

  useEffect(() => {
    if (!listOnly) fetchLocationMeta();
    fetchRegistries();
  }, [listOnly, fetchLocationMeta, fetchRegistries]);

  // ── Location Dropdown Handlers ────────────────────────────────────────────
  const handleSiteChange = (e) => {
    const val = e.target.value;
    setSite(val);
    setSector("");
    setBlock("");
    setNotFoundError(false);
    fetchLocationMeta(val, "");
  };

  const handleSectorChange = (e) => {
    const val = e.target.value;
    setSector(val);
    setBlock("");
    setNotFoundError(false);
    fetchLocationMeta(site, val);
  };

  // ── Find Plot for Registry (Search Button) ────────────────────────────────
  const handleSearchPlot = async (e) => {
    e.preventDefault();
    if (!site.trim() || !plotNumber.trim()) {
      showToast("error", "Please select a Site and enter Plot Number.");
      return;
    }

    setSearching(true);
    setNotFoundError(false);
    try {
      const res = await api.get("/plot-registries/lookup", {
        params: {
          site: site.trim(),
          sector: sector.trim(),
          block: block.trim(),
          plotNumber: plotNumber.trim(),
        },
      });

      if (!res.data?.success || !res.data.plot) {
        setNotFoundError(true);
        setShowForm(false);
        return;
      }

      const { existingRegistry, plot, booking, customer, financials, template } = res.data;

      if (existingRegistry) {
        // Load existing registry into edit mode cleanly
        loadRegistryIntoForm(existingRegistry);
        showToast(
          "success",
          `Existing registry ${existingRegistry.registryNo} loaded for editing.`
        );
      } else {
        setEditingId(null);
        setFormData({
          registryNo: "",
          registryDate: new Date().toISOString().slice(0, 10),
          status: "Registered",
          documentRefNo: "",
          registrationOffice: "",

          plotId: plot.id,
          bookingId: booking?.id || "",
          bookingNo: booking?.bookingNo || "",
          siteName: plot.siteName,
          sectorName: plot.sectorName || "",
          blockName: plot.blockName || "",
          plotNumber: plot.plotNumber,
          plotSize: plot.plotSize || "",
          dimension: plot.dimension || "",
          areaSqFt: plot.areaSqFt || 0,
          unit: plot.unit || "Sq/Ft",
          propertyAddress: plot.propertyAddress || "",

          customerId: customer?.id || "",
          customerCode: customer?.customerCode || "",
          customerName: customer?.customerName || "",
          fatherOrHusbandName: customer?.fatherOrHusbandName || "",
          mobileNo: customer?.mobileNo || "",
          email: customer?.email || "",
          permanentAddress: customer?.permanentAddress || "",
          identityType: "Aadhaar",
          identityNumber: "",
          panNumber: customer?.panNumber || "",

          companyName: template?.companyName || "",
          authorizedRepresentative: template?.authorizedRepresentative || "",
          representativeDesignation: template?.representativeDesignation || "",
          companyAddress: template?.companyAddress || "",
          companyReraNo: template?.reraRegistrationNo || "",
          signatoryDetails: template?.signatoryDetails || "",

          totalPlotAmount: financials?.totalPlotAmount || 0,
          bookingAmount: financials?.bookingAmount || 0,
          totalPaidAmount: financials?.totalPaidAmount || 0,
          outstandingAmount: financials?.outstandingAmount || 0,
          stampDutyAmount: 0,
          registrationFeeAmount: 0,
          otherChargesAmount: 0,
          paymentSummaryText: booking?.paymentPlan || "",
          paymentHistory: financials?.paymentHistory || [],

          witnesses: EMPTY_WITNESSES.map((w) => ({ ...w })),
          supportingDocuments: DEFAULT_SUPPORTING_DOCS.map((d) => ({ ...d })),
          remarks: "",

          reraState: template?.reraState || "",
          reraRegistrationNo: template?.reraRegistrationNo || "",
          legalDeclarations: template?.legalDeclarations || "",
          reraTermsAndConditions: template?.reraTermsAndConditions || "",
          buyerResponsibilities: template?.buyerResponsibilities || "",
          sellerResponsibilities: template?.sellerResponsibilities || "",
          possessionConditions: template?.possessionConditions || "",
          disputeResolutionClauses: template?.disputeResolutionClauses || "",
        });
        setShowForm(true);
      }
    } catch (err) {
      setNotFoundError(true);
      setShowForm(false);
    } finally {
      setSearching(false);
    }
  };

  const loadRegistryIntoForm = (reg) => {
    setEditingId(reg.id || reg._id);
    setFormData({
      registryNo: reg.registryNo || "",
      registryDate: reg.registryDate
        ? new Date(reg.registryDate).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10),
      status: reg.status || "Registered",
      documentRefNo: reg.documentRefNo || "",
      registrationOffice: reg.registrationOffice || "",

      plotId: reg.plotId || "",
      bookingId: reg.bookingId || "",
      bookingNo: reg.bookingNo || "",
      siteName: reg.siteName || "",
      sectorName: reg.sectorName || "",
      blockName: reg.blockName || "",
      plotNumber: reg.plotNumber || "",
      plotSize: reg.plotSize || "",
      dimension: reg.dimension || "",
      areaSqFt: reg.areaSqFt || 0,
      unit: reg.unit || "Sq/Ft",
      propertyAddress: reg.propertyAddress || "",

      customerId: reg.customerId || "",
      customerCode: reg.customerCode || "",
      customerName: reg.customerName || "",
      fatherOrHusbandName: reg.fatherOrHusbandName || "",
      mobileNo: reg.mobileNo || "",
      email: reg.email || "",
      permanentAddress: reg.permanentAddress || "",
      identityType: reg.identityType || "Aadhaar",
      identityNumber: reg.identityNumber || "",
      panNumber: reg.panNumber || "",

      companyName: reg.companyName || "",
      authorizedRepresentative: reg.authorizedRepresentative || "",
      representativeDesignation: reg.representativeDesignation || "",
      companyAddress: reg.companyAddress || "",
      companyReraNo: reg.companyReraNo || "",
      signatoryDetails: reg.signatoryDetails || "",

      totalPlotAmount: reg.totalPlotAmount || 0,
      bookingAmount: reg.bookingAmount || 0,
      totalPaidAmount: reg.totalPaidAmount || 0,
      outstandingAmount: reg.outstandingAmount || 0,
      stampDutyAmount: reg.stampDutyAmount || 0,
      registrationFeeAmount: reg.registrationFeeAmount || 0,
      otherChargesAmount: reg.otherChargesAmount || 0,
      paymentSummaryText: reg.paymentSummaryText || "",
      paymentHistory: reg.paymentHistory || [],

      witnesses:
        Array.isArray(reg.witnesses) && reg.witnesses.length > 0
          ? reg.witnesses
          : EMPTY_WITNESSES.map((w) => ({ ...w })),
      supportingDocuments:
        Array.isArray(reg.supportingDocuments) && reg.supportingDocuments.length > 0
          ? reg.supportingDocuments
          : DEFAULT_SUPPORTING_DOCS.map((d) => ({ ...d })),
      remarks: reg.remarks || "",

      reraState: reg.reraState || "",
      reraRegistrationNo: reg.reraRegistrationNo || "",
      legalDeclarations: reg.legalDeclarations || "",
      reraTermsAndConditions: reg.reraTermsAndConditions || "",
      buyerResponsibilities: reg.buyerResponsibilities || "",
      sellerResponsibilities: reg.sellerResponsibilities || "",
      possessionConditions: reg.possessionConditions || "",
      disputeResolutionClauses: reg.disputeResolutionClauses || "",
    });
    setShowForm(true);
    window.scrollTo({ top: 180, behavior: "smooth" });
  };

  // ── Form Field Helpers ────────────────────────────────────────────────────
  const updateField = (field, val) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: val };
      if (field === "totalPlotAmount" || field === "totalPaidAmount") {
        next.outstandingAmount = Math.max(
          0,
          Number(next.totalPlotAmount || 0) - Number(next.totalPaidAmount || 0)
        );
      }
      return next;
    });
  };

  const updateWitness = (idx, field, val) => {
    setFormData((prev) => {
      const copy = [...prev.witnesses];
      copy[idx] = { ...copy[idx], [field]: val };
      return { ...prev, witnesses: copy };
    });
  };

  const updateSupportingDoc = (idx, field, val) => {
    setFormData((prev) => {
      const copy = [...prev.supportingDocuments];
      copy[idx] = { ...copy[idx], [field]: val };
      return { ...prev, supportingDocuments: copy };
    });
  };

  // ── Save Registry (Create or Update) ──────────────────────────────────────
  const handleSaveRegistry = async (e) => {
    e.preventDefault();
    if (!formData.customerName.trim()) {
      showToast("error", "Customer / Buyer Name is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        plotId: formData.plotId || undefined,
        bookingId: formData.bookingId || undefined,
        customerId: formData.customerId || undefined,
      };

      const res = editingId
        ? await api.put(`/plot-registries/${editingId}`, payload)
        : await api.post("/plot-registries", payload);

      if (res.data?.success) {
        showToast("success", res.data.message || "Plot Registry saved in MongoDB.");
        const saved = res.data.registry;
        setEditingId(saved.id || saved._id);
        setFormData((prev) => ({ ...prev, registryNo: saved.registryNo }));
        fetchRegistries();
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to save registry record.");
    } finally {
      setSaving(false);
    }
  };

  // ── Manage RERA & Legal Template Modal ────────────────────────────────────
  const openTemplateModal = async () => {
    try {
      const res = await api.get("/plot-registries/template");
      if (res.data?.template) {
        setTemplateForm(res.data.template);
        setShowTemplateModal(true);
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to load RERA template.");
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    setSavingTemplate(true);
    try {
      const res = await api.put("/plot-registries/template", templateForm);
      if (res.data?.success) {
        showToast("success", "Default RERA & Legal Template updated in MongoDB.");
        setShowTemplateModal(false);
      }
    } catch (err) {
      showToast("error", err.response?.data?.message || "Failed to save template.");
    } finally {
      setSavingTemplate(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6 font-sans">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-xl text-white font-medium text-sm ${
            toast.type === "success" ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* ── Page Header ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e293b] tracking-tight">
          {listOnly ? "Plot Registry List" : "Plot Registry Management"}
        </h1>
        {canPerform("editRegistryTemplate") && (
        <button
          type="button"
          onClick={openTemplateModal}
          className="self-start sm:self-auto inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 px-4 py-2 rounded-lg shadow-sm transition"
        >
          <Settings className="w-4 h-4 text-[#701a28]" />
          <span>Manage RERA & Legal Template</span>
        </button>
        )}
      </div>

      {/* ── CARD 1: Find Plot for Registry (Matching Reference Image) ────────── */}
      {!listOnly && (
        <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
          <div className="bg-[#701a28] px-6 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-white font-semibold text-base sm:text-lg">
              <Search className="w-5 h-5 text-white/90" />
              <span>Find Plot for Registry</span>
            </div>
          </div>

          <form onSubmit={handleSearchPlot} className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Site <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={site}
                  onChange={handleSiteChange}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
                >
                  <option value="">Select Site</option>
                  {siteOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Sector <span className="text-red-500">*</span>
                </label>
                <select
                  value={sector}
                  onChange={handleSectorChange}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
                >
                  <option value="">
                    {sectorOptions.length === 0 && site ? "No Sector" : "Select Sector"}
                  </option>
                  {sectorOptions.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Block <span className="text-red-500">*</span>
                </label>
                <select
                  value={block}
                  onChange={(e) => {
                    setBlock(e.target.value);
                    setNotFoundError(false);
                  }}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white text-slate-700"
                >
                  <option value="">
                    {blockOptions.length === 0 && site ? "No Block" : "Select Block"}
                  </option>
                  {blockOptions.map((blk) => (
                    <option key={blk} value={blk}>
                      {blk}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Plot Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter Plot No"
                  value={plotNumber}
                  onChange={(e) => {
                    setPlotNumber(e.target.value);
                    setNotFoundError(false);
                  }}
                  className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#701a28]/30 focus:border-[#701a28] bg-white"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3 items-start">
              <button
                type="submit"
                disabled={searching}
                className="bg-[#701a28] hover:bg-[#5a1520] text-white font-medium text-xs sm:text-sm px-8 py-2.5 rounded-lg flex items-center gap-2 transition shadow-md active:scale-95 disabled:opacity-60"
              >
                {searching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>Search</span>
              </button>

              {notFoundError && (
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600 pt-1">
                  <AlertCircle className="w-4 h-4 text-slate-700 shrink-0" />
                  <span>No record found !</span>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* ── REGISTRY CREATION / EDITING FORM ─────────────────────────────────── */}
      {showForm && (
        <form onSubmit={handleSaveRegistry} className="space-y-6">
          <div className="bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden">
            <div className="bg-[#c59a3f] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-2.5 font-bold text-base">
                <FileText className="w-5 h-5" />
                <span>
                  {editingId
                    ? `Edit Plot Registry (${formData.registryNo})`
                    : `New Plot Registry — ${formData.siteName} / Plot #${formData.plotNumber}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewRegistry(formData)}
                  className="px-3.5 py-1.5 bg-white text-[#701a28] font-bold text-xs rounded-lg flex items-center gap-1.5 hover:bg-slate-100 transition"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview A4 Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="p-1.5 bg-black/15 hover:bg-black/25 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-8 text-xs">
              {/* Section 1: Property Details */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <span>1. Property & Registry Details</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registry Number (Auto if blank)
                    </label>
                    <input
                      type="text"
                      placeholder="Auto-generated REG-..."
                      value={formData.registryNo}
                      onChange={(e) => updateField("registryNo", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registry Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.registryDate}
                      onChange={(e) => updateField("registryDate", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Status *</label>
                    <select
                      value={formData.status}
                      onChange={(e) => updateField("status", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Verified">Verified</option>
                      <option value="Registered">Registered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Booking Number
                    </label>
                    <input
                      type="text"
                      value={formData.bookingNo}
                      onChange={(e) => updateField("bookingNo", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Project / Site Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formData.siteName}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Plot Number</label>
                    <input
                      type="text"
                      readOnly
                      value={formData.plotNumber}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 font-bold text-[#701a28]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Plot Size & Dimensions
                    </label>
                    <input
                      type="text"
                      value={formData.dimension || formData.plotSize}
                      onChange={(e) => updateField("dimension", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Plot Area ({formData.unit})
                    </label>
                    <input
                      type="number"
                      value={formData.areaSqFt}
                      onChange={(e) => updateField("areaSqFt", Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Document Ref / Deed No
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. DEED-2026-441"
                      value={formData.documentRefNo}
                      onChange={(e) => updateField("documentRefNo", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Sub-Registrar Office
                    </label>
                    <input
                      type="text"
                      placeholder="Tehsil / District"
                      value={formData.registrationOffice}
                      onChange={(e) => updateField("registrationOffice", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Property Address
                    </label>
                    <input
                      type="text"
                      value={formData.propertyAddress}
                      onChange={(e) => updateField("propertyAddress", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Customer / Buyer Details */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <User className="w-4 h-4" />
                  <span>2. Customer / Buyer Details</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Customer Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.customerName}
                      onChange={(e) => updateField("customerName", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Father / Husband Name
                    </label>
                    <input
                      type="text"
                      value={formData.fatherOrHusbandName}
                      onChange={(e) => updateField("fatherOrHusbandName", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={formData.mobileNo}
                      onChange={(e) => updateField("mobileNo", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Identity Type
                    </label>
                    <select
                      value={formData.identityType}
                      onChange={(e) => updateField("identityType", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Aadhaar">Aadhaar Card</option>
                      <option value="PAN">PAN Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Voter ID">Voter ID</option>
                      <option value="Other">Other Govt ID</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Identity Number
                    </label>
                    <input
                      type="text"
                      placeholder="Govt ID Number"
                      value={formData.identityNumber}
                      onChange={(e) => updateField("identityNumber", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">PAN Number</label>
                    <input
                      type="text"
                      value={formData.panNumber}
                      onChange={(e) => updateField("panNumber", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Permanent Address
                    </label>
                    <input
                      type="text"
                      value={formData.permanentAddress}
                      onChange={(e) => updateField("permanentAddress", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Seller / Developer Details */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <span>3. Seller / Developer Details</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Company / Developer Name
                    </label>
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => updateField("companyName", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Authorized Representative
                    </label>
                    <input
                      type="text"
                      value={formData.authorizedRepresentative}
                      onChange={(e) => updateField("authorizedRepresentative", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Representative Designation
                    </label>
                    <input
                      type="text"
                      value={formData.representativeDesignation}
                      onChange={(e) => updateField("representativeDesignation", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Company Address
                    </label>
                    <input
                      type="text"
                      value={formData.companyAddress}
                      onChange={(e) => updateField("companyAddress", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Authorized Signatory Details
                    </label>
                    <input
                      type="text"
                      value={formData.signatoryDetails}
                      onChange={(e) => updateField("signatoryDetails", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Financial Details */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  <span>4. Financial Consideration & Charges</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Total Plot Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.totalPlotAmount}
                      onChange={(e) => updateField("totalPlotAmount", Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Booking Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.bookingAmount}
                      onChange={(e) => updateField("bookingAmount", Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Total Paid Amount (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.totalPaidAmount}
                      onChange={(e) => updateField("totalPaidAmount", Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold text-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Outstanding Amount (₹)
                    </label>
                    <input
                      type="number"
                      readOnly
                      value={formData.outstandingAmount}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 font-bold text-red-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Stamp Duty (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.stampDutyAmount}
                      onChange={(e) => updateField("stampDutyAmount", Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Registration Fee (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.registrationFeeAmount}
                      onChange={(e) =>
                        updateField("registrationFeeAmount", Number(e.target.value) || 0)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Other Charges / Taxes (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.otherChargesAmount}
                      onChange={(e) =>
                        updateField("otherChargesAmount", Number(e.target.value) || 0)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Payment Details Note
                    </label>
                    <input
                      type="text"
                      value={formData.paymentSummaryText}
                      onChange={(e) => updateField("paymentSummaryText", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 5: Witnesses & Supporting Documents */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  <span>5. Witnesses & Supporting Documents</span>
                </h3>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {formData.witnesses.map((w, idx) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <div className="font-bold text-slate-800">Witness {idx + 1}</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          placeholder="Full Name"
                          value={w.name}
                          onChange={(e) => updateWitness(idx, "name", e.target.value)}
                          className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Father / Husband Name"
                          value={w.fatherOrHusbandName}
                          onChange={(e) =>
                            updateWitness(idx, "fatherOrHusbandName", e.target.value)
                          }
                          className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Mobile No"
                          value={w.mobileNo}
                          onChange={(e) => updateWitness(idx, "mobileNo", e.target.value)}
                          className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          placeholder="ID / Aadhaar No"
                          value={w.idNumber}
                          onChange={(e) => updateWitness(idx, "idNumber", e.target.value)}
                          className="px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          placeholder="Address"
                          value={w.address}
                          onChange={(e) => updateWitness(idx, "address", e.target.value)}
                          className="col-span-2 px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Supporting Docs Checklist */}
                <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="font-bold text-slate-800 mb-2">Supporting Documents</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {formData.supportingDocuments.map((d, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={!!d.submitted}
                          onChange={(e) =>
                            updateSupportingDoc(idx, "submitted", e.target.checked)
                          }
                        />
                        <span className="font-medium flex-1 truncate">{d.docName}</span>
                        <input
                          type="text"
                          placeholder="Ref #"
                          value={d.docRef}
                          onChange={(e) => updateSupportingDoc(idx, "docRef", e.target.value)}
                          className="w-20 px-2 py-1 border border-slate-200 rounded text-[11px]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section 6: RERA & Legal Disclosures */}
              <div>
                <h3 className="text-sm font-bold text-[#701a28] border-b border-slate-200 pb-2 mb-4 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>6. RERA Statutory Disclosures & Contractual Clauses</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Applicable State RERA Authority
                    </label>
                    <input
                      type="text"
                      value={formData.reraState}
                      onChange={(e) => updateField("reraState", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      RERA Project Registration No
                    </label>
                    <input
                      type="text"
                      value={formData.reraRegistrationNo}
                      onChange={(e) => updateField("reraRegistrationNo", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Statutory Legal Declarations (Placeholder / Legal Review)
                    </label>
                    <textarea
                      rows="3"
                      value={formData.legalDeclarations}
                      onChange={(e) => updateField("legalDeclarations", e.target.value)}
                      className="w-full px-3 py-2 border border-amber-300 bg-amber-50/30 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      State RERA Terms & Conditions (Configurable)
                    </label>
                    <textarea
                      rows="3"
                      value={formData.reraTermsAndConditions}
                      onChange={(e) => updateField("reraTermsAndConditions", e.target.value)}
                      className="w-full px-3 py-2 border border-amber-300 bg-amber-50/30 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Seller / Developer Responsibilities
                    </label>
                    <textarea
                      rows="2"
                      value={formData.sellerResponsibilities}
                      onChange={(e) => updateField("sellerResponsibilities", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Buyer Responsibilities
                    </label>
                    <textarea
                      rows="2"
                      value={formData.buyerResponsibilities}
                      onChange={(e) => updateField("buyerResponsibilities", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Possession & Handover Conditions
                    </label>
                    <textarea
                      rows="2"
                      value={formData.possessionConditions}
                      onChange={(e) => updateField("possessionConditions", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Cancellation & Dispute Resolution
                    </label>
                    <textarea
                      rows="2"
                      value={formData.disputeResolutionClauses}
                      onChange={(e) => updateField("disputeResolutionClauses", e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Remarks</label>
                  <input
                    type="text"
                    placeholder="Additional registry notes..."
                    value={formData.remarks}
                    onChange={(e) => updateField("remarks", e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Save / Preview Actions */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewRegistry(formData)}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-semibold rounded-lg flex items-center gap-2 transition"
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview A4 Document</span>
                </button>
                {canPerform("saveRegistry") && (
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#701a28] hover:bg-[#5a1520] text-white font-semibold rounded-lg flex items-center gap-2 transition shadow-md disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{editingId ? "Update Registry Record" : "Save Registry Record"}</span>
                </button>
                )}
                {!(canPerform("saveRegistry")) && (
                  <p className="text-xs font-semibold text-slate-500">You can view registries but cannot save them. The System Administrator can grant the Create / Update Registry permission.</p>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ── REGISTRY RECORDS DIRECTORY ───────────────────────────────────────── */}
      <div className="bg-white rounded-xl shadow-md border border-slate-200/80 overflow-hidden">
        <div className="bg-[#c59a3f] px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2 font-bold text-base">
            <FileText className="w-5 h-5" />
            <span>Saved Plot Registry Records</span>
          </div>
          <button
            type="button"
            onClick={fetchRegistries}
            disabled={listLoading}
            className="text-xs bg-black/15 hover:bg-black/25 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition"
          >
            {listLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2 flex-wrap">
            {["all", "Registered", "Verified", "Draft", "Cancelled"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setListStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  listStatus === st
                    ? "bg-[#701a28] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                }`}
              >
                {st === "all" ? "All Registries" : st}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search registry, plot, buyer..."
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 min-w-[950px]">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Registry No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Plot Details</th>
                <th className="px-4 py-3">Buyer / Customer</th>
                <th className="px-4 py-3">Total / Paid</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listLoading ? (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-[#701a28]" />
                    Loading registries...
                  </td>
                </tr>
              ) : registries.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-4 py-8 text-center text-slate-500 font-medium">
                    No registry records found in MongoDB.
                  </td>
                </tr>
              ) : (
                registries.map((r) => (
                  <tr key={r.id || r._id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3.5 font-bold text-[#701a28] font-mono">
                      {r.registryNo}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {fmtDate(r.registryDate)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {r.siteName} — Plot #{r.plotNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {r.sectorName || "—"} / {r.blockName || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{r.customerName}</div>
                      <div className="text-[11px] text-slate-500">{r.mobileNo || "—"}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold">{fmtMoney(r.totalPlotAmount)}</div>
                      <div className="text-[11px] text-emerald-700 font-semibold">
                        Paid: {fmtMoney(r.totalPaidAmount)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          r.status === "Registered"
                            ? "bg-emerald-100 text-emerald-800"
                            : r.status === "Verified"
                            ? "bg-blue-100 text-blue-800"
                            : r.status === "Draft"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewRegistry(r)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportRegistryToPDF(r)}
                          className="px-2.5 py-1 bg-[#701a28] hover:bg-[#5a1520] text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <FileDown className="w-3 h-3" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportRegistryToWord(r)}
                          className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <FileDown className="w-3 h-3" />
                          <span>Word</span>
                        </button>
                        {canPerform("saveRegistry") && (
                        <button
                          type="button"
                          onClick={() => loadRegistryIntoForm(r)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── MODAL: A4 Registry Document Preview ──────────────────────────────── */}
      {previewRegistry && (
        <RegistryDocumentPreview
          registry={previewRegistry}
          onClose={() => setPreviewRegistry(null)}
        />
      )}

      {/* ── MODAL: Manage RERA & Legal Template ──────────────────────────────── */}
      {showTemplateModal && templateForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl overflow-hidden my-8">
            <div className="bg-[#701a28] px-6 py-4 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" />
                <h3 className="font-bold text-base">
                  Manage Default RERA & Company Registry Template
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplateModal(false)}
                className="text-white/80 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleSaveTemplate}
              className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={templateForm.companyName || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, companyName: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Authorized Representative
                  </label>
                  <input
                    type="text"
                    value={templateForm.authorizedRepresentative || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({
                        ...p,
                        authorizedRepresentative: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Company Address
                  </label>
                  <input
                    type="text"
                    value={templateForm.companyAddress || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, companyAddress: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    State RERA Authority
                  </label>
                  <input
                    type="text"
                    value={templateForm.reraState || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, reraState: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Default RERA Registration No
                  </label>
                  <input
                    type="text"
                    value={templateForm.reraRegistrationNo || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, reraRegistrationNo: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Statutory Legal Declarations (Placeholder for Legal Review)
                  </label>
                  <textarea
                    rows="3"
                    value={templateForm.legalDeclarations || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, legalDeclarations: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-amber-300 bg-amber-50/30 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    State RERA Terms & Conditions
                  </label>
                  <textarea
                    rows="3"
                    value={templateForm.reraTermsAndConditions || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, reraTermsAndConditions: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-amber-300 bg-amber-50/30 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Seller Responsibilities
                  </label>
                  <textarea
                    rows="2"
                    value={templateForm.sellerResponsibilities || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, sellerResponsibilities: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Buyer Responsibilities
                  </label>
                  <textarea
                    rows="2"
                    value={templateForm.buyerResponsibilities || ""}
                    onChange={(e) =>
                      setTemplateForm((p) => ({ ...p, buyerResponsibilities: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTemplate}
                  className="px-5 py-2 bg-[#701a28] hover:bg-[#5a1520] text-white rounded-lg font-semibold flex items-center gap-1.5"
                >
                  {savingTemplate && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Template</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
