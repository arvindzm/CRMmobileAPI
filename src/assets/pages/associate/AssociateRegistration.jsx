import React, { useState, useEffect } from "react";
import {
  UserPlus,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  RefreshCw,
  Copy,
  Check,
} from "lucide-react";
import api from "../../../services/api";

const DESIGNATION_OPTIONS = [
  { value: "Root", label: "Root(25.00)" },
  { value: "Diamond", label: "Diamond(19.00)" },
  { value: "Platinum", label: "Platinum(18.00)" },
  { value: "President", label: "President(17.00)" },
  { value: "Consultant President", label: "Consultant President(16.00)" },
  { value: "Senior Vice President", label: "Senior Vice President(15.00)" },
  { value: "Vice President", label: "Vice President(14.00)" },
  { value: "Sr. General Manager", label: "Sr. General Manager(13.00)" },
  { value: "General Manager", label: "General Manager(12.00)" },
  { value: "Sr. Team Sales Manager", label: "Sr. Team Sales Manager(11.00)" },
  { value: "Team Sales Manager", label: "Team Sales Manager(10.00)" },
  { value: "Sr. Sales Manager", label: "Sr. Sales Manager(9.00)" },
  { value: "Sales Manager", label: "Sales Manager(8.00)" },
  { value: "Junior Sales Manager", label: "Junior Sales Manager(7.00)" },
  { value: "Senior Consultant", label: "Senior Consultant(6.00)" },
  { value: "Consultant", label: "Consultant(5.00)" },
  { value: "Junior Consultant", label: "Junior Consultant(4.00)" },
];

export default function AssociateRegistration({
  associateId,
  associateName,
  onRegistered,
}) {
  const initialSponsor = (associateId || "10000000").trim().toUpperCase();
  const initialSponsorName = (associateName || "Adi Shakti Company").trim();

  const [formData, setFormData] = useState({
    sponsorCode: initialSponsor,
    sponsorName: initialSponsorName,
    designation: "",
    firstName: "",
    lastName: "",
    mobileNo: "",
    address: "",
    aadharNo: "",
  });

  // Keep sponsor code synced with logged-in associateId if provided
  useEffect(() => {
    if (associateId) {
      setFormData((prev) => ({
        ...prev,
        sponsorCode: prev.sponsorCode && prev.sponsorCode !== "10000000" ? prev.sponsorCode : associateId.toUpperCase(),
        sponsorName: prev.sponsorName && prev.sponsorName !== "Adi Shakti Company" ? prev.sponsorName : (associateName || "Associate"),
      }));
    }
  }, [associateId, associateName]);

  const [lookingUpSponsor, setLookingUpSponsor] = useState(false);
  const [sponsorError, setSponsorError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ type: "", text: "" });
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Auto-resolve sponsor name when sponsorCode changes
  useEffect(() => {
    const code = formData.sponsorCode.trim().toUpperCase();
    if (!code) {
      setFormData((prev) => ({ ...prev, sponsorName: "" }));
      setSponsorError("");
      return;
    }

    if (code === "10000000") {
      setFormData((prev) => ({ ...prev, sponsorName: "Adi Shakti Company" }));
      setSponsorError("");
      return;
    }

    if (code === "ROOT") {
      setFormData((prev) => ({ ...prev, sponsorName: "Adi Shakti" }));
      setSponsorError("");
      return;
    }

    if (associateId && code === associateId.toUpperCase()) {
      setFormData((prev) => ({
        ...prev,
        sponsorName: associateName || "Associate",
      }));
      setSponsorError("");
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLookingUpSponsor(true);
        setSponsorError("");
        const res = await api.get(`/associates/sponsor/${encodeURIComponent(code)}`);
        if (res.data?.success && res.data.sponsor) {
          setFormData((prev) => ({
            ...prev,
            sponsorName: res.data.sponsor.sponsorName || "",
          }));
        } else {
          setFormData((prev) => ({ ...prev, sponsorName: "" }));
          setSponsorError("Active sponsor not found.");
        }
      } catch (err) {
        setFormData((prev) => ({ ...prev, sponsorName: "" }));
        setSponsorError(
          err.response?.data?.message || "Active sponsor not found."
        );
      } finally {
        setLookingUpSponsor(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [formData.sponsorCode, associateId, associateName]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    let formattedValue = value;

    if (name === "sponsorCode") {
      formattedValue = value.toUpperCase();
    } else if (name === "mobileNo") {
      formattedValue = value.replace(/\D/g, "").slice(0, 10);
    } else if (name === "aadharNo") {
      formattedValue = value.replace(/\D/g, "").slice(0, 12);
    }

    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
    if (statusMessage.text) setStatusMessage({ type: "", text: "" });
  };

  const handleReset = () => {
    setFormData({
      sponsorCode: "10000000",
      sponsorName: "Adi Shakti Company",
      designation: "",
      firstName: "",
      lastName: "",
      mobileNo: "",
      address: "",
      aadharNo: "",
    });
    setSponsorError("");
    setStatusMessage({ type: "", text: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMessage({ type: "", text: "" });
    setCreatedCredentials(null);

    if (!formData.sponsorCode.trim()) {
      setStatusMessage({ type: "error", text: "Sponsor Code is required." });
      return;
    }

    if (!formData.sponsorName.trim()) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid Sponsor Code so Sponsor Name resolves.",
      });
      return;
    }

    if (!formData.designation) {
      setStatusMessage({
        type: "error",
        text: "Please select a Designation.",
      });
      return;
    }

    if (!formData.firstName.trim()) {
      setStatusMessage({ type: "error", text: "First Name is required." });
      return;
    }

    if (!/^[6-9]\d{9}$/.test(formData.mobileNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Please enter a valid 10-digit Mobile Number.",
      });
      return;
    }

    if (!formData.address.trim()) {
      setStatusMessage({ type: "error", text: "Address is required." });
      return;
    }

    if (formData.aadharNo.trim() && !/^\d{12}$/.test(formData.aadharNo.trim())) {
      setStatusMessage({
        type: "error",
        text: "Aadhar No must be exactly 12 digits.",
      });
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post("/associates/team/register", {
        sponsorCode: formData.sponsorCode.trim().toUpperCase(),
        sponsorName: formData.sponsorName.trim(),
        designation: formData.designation,
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        mobileNo: formData.mobileNo.trim(),
        address: formData.address.trim(),
        aadharNo: formData.aadharNo.trim(),
      });

      if (res.data?.success && res.data.associate) {
        const assoc = res.data.associate;
        setCreatedCredentials({
          associateCode: assoc.associateCode,
          password: assoc.password,
          name: assoc.name,
          designation: assoc.designation,
          sponsorCode: assoc.sponsorCode,
          sponsorName: assoc.sponsorName,
        });
        setStatusMessage({
          type: "success",
          text: res.data.message || "Associate registered successfully!",
        });
        handleReset();
        if (typeof onRegistered === "function") {
          onRegistered(assoc);
        }
      } else {
        setStatusMessage({
          type: "error",
          text: res.data?.message || "Failed to register associate.",
        });
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err.response?.data?.message || "Unable to register associate.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdCredentials) return;
    const text = `Associate ID: ${createdCredentials.associateCode}\nPassword: ${createdCredentials.password}\nName: ${createdCredentials.name}\nDesignation: ${createdCredentials.designation}`;
    navigator.clipboard.writeText(text);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2000);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Card Header Banner */}
        <div className="bg-[#580816] px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <UserPlus className="w-5 h-5 text-amber-300" />
            <h2 className="text-xl font-bold tracking-tight">
              Associate Registration
            </h2>
          </div>
          {associateId && (
            <button
              type="button"
              onClick={() =>
                setFormData((prev) => ({
                  ...prev,
                  sponsorCode: associateId,
                  sponsorName: associateName || "Associate",
                }))
              }
              className="text-xs sm:text-sm font-semibold bg-white/15 hover:bg-white/25 text-white px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer"
            >
              Use My Sponsor ID ({associateId})
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* Status Alert */}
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

          {/* Newly Generated Credentials Card */}
          {createdCredentials && (
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 text-sm">
                <p className="font-bold text-amber-900">
                  Generated Login Credentials ({createdCredentials.name})
                </p>
                <div className="flex flex-wrap gap-4 text-slate-700 font-medium">
                  <span>
                    Login ID:{" "}
                    <strong className="font-mono text-[#580816]">
                      {createdCredentials.associateCode}
                    </strong>
                  </span>
                  <span>
                    Password:{" "}
                    <strong className="font-mono text-[#580816]">
                      {createdCredentials.password}
                    </strong>
                  </span>
                  <span>
                    Designation:{" "}
                    <strong>{createdCredentials.designation}</strong>
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopyCredentials}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-sm font-bold hover:bg-amber-100 transition-colors self-start sm:self-auto cursor-pointer"
              >
                {copiedCreds ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copy Credentials</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Form Grid matching exact required fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {/* Sponsor Code * */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Sponsor Code<span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="sponsorCode"
                  required
                  value={formData.sponsorCode}
                  onChange={handleChange}
                  placeholder="10000000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base font-mono font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
                />
                {lookingUpSponsor && (
                  <RefreshCw className="w-4 h-4 animate-spin text-slate-400 absolute right-3 top-3" />
                )}
              </div>
              {sponsorError && (
                <p className="text-xs sm:text-sm text-rose-600 font-medium mt-1">
                  {sponsorError}
                </p>
              )}
            </div>

            {/* Sponsor Name */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Sponsor Name
              </label>
              <input
                type="text"
                name="sponsorName"
                readOnly
                value={formData.sponsorName}
                placeholder="Adi Shakti Company"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm sm:text-base font-semibold text-slate-700 cursor-not-allowed"
              />
            </div>

            {/* Designation * */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Designation <span className="text-rose-600">*</span>
              </label>
              <select
                name="designation"
                required
                value={formData.designation}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              >
                <option value="">Select Designation</option>
                {DESIGNATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* First Name * */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                name="firstName"
                required
                value={formData.firstName}
                onChange={handleChange}
                placeholder="First Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Last Name */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Last Name
              </label>
              <input
                type="text"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                placeholder="Last Name"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Mobile No * */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Mobile No <span className="text-rose-600">*</span>
              </label>
              <input
                type="tel"
                name="mobileNo"
                required
                maxLength={10}
                value={formData.mobileNo}
                onChange={handleChange}
                placeholder="Mobile Number"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Address * */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Address <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                name="address"
                required
                value={formData.address}
                onChange={handleChange}
                placeholder="Address"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>

            {/* Aadhar No */}
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Aadhar No
              </label>
              <input
                type="text"
                name="aadharNo"
                maxLength={12}
                value={formData.aadharNo}
                onChange={handleChange}
                placeholder="AdharNumber"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm sm:text-base font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#580816]/25 focus:border-[#580816]"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-sm transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#580816] hover:bg-[#430611] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Registering...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Submit Registration</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

