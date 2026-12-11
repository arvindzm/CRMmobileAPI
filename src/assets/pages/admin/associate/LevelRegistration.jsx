import React, { useEffect, useState } from "react";
import {
  UserPlus,
  Network,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Loader2,
  ShieldCheck,
  Building,
} from "lucide-react";
import api from "../../../../services/api";
import TargetConfigSection from "../../../components/admin/TargetConfigSection";

export default function LevelRegistration() {
  const [designations, setDesignations] = useState([]);
  const [designationsLoading, setDesignationsLoading] = useState(true);
  const [designationsError, setDesignationsError] = useState("");
  const [formData, setFormData] = useState({
    sponsorCode: "ROOT",
    sponsorName: "Adi Shakti",
    designation: "",
    firstName: "",
    lastName: "",
    mobileNo: "",
    address: "",
    aadharNo: "",
  });

  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: '' }
  const [targetConfig, setTargetConfig] = useState({
    targetPeriod: "Monthly",
    designation: "",
    targetAmount: "",
    effectiveDate: new Date().toISOString().slice(0, 10),
    status: "Active",
  });

  useEffect(() => {
    let active = true;
    setDesignationsLoading(true);
    api
      .get("/club-performance/designations")
      .then((res) => {
        if (!active) return;
        const list = (res.data?.designations || [])
          .filter((d) => d.category === "Level" || d.category === "Both")
          .map((d) => ({
            value: d.name,
            label: `${d.name} (${Number(d.commissionPercentage || 0).toFixed(2)}%)`,
            percentage: `${Number(d.commissionPercentage || 0).toFixed(2)}%`,
          }));
        setDesignations(list);
        setDesignationsError("");
      })
      .catch(() => {
        if (!active) return;
        setDesignationsError("Unable to load designations from server.");
      })
      .finally(() => {
        if (active) setDesignationsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Clear alert when user starts typing again
    if (statusMessage) {
      setStatusMessage(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);

    // Frontend validations
    if (!formData.sponsorCode.trim()) {
      setStatusMessage({ type: "error", text: "Please enter Sponsor Code." });
      return;
    }
    if (!formData.designation) {
      setStatusMessage({ type: "error", text: "Please select a Designation." });
      return;
    }
    if (!formData.firstName.trim()) {
      setStatusMessage({ type: "error", text: "Please enter First Name." });
      return;
    }
    if (!/^\d{10}$/.test(formData.mobileNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 10-digit Mobile Number.",
      });
      return;
    }
    if (!formData.address.trim()) {
      setStatusMessage({ type: "error", text: "Please enter Full Address." });
      return;
    }
    if (formData.aadharNo && !/^\d{12}$/.test(formData.aadharNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Aadhar Number must be exactly 12 digits.",
      });
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/level-associates/register", {
        registrationType: "Level",
        sponsorCode: "ROOT",
        sponsorName: "Adi Shakti",
        designation: formData.designation,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        mobileNo: formData.mobileNo.trim(),
        address: formData.address.trim(),
        aadharNo: formData.aadharNo.trim(),
      });

      if (response.data?.success) {
        const genCode = response.data.associate?.associateCode;
        if (Number(targetConfig.targetAmount) > 0 && genCode) {
          try {
            await api.post("/club-performance/targets", {
              associateCode: genCode,
              associateType: "Level",
              targetPeriod: targetConfig.targetPeriod || "Monthly",
              designation: targetConfig.designation || formData.designation,
              targetAmount: Number(targetConfig.targetAmount),
              effectiveDate:
                targetConfig.effectiveDate || new Date().toISOString().slice(0, 10),
              status: targetConfig.status || "Active",
            });
          } catch {
            // Non-blocking
          }
        }

        setStatusMessage({
          type: "success",
          text:
            response.data.message ||
            `Associate registered successfully! Generated ID: ${genCode}`,
        });

        setTargetConfig({
          targetPeriod: "Monthly",
          designation: "",
          targetAmount: "",
          effectiveDate: new Date().toISOString().slice(0, 10),
          status: "Active",
        });

        // Reset form
        setFormData({
          sponsorCode: "ROOT",
          sponsorName: "Adi Shakti",
          designation: "",
          firstName: "",
          lastName: "",
          mobileNo: "",
          address: "",
          aadharNo: "",
        });
      } else {
        setStatusMessage({
          type: "error",
          text: response.data?.message || "Failed to register associate.",
        });
      }
    } catch (error) {
      console.error("Submission error:", error);
      const serverMsg =
        error.response?.data?.message ||
        error.message ||
        "Could not connect to backend server. Make sure your server is running on http://localhost:5000.";
      setStatusMessage({
        type: "error",
        text: serverMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      sponsorCode: "ROOT",
      sponsorName: "Adi Shakti",
      designation: "",
      firstName: "",
      lastName: "",
      mobileNo: "",
      address: "",
      aadharNo: "",
    });
    setStatusMessage(null);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16 font-sans antialiased text-[#1e293b]">
      {/* Header */}
      <div className="bg-white rounded-[20px] p-7 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0b4da2] flex items-center justify-center border border-blue-100 shadow-2xs">
            <Network className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#1e293b] tracking-tight">
              Level Registration
            </h1>
            <p className="text-xs sm:text-sm text-[#64748b] mt-1 font-medium">
              Sponsor hierarchy setup and associate personal onboarding
            </p>
          </div>
        </div>
      </div>

      {/* Alert Messages (Success / Error) */}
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

      {/* Form Card */}
      <form onSubmit={handleSubmit} className="space-y-7">
        {/* Section 1: Sponsor & Designation Info */}
        <div className="bg-white rounded-[20px] p-7 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <span className="w-7 h-7 rounded-full bg-[#0b4da2] text-white text-xs font-bold flex items-center justify-center shadow-xs">
              1
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#1e293b]">
              Sponsor & Designation Info
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
            {/* Sponsor Code * */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                Sponsor Code <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="sponsorCode"
                  value={formData.sponsorCode}
                  onChange={handleChange}
                  placeholder="ROOT"
                  readOnly
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 uppercase"
                />
              </div>
            </div>

            {/* Sponsor Name */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                Sponsor Name
              </label>
              <input
                type="text"
                name="sponsorName"
                value={formData.sponsorName}
                placeholder="Sponsor Name"
                readOnly
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400"
              />
            </div>

            {/* Designation * */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider">
                  Designation <span className="text-rose-500">*</span>
                </label>
                {formData.designation && (
                  <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    Slab: {designations.find((d) => d.value === formData.designation)?.percentage}
                  </span>
                )}
              </div>
              <select
                name="designation"
                value={formData.designation}
                onChange={handleChange}
                required
                disabled={designationsLoading}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm font-semibold text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all"
              >
                <option value="">
                  {designationsLoading ? "Loading designations..." : "Select Designation"}
                </option>
                {designations.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
              {designationsError && (
                <p className="text-[11px] text-rose-600 mt-1">{designationsError}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Personal Details */}
        <div className="bg-white rounded-[20px] p-7 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.03)] border border-slate-100 space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <span className="w-7 h-7 rounded-full bg-[#0b4da2] text-white text-xs font-bold flex items-center justify-center shadow-xs">
              2
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#1e293b]">
              Personal Details
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 pt-1">
            {/* First Name * */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="Enter First Name"
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                Last Name
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Enter Last Name"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Mobile No * */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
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
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Address * */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Enter Full Address"
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>

            {/* Aadhar No */}
            <div>
              <label className="block text-xs font-bold text-[#475569] uppercase tracking-wider mb-2">
                Aadhar No
              </label>
              <input
                type="text"
                name="aadharNo"
                value={formData.aadharNo}
                onChange={handleChange}
                placeholder="12-digit Aadhar"
                maxLength={12}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/60 text-sm text-slate-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none transition-all placeholder:text-slate-400 font-medium"
              />
            </div>
          </div>
        </div>

        <TargetConfigSection
          associateType="Level"
          currentDesignation={formData.designation}
          value={targetConfig}
          onChange={setTargetConfig}
          mode="create"
        />

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3.5 pt-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-2xs"
          >
            <RotateCcw className="w-4 h-4 text-slate-400" />
            <span>Reset</span>
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-xl bg-[#0b4da2] hover:bg-[#093f87] text-white text-sm font-bold shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving to Backend...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Save & Register Associate</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}


