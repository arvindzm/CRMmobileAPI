import React, { useState } from "react";
import {
  Handshake,
  UserPlus,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Users,
} from "lucide-react";
import api from "../../../../services/api";

export default function CustomerRegistration() {
  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("currentUser") || "{}");
    } catch {
      return {};
    }
  })();

  const isAssociate = currentUser.role === "associate";
  const associateDefaults = {
    associateCode: isAssociate ? (currentUser.loginId || "").toUpperCase() : "",
    associateName: isAssociate ? (currentUser.name || "") : "",
  };

  const [formData, setFormData] = useState({
    ...associateDefaults,
    firstName: "",
    lastName: "",
    mobileNo: "",
    email: "",
    pan: "",
    relation: "",
    relationName: "",
    address: "",
  });

  const [loading, setLoading] = useState(false);
  const [lookingUpAssociate, setLookingUpAssociate] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (statusMessage) {
      setStatusMessage(null);
    }
  };

  // Auto-lookup Associate name when Associate Code is entered/blurred
  const handleAssociateBlur = async () => {
    if (isAssociate) return;
    const code = formData.associateCode.trim().toUpperCase();
    if (!code) return;

    try {
      setLookingUpAssociate(true);
      // Try level-associates sponsor lookup or associates sponsor lookup
      let res;
      try {
        res = await api.get(`/level-associates/sponsor/${encodeURIComponent(code)}`);
      } catch {
        res = await api.get(`/associates/sponsor/${encodeURIComponent(code)}`);
      }

      if (res?.data?.success && res.data.sponsor?.sponsorName) {
        setFormData((prev) => ({
          ...prev,
          associateName: res.data.sponsor.sponsorName,
        }));
      }
    } catch {
      // Ignore lookup failure; user can proceed
    } finally {
      setLookingUpAssociate(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);

    // Validations
    if (!formData.associateCode.trim()) {
      setStatusMessage({
        type: "error",
        text: "Please enter Associate Code.",
      });
      return;
    }

    if (!formData.firstName.trim()) {
      setStatusMessage({
        type: "error",
        text: "Please enter Customer First Name.",
      });
      return;
    }

    if (!/^\d{10}$/.test(formData.mobileNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 10-digit Mobile Number.",
      });
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/customers/register", {
        associateCode: isAssociate ? (currentUser.loginId || "").trim().toUpperCase() : formData.associateCode.trim().toUpperCase(),
        associateName: formData.associateName.trim(),
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        mobileNo: formData.mobileNo.trim(),
        email: formData.email.trim(),
        pan: formData.pan.trim().toUpperCase(),
        relation: formData.relation.trim(),
        relationName: formData.relationName.trim(),
        address: formData.address.trim(),
      });

      if (response.data?.success) {
        setStatusMessage({
          type: "success",
          text:
            response.data.message ||
            `Customer registered successfully! Customer ID: ${response.data.customer?.customerCode}`,
        });

        // Reset form
        setFormData({
          ...associateDefaults,
          firstName: "",
          lastName: "",
          mobileNo: "",
          email: "",
          pan: "",
          relation: "",
          relationName: "",
          address: "",
        });
      } else {
        setStatusMessage({
          type: "error",
          text: response.data?.message || "Failed to register Customer.",
        });
      }
    } catch (error) {
      console.error("Submission error:", error);
      setStatusMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          error.message ||
          "Unable to connect to backend server.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      ...associateDefaults,
      firstName: "",
      lastName: "",
      mobileNo: "",
      email: "",
      pan: "",
      relation: "",
      relationName: "",
      address: "",
    });
    setStatusMessage(null);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16 font-sans antialiased text-[#1e293b]">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Customer Registration
        </h1>
      </div>

      {/* Status Alert Notification */}
      {statusMessage && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border flex items-start gap-3.5 shadow-2xs transition-all ${
            statusMessage.type === "success"
              ? "bg-emerald-50/90 border-emerald-200 text-emerald-800"
              : "bg-rose-50/90 border-rose-200 text-rose-800"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-sm font-semibold leading-relaxed">
            {statusMessage.text}
          </div>
        </div>
      )}

      {/* Main Registration Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Referral Information (Dark Maroon Banner) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Header Banner - Dark Maroon (#580816 / #5A0000) */}
          <div className="bg-[#580816] text-white px-6 py-4 flex items-center gap-3">
            <Handshake className="w-5 h-5 text-white/90" />
            <h2 className="text-base sm:text-lg font-bold tracking-wide">
              Referral Information
            </h2>
          </div>

          {/* Referral Fields Body */}
          <div className="p-6 sm:p-7">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Associate Code * */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Associate Code <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    name="associateCode"
                    value={formData.associateCode}
                    readOnly={isAssociate}
                    onChange={handleChange}
                    onBlur={handleAssociateBlur}
                    placeholder="Enter Sponsor ID"
                    required
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:border-[#580816] focus:ring-2 focus:ring-[#580816]/15 focus:outline-none transition-all placeholder:text-slate-400 uppercase"
                  />
                  {lookingUpAssociate && (
                    <Loader2 className="w-4 h-4 text-[#580816] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>
              </div>

              {/* Associate Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Associate Name
                </label>
                <input
                  type="text"
                  name="associateName"
                  value={formData.associateName}
                  readOnly={isAssociate}
                  onChange={handleChange}
                  placeholder="Sponsor Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-800 focus:bg-white focus:border-[#580816] focus:ring-2 focus:ring-[#580816]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Customer Information (Mustard Gold Banner) */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          {/* Header Banner - Mustard Gold (#b88a38 / #b8860b) */}
          <div className="bg-[#b88a38] text-white px-6 py-4 flex items-center gap-3">
            <UserPlus className="w-5 h-5 text-white/90" />
            <h2 className="text-base sm:text-lg font-bold tracking-wide">
              Customer Information
            </h2>
          </div>

          {/* Customer Fields Body */}
          <div className="p-6 sm:p-7 space-y-5">
            {/* Row 1: 4 columns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {/* First Name * */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="Enter First Name"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* Last Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Last Name
                </label>
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Enter Last Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* Mobile No * */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Mobile No <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="mobileNo"
                  value={formData.mobileNo}
                  onChange={handleChange}
                  placeholder="10-digit Mobile"
                  maxLength={10}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* Email Address */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter Email"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>
            </div>

            {/* Row 2: 3 columns (PAN Number, Relation, Relation Name) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {/* PAN Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  PAN Number
                </label>
                <input
                  type="text"
                  name="pan"
                  value={formData.pan}
                  onChange={handleChange}
                  placeholder="Enter PAN"
                  maxLength={10}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium uppercase"
                />
              </div>

              {/* Relation */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Relation
                </label>
                <select
                  name="relation"
                  value={formData.relation}
                  onChange={handleChange}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all font-medium"
                >
                  <option value="">Select</option>
                  <option value="Father">Father</option>
                  <option value="Husband">Husband</option>
                  <option value="Mother">Mother</option>
                  <option value="Son">Son</option>
                  <option value="Daughter">Daughter</option>
                  <option value="Wife">Wife</option>
                  <option value="Brother">Brother</option>
                  <option value="Sister">Sister</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Relation Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Relation Name
                </label>
                <input
                  type="text"
                  name="relationName"
                  value={formData.relationName}
                  onChange={handleChange}
                  placeholder="Enter Relation Name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
                />
              </div>
            </div>

            {/* Row 3: Full Address */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                Full Address
              </label>
              <textarea
                name="address"
                rows={3}
                value={formData.address}
                onChange={handleChange}
                placeholder="Enter Complete Address"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 focus:border-[#b88a38] focus:ring-2 focus:ring-[#b88a38]/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium resize-none"
              />
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition-all cursor-pointer shadow-xs disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4 text-slate-500" />
            <span>Reset Form</span>
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-[#580816] hover:bg-[#480612] active:scale-95 text-white font-bold text-xs sm:text-sm transition-all shadow-md shadow-[#580816]/20 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Registering Customer...</span>
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Register Customer</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

