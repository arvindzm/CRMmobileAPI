import React, { useState, useEffect } from "react";
import {
  FileText,
  User,
  Building2,
  CreditCard,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Eye,
  X,
  RefreshCw,
} from "lucide-react";
import api from "../../../services/api";
import { useFileUrl } from "../../../services/secureFiles";

const RELATION_OPTIONS = [
  "Father",
  "Husband",
  "Wife",
  "Mother",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Guardian",
  "Other",
];

const DOCUMENT_FIELDS = [
  { key: "aadharFront", label: "Aadhar Front" },
  { key: "aadharBack", label: "Aadhar Back" },
  { key: "panImage", label: "PAN Image" },
  { key: "profilePic", label: "Profile Pic" },
  { key: "signature", label: "Signature" },
];

export default function AssociateKycDocuments({ associateId, onKycUpdated }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });
  const [previewModal, setPreviewModal] = useState(null);

  const [kycStatus, setKycStatus] = useState("Pending");

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    mobileNo: "",
    email: "",
    relation: "",
    fatherName: "",
    address: "",
    accountNo: "",
    bankName: "",
    bankBranch: "",
    ifsc: "",
    aadharNo: "",
    pan: "",
  });

  // Saved server URLs for previously uploaded docs
  const [savedDocs, setSavedDocs] = useState({
    aadharFront: "",
    aadharBack: "",
    panImage: "",
    profilePic: "",
    signature: "",
  });

  // Newly selected local files
  const [selectedFiles, setSelectedFiles] = useState({
    aadharFront: null,
    aadharBack: null,
    panImage: null,
    profilePic: null,
    signature: null,
  });

  // Local object URLs for immediate image preview
  const [localPreviews, setLocalPreviews] = useState({
    aadharFront: "",
    aadharBack: "",
    panImage: "",
    profilePic: "",
    signature: "",
  });

  useEffect(() => {
    let mounted = true;

    const loadKyc = async () => {
      try {
        setLoading(true);
        const res = await api.get("/associates/me/kyc");
        if (mounted && res.data?.success && res.data.kyc) {
          const kyc = res.data.kyc;
          setKycStatus(kyc.kycStatus || "Pending");
          setFormData({
            firstName: kyc.firstName || "",
            lastName: kyc.lastName || "",
            mobileNo: kyc.mobileNo || "",
            email: kyc.email || "",
            relation: kyc.relation || "",
            fatherName: kyc.fatherName || "",
            address: kyc.address || "",
            accountNo: kyc.accountNo || "",
            bankName: kyc.bankName || "",
            bankBranch: kyc.bankBranch || "",
            ifsc: kyc.ifsc || "",
            aadharNo: kyc.aadharNo || "",
            pan: kyc.pan || "",
          });
          setSavedDocs({
            aadharFront: kyc.kycDocuments?.aadharFront || "",
            aadharBack: kyc.kycDocuments?.aadharBack || "",
            panImage: kyc.kycDocuments?.panImage || "",
            profilePic: kyc.kycDocuments?.profilePic || "",
            signature: kyc.kycDocuments?.signature || "",
          });
        }
      } catch (err) {
        if (mounted) {
          setStatusMessage({
            type: "error",
            text: err.response?.data?.message || "Unable to fetch your existing KYC details.",
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadKyc();

    return () => {
      mounted = false;
    };
  }, []);

  // Revoke object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      Object.values(localPreviews).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [localPreviews]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;
    if (name === "pan" || name === "ifsc") {
      formattedValue = value.toUpperCase();
    } else if (name === "aadharNo") {
      formattedValue = value.replace(/\D/g, "").slice(0, 12);
    } else if (name === "mobileNo") {
      formattedValue = value.replace(/\D/g, "").slice(0, 10);
    }
    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
    if (statusMessage.text) setStatusMessage({ type: "", text: "" });
  };

  const handleFileChange = (fieldKey, file) => {
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setStatusMessage({
        type: "error",
        text: "Only JPG, JPEG, PNG, or WEBP image files are allowed.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatusMessage({
        type: "error",
        text: `${file.name} exceeds 5 MB size limit.`,
      });
      return;
    }

    if (localPreviews[fieldKey]) {
      URL.revokeObjectURL(localPreviews[fieldKey]);
    }

    const objectUrl = URL.createObjectURL(file);
    setSelectedFiles((prev) => ({ ...prev, [fieldKey]: file }));
    setLocalPreviews((prev) => ({ ...prev, [fieldKey]: objectUrl }));
    if (statusMessage.text) setStatusMessage({ type: "", text: "" });
  };

  // Saved KYC images are private: loaded with the login token (one hook per fixed field).
  const savedUrls = {
    aadharFront: useFileUrl(savedDocs.aadharFront),
    aadharBack: useFileUrl(savedDocs.aadharBack),
    panImage: useFileUrl(savedDocs.panImage),
    profilePic: useFileUrl(savedDocs.profilePic),
    signature: useFileUrl(savedDocs.signature),
  };
  const getPreviewSrc = (fieldKey) => {
    if (localPreviews[fieldKey]) return localPreviews[fieldKey];
    return savedUrls[fieldKey] || "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage({ type: "", text: "" });

    if (!/^\d{12}$/.test(formData.aadharNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 12-digit Aadhar Number.",
      });
      return;
    }

    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(formData.pan.trim())) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 10-character PAN Number (e.g. ABCDE1234F).",
      });
      return;
    }

    // Documents images are optional; if provided they will be saved to MongoDB

    try {
      setSubmitting(true);
      const payload = new FormData();
      Object.entries(formData).forEach(([key, val]) => {
        payload.append(key, val ?? "");
      });

      DOCUMENT_FIELDS.forEach(({ key }) => {
        if (selectedFiles[key]) {
          payload.append(key, selectedFiles[key]);
        }
      });

      const res = await api.put("/associates/me/kyc", payload);
      if (res.data?.success && res.data.kyc) {
        const updated = res.data.kyc;
        setKycStatus(updated.kycStatus || "Verified");
        setSavedDocs({
          aadharFront: updated.kycDocuments?.aadharFront || "",
          aadharBack: updated.kycDocuments?.aadharBack || "",
          panImage: updated.kycDocuments?.panImage || "",
          profilePic: updated.kycDocuments?.profilePic || "",
          signature: updated.kycDocuments?.signature || "",
        });
        setSelectedFiles({
          aadharFront: null,
          aadharBack: null,
          panImage: null,
          profilePic: null,
          signature: null,
        });
        setLocalPreviews({
          aadharFront: "",
          aadharBack: "",
          panImage: "",
          profilePic: "",
          signature: "",
        });
        setStatusMessage({
          type: "success",
          text:
            res.data.message ||
            "KYC details and document images saved successfully! Verification Complete.",
        });
        if (typeof onKycUpdated === "function") {
          onKycUpdated(updated);
        }
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to update KYC details.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = () => {
    if (kycStatus === "Verified" || kycStatus === "Submitted") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-emerald-50 text-emerald-700 border border-emerald-300 shadow-xs">
          <ShieldCheck className="w-4 h-4 text-emerald-600" /> Verification Complete
        </span>
      );
    }
    if (kycStatus === "Rejected") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-rose-50 text-rose-700 border border-rose-200">
          <AlertCircle className="w-4 h-4" /> Rejected - Please Resubmit
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Clock className="w-4 h-4" /> Verification Pending
      </span>
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-10 border border-slate-100 shadow-sm flex flex-col items-center justify-center gap-3 text-slate-500">
        <RefreshCw className="w-6 h-6 animate-spin text-[#580816]" />
        <p className="text-sm font-semibold">Loading KYC Details...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Title & Status Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-[#580816] px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-300" />
              KYC Documents
            </h2>
            <p className="text-sm text-white/85 mt-0.5">
              Update KYC Details &bull; Associate ID:{" "}
              <span className="font-mono font-bold text-amber-300">{associateId}</span>
            </p>
          </div>
          <div>{renderStatusBadge()}</div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-6">
          {/* Subheading */}
          <div className="border-b border-slate-200 pb-2.5 flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-slate-800">Update KYC Details</h3>
            <span className="text-xs sm:text-sm font-semibold text-rose-600">* Required Document Fields</span>
          </div>

          {/* Feedback Alert */}
          {statusMessage.text && (
            <div
              className={`p-3.5 rounded-xl border text-sm font-medium flex items-center gap-2.5 ${
                statusMessage.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {statusMessage.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* SECTION 1: Personal Details */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-[#580816]/5 border-b border-slate-200 px-4 py-2.5 flex items-center gap-2">
              <User className="w-4 h-4 text-[#580816]" />
              <h4 className="text-base font-bold text-[#580816]">Personal Details</h4>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  First Name
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  placeholder="First Name"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Last Name
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  placeholder="Last Name"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Mobile No
                </label>
                <input
                  type="tel"
                  name="mobileNo"
                  value={formData.mobileNo}
                  onChange={handleInputChange}
                  placeholder="Mobile No"
                  maxLength={10}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  placeholder="Email"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Relation
                </label>
                <select
                  name="relation"
                  value={formData.relation}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                >
                  <option value="">Select</option>
                  {RELATION_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Father&apos;s Name
                </label>
                <input
                  type="text"
                  name="fatherName"
                  value={formData.fatherName}
                  onChange={handleInputChange}
                  placeholder="Father's Name"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Address
                </label>
                <textarea
                  name="address"
                  rows={2}
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="Address"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: Bank Details */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-[#b88a38]/10 border-b border-slate-200 px-4 py-2.5 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#9a6f20]" />
              <h4 className="text-base font-bold text-[#8a6016]">Bank Details</h4>
            </div>

            <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Account No
                </label>
                <input
                  type="text"
                  name="accountNo"
                  value={formData.accountNo}
                  onChange={handleInputChange}
                  placeholder="Account No"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/35 focus:border-[#b88a38]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Bank Name
                </label>
                <input
                  type="text"
                  name="bankName"
                  value={formData.bankName}
                  onChange={handleInputChange}
                  placeholder="Bank Name"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/35 focus:border-[#b88a38]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Bank Branch
                </label>
                <input
                  type="text"
                  name="bankBranch"
                  value={formData.bankBranch}
                  onChange={handleInputChange}
                  placeholder="Bank Branch"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/35 focus:border-[#b88a38]"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  IFSC
                </label>
                <input
                  type="text"
                  name="ifsc"
                  value={formData.ifsc}
                  onChange={handleInputChange}
                  placeholder="IFSC"
                  maxLength={11}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base uppercase font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/35 focus:border-[#b88a38]"
                />
              </div>
            </div>
          </div>

          {/* SECTION 3: Document Details */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-[#580816]/5 border-b border-slate-200 px-4 py-2.5 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#580816]" />
              <h4 className="text-base font-bold text-[#580816]">Document Details</h4>
            </div>

            <div className="p-4 sm:p-5 space-y-5">
              {/* Aadhar Number & PAN Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Aadhar Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="aadharNo"
                    required
                    value={formData.aadharNo}
                    onChange={handleInputChange}
                    placeholder="Enter 12-digit Aadhar Number"
                    maxLength={12}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    PAN Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    name="pan"
                    required
                    value={formData.pan}
                    onChange={handleInputChange}
                    placeholder="Enter 10-character PAN Number"
                    maxLength={10}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm sm:text-base font-mono uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                  />
                </div>
              </div>

              {/* 5 Image Uploads Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {DOCUMENT_FIELDS.map(({ key, label }) => {
                  const previewSrc = getPreviewSrc(key);
                  const chosenFile = selectedFiles[key];

                  return (
                    <div
                      key={key}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col justify-between gap-3 hover:border-[#580816]/40 transition-colors"
                    >
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">
                          {label}{" "}
                          <span className="text-xs font-normal text-slate-500">
                            (Optional)
                          </span>
                        </label>

                        {/* Standard Styled File Input */}
                        <input
                          type="file"
                          accept="image/jpeg,image/jpg,image/png,image/webp"
                          onChange={(e) => handleFileChange(key, e.target.files?.[0])}
                          className="block w-full text-sm text-slate-600 bg-white border border-slate-300 rounded-lg cursor-pointer file:mr-3 file:py-2 file:px-3 file:rounded-l-md file:border-0 file:text-xs sm:file:text-sm file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                        />

                        {!chosenFile && !savedDocs[key] && (
                          <p className="text-xs sm:text-[13px] text-slate-500 mt-1.5">
                            No file chosen (JPG, PNG, WEBP up to 5MB)
                          </p>
                        )}
                      </div>

                      {/* Image Preview Box */}
                      {previewSrc ? (
                        <div className="relative group rounded-lg overflow-hidden border border-slate-200 bg-white h-28 flex items-center justify-center">
                          <img
                            src={previewSrc}
                            alt={label}
                            className="h-full w-full object-contain p-1"
                          />
                          <button
                            type="button"
                            onClick={() => setPreviewModal({ src: previewSrc, label })}
                            className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1.5 text-white text-sm font-semibold transition-opacity cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View Image</span>
                          </button>
                        </div>
                      ) : (
                        <div className="h-24 rounded-lg border border-dashed border-slate-300 bg-white/60 flex flex-col items-center justify-center text-slate-400 gap-1">
                          <Upload className="w-5 h-5" />
                          <span className="text-xs sm:text-[13px] font-medium">No file chosen</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Submit Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2.5 rounded-xl bg-[#580816] hover:bg-[#430611] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Updating KYC...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Update KYC Details</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Image Preview Lightbox Modal */}
      {previewModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setPreviewModal(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#580816] text-white px-5 py-3 flex items-center justify-between">
              <h5 className="font-bold text-base">{previewModal.label}</h5>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewModal.src}
                alt={previewModal.label}
                className="max-h-[68vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

