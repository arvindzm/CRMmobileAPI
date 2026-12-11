import React, { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import api from "../../../../services/api";
import TargetConfigSection from "../../../components/admin/TargetConfigSection";

export default function DirectRegistration() {
  const [designations, setDesignations] = useState([]);
  const [designationsLoading, setDesignationsLoading] = useState(true);
  const [designationsError, setDesignationsError] = useState("");
  const [formData, setFormData] = useState({
    sponsorCode: "",
    sponsorName: "",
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
          .filter((d) => d.category === "Direct" || d.category === "Both")
          .map((d) => ({
            value: d.name,
            label: `${d.name} (${Number(d.commissionPercentage || 0).toFixed(2)}%)`,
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

  const handleSponsorLookup = async (code) => {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (!cleanCode || cleanCode === "ROOT" || cleanCode === "10000000") {
      setFormData((prev) => ({
        ...prev,
        sponsorName: cleanCode === "10000000" ? "Adi Shakti Company" : "Adi Shakti",
      }));
      return;
    }

    try {
      const res = await api.get(`/associates/sponsor/${encodeURIComponent(cleanCode)}`);
      if (res.data?.success && res.data.sponsor?.sponsorName) {
        setFormData((prev) => ({
          ...prev,
          sponsorName: res.data.sponsor.sponsorName,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          sponsorName: "",
        }));
      }
    } catch {
      setFormData((prev) => ({
        ...prev,
        sponsorName: "",
      }));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (name === "sponsorCode") {
      handleSponsorLookup(value);
    }

    if (statusMessage) {
      setStatusMessage(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage(null);

    const firstName = formData.firstName.trim();
    const mobileNo = formData.mobileNo.trim();
    const address = formData.address.trim();
    const designation = formData.designation.trim();
    const aadharNo = formData.aadharNo.trim();
    const sponsorCode = formData.sponsorCode.trim().toUpperCase() || "ROOT";

    if (!designation) {
      setStatusMessage({ type: "error", text: "Please select a Designation." });
      return;
    }

    if (!firstName) {
      setStatusMessage({ type: "error", text: "Please enter First Name." });
      return;
    }

    if (!/^\d{10}$/.test(mobileNo)) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 10-digit Mobile Number.",
      });
      return;
    }

    if (!address) {
      setStatusMessage({ type: "error", text: "Please enter Address." });
      return;
    }

    if (aadharNo && !/^\d{12}$/.test(aadharNo)) {
      setStatusMessage({
        type: "error",
        text: "Aadhar number must contain exactly 12 digits.",
      });
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/associates/register", {
        registrationType: "Direct",
        sponsorCode,
        sponsorName: formData.sponsorName.trim() || (sponsorCode === "ROOT" ? "Adi Shakti" : ""),
        designation,
        firstName,
        lastName: formData.lastName.trim(),
        mobileNo,
        address,
        aadharNo,
      });

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || "Direct associate registration failed."
        );
      }

      const associateCode =
        response.data?.associate?.associateCode || "Generated successfully";

      if (Number(targetConfig.targetAmount) > 0 && response.data?.associate?.associateCode) {
        try {
          await api.post("/club-performance/targets", {
            associateCode: response.data.associate.associateCode,
            associateType: "Direct",
            targetPeriod: targetConfig.targetPeriod || "Monthly",
            designation: targetConfig.designation || designation,
            targetAmount: Number(targetConfig.targetAmount),
            effectiveDate:
              targetConfig.effectiveDate || new Date().toISOString().slice(0, 10),
            status: targetConfig.status || "Active",
          });
        } catch {
          // Non-blocking if associate registered cleanly
        }
      }

      setStatusMessage({
        type: "success",
        text: `${response.data?.message || "Direct associate registered successfully."} (Generated ID: ${associateCode})`,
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
        sponsorCode: "",
        sponsorName: "",
        designation: "",
        firstName: "",
        lastName: "",
        mobileNo: "",
        address: "",
        aadharNo: "",
      });
    } catch (error) {
      setStatusMessage({
        type: "error",
        text:
          error.response?.data?.message ||
          error.message ||
          "Could not connect to the backend server.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans antialiased text-slate-800">
      {/* Alert Messages (Success / Error) */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 shadow-2xs transition-all ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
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

      {/* Main Registration Card */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xs border border-slate-100">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mb-6">
          Direct Associate Registration
        </h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 8 Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* 1. Sponsor Code * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Sponsor Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="sponsorCode"
                value={formData.sponsorCode}
                onChange={handleChange}
                placeholder="Sponsor ID"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all uppercase"
              />
            </div>

            {/* 2. Sponsor Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Sponsor Name
              </label>
              <input
                type="text"
                name="sponsorName"
                value={formData.sponsorName}
                placeholder="Sponsor Name"
                readOnly
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {/* 3. Designation * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Designation <span className="text-rose-500">*</span>
              </label>
              <select
                name="designation"
                value={formData.designation}
                onChange={handleChange}
                required
                disabled={designationsLoading}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all cursor-pointer"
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

            {/* 4. First Name * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                placeholder="First Name"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all"
              />
            </div>

            {/* 5. Last Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Last Name
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Last Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all"
              />
            </div>

            {/* 6. Mobile No * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Mobile No <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                name="mobileNo"
                value={formData.mobileNo}
                onChange={handleChange}
                placeholder="Mobile Number"
                maxLength={10}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all"
              />
            </div>

            {/* 7. Address * */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Address <span className="text-rose-500">*</span>
              </label>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                placeholder="Address"
                rows={1}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all resize-y"
              />
            </div>

            {/* 8. Aadhar No */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Aadhar No
              </label>
              <input
                type="text"
                name="aadharNo"
                value={formData.aadharNo}
                onChange={handleChange}
                placeholder="AdharNumber"
                maxLength={12}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#3b8a6e] focus:ring-2 focus:ring-[#3b8a6e]/15 focus:outline-none transition-all"
              />
            </div>
          </div>

          <TargetConfigSection
            associateType="Direct"
            currentDesignation={formData.designation}
            value={targetConfig}
            onChange={setTargetConfig}
            mode="create"
          />

          {/* Save Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-lg bg-[#3b8a6e] hover:bg-[#2d735a] text-white font-semibold text-sm shadow-2xs transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
