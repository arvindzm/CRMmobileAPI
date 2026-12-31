import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  List,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  X,
  Landmark,
  Save,
  Loader2,
  Search,
  UserCheck,
  Building2,
  CreditCard,
  Hash,
  MapPin,
  Phone,
  Mail,
  User,
} from "lucide-react";
import api from "../../../../services/api";
import MasterStepsNav from "./MasterStepsNav";

export default function AddBank() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Associate Search State
  const [associateQuery, setAssociateQuery] = useState("");
  const [associateSuggestions, setAssociateSuggestions] = useState([]);
  const [searchingAssociate, setSearchingAssociate] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedAssociate, setSelectedAssociate] = useState(null);

  const searchContainerRef = useRef(null);

  // Form Fields State
  const [formData, setFormData] = useState({
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branch: "",
    registeredMobile: "",
    email: "",
  });

  // Close associate dropdown when clicked outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target)
      ) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Associate Search Debounce
  useEffect(() => {
    if (!associateQuery.trim() || associateQuery.trim().length < 2) {
      setAssociateSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearchingAssociate(true);
        const res = await api.get(
          `/banks/associates/search?q=${encodeURIComponent(associateQuery.trim())}`
        );
        if (res.data?.success) {
          setAssociateSuggestions(res.data.associates || []);
          setShowDropdown(true);
        }
      } catch (err) {
        console.error("Associate search error:", err);
      } finally {
        setSearchingAssociate(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [associateQuery]);

  // Load Bank details if in Edit Mode
  useEffect(() => {
    if (!editId) return;

    let isMounted = true;
    const loadBank = async () => {
      try {
        setLoadingEdit(true);
        const res = await api.get(`/banks/${editId}`);
        if (res.data?.success && isMounted) {
          const item = res.data.bank;
          setFormData({
            bankName: item.bankName || item.name || "",
            accountNumber: item.accountNumber || "",
            ifscCode: item.ifscCode || "",
            branch: item.branch || "",
            registeredMobile: item.registeredMobile || "",
            email: item.email || "",
          });

          if (item.associateCode) {
            setSelectedAssociate({
              associateId: item.associateId,
              associateCode: item.associateCode,
              associateName: item.associateName,
              associateType: item.associateType,
              kycStatus: item.kycStatus,
              isKycComplete: item.isKycComplete,
              mobileNo: item.registeredMobile || "",
              email: item.email || "",
            });
          }

          setFeedback({
            type: "success",
            text: `Editing Bank: ${item.bankName || item.name}`,
          });
        }
      } catch (err) {
        console.error("Failed to load bank for edit:", err);
        if (isMounted) {
          setFeedback({
            type: "error",
            text: err.response?.data?.message || "Failed to load bank from database.",
          });
        }
      } finally {
        if (isMounted) setLoadingEdit(false);
      }
    };

    loadBank();
    return () => {
      isMounted = false;
    };
  }, [editId]);

  // Handle Associate Selection
  const unmaskedOnly = (v) => (v && !/X{2,}/.test(String(v)) ? v : "");
  const handleSelectAssociate = (assoc) => {
    setSelectedAssociate(assoc);
    setAssociateQuery("");
    setShowDropdown(false);

    // Pre-fill fields if empty
    setFormData((prev) => ({
      ...prev,
      registeredMobile: prev.registeredMobile || assoc.mobileNo || "",
      email: prev.email || assoc.email || "",
      // If associate already had bank data in profile, pre-fill if current fields are empty
      bankName: prev.bankName || assoc.existingBank?.bankName || "",
      // The search returns masked account/IFSC values: never pre-fill them.
      accountNumber: prev.accountNumber || unmaskedOnly(assoc.existingBank?.accountNumber),
      ifscCode: prev.ifscCode || unmaskedOnly(assoc.existingBank?.ifscCode),
      branch: prev.branch || assoc.existingBank?.branch || "",
    }));
  };

  // Remove linked associate
  const handleRemoveAssociate = () => {
    setSelectedAssociate(null);
  };

  // Reset form
  const resetForm = () => {
    if (editId) {
      setSearchParams({});
    }
    setSelectedAssociate(null);
    setAssociateQuery("");
    setFormData({
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      branch: "",
      registeredMobile: "",
      email: "",
    });
    setFeedback(null);
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const bankName = formData.bankName.trim();
    const accountNumber = formData.accountNumber.trim();
    const ifscCode = formData.ifscCode.trim().toUpperCase();
    const branch = formData.branch.trim();

    // Required fields validation
    if (!bankName) {
      setFeedback({ type: "error", text: "Please enter Bank Name." });
      return;
    }
    if (!accountNumber) {
      setFeedback({ type: "error", text: "Please enter Account Number." });
      return;
    }
    if (!ifscCode) {
      setFeedback({ type: "error", text: "Please enter IFSC Code." });
      return;
    }
    if (!branch) {
      setFeedback({ type: "error", text: "Please enter Branch." });
      return;
    }

    try {
      setSaving(true);

      const payload = {
        bankName,
        name: bankName,
        accountNumber,
        accountNo: accountNumber,
        ifscCode,
        ifsc: ifscCode,
        branch,
        bankBranch: branch,
        registeredMobile: formData.registeredMobile.trim(),
        email: formData.email.trim().toLowerCase(),
        associateId: selectedAssociate?.associateId || null,
        associateCode: selectedAssociate?.associateCode || "",
        associateName: selectedAssociate?.associateName || "",
        associateType: selectedAssociate?.associateType || "",
      };

      let res;
      if (editId) {
        res = await api.put(`/banks/${editId}`, payload);
      } else {
        res = await api.post("/banks", payload);
      }

      if (res.data?.success) {
        const msg =
          res.data.message ||
          (editId
            ? "Bank details updated successfully in MongoDB."
            : "Bank details saved and linked to associate successfully!");

        setFeedback({ type: "success", text: msg });

        if (editId) {
          setTimeout(() => navigate("/admin/master/bank/list"), 1200);
        } else {
          // Reset form to allow adding another bank account
          resetForm();
          setFeedback({
            type: "success",
            text: msg + " You can link another bank or view the list.",
          });
        }
      } else {
        throw new Error(res.data?.message || "Failed to save bank record.");
      }
    } catch (err) {
      console.error("Save Bank Error:", err);
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          err.message ||
          "Failed to save bank in database.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Step Numbers Navigation Bar */}
      <MasterStepsNav />

      {/* Loading Overlay when fetching existing record */}
      {loadingEdit && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-3 flex items-center gap-2 text-sm font-semibold">
          <Loader2 size={16} className="animate-spin text-amber-700" />
          <span>Loading bank details for editing from MongoDB...</span>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between p-4 rounded-xl border text-sm font-semibold transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Main White Card Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 shadow-xs space-y-6">
        {/* Title */}
        <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Landmark className="text-[#5A0000]" size={24} />
              {editId ? "Update Bank Master" : "Create Bank Master"}
            </h1>
            <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
              Add associate bank details to store in MongoDB and reflect immediately on Associate Dashboard.
            </p>
          </div>
          {editId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
            >
              <RotateCcw size={13} />
              Cancel Edit
            </button>
          )}
        </div>

        {/* ASSOCIATE SEARCHBAR & SELECTOR */}
        <div className="space-y-3" ref={searchContainerRef}>
          <label className="block text-xs sm:text-sm font-bold text-slate-800">
            Search Associate (ID / Name / Mobile)
            <span className="text-xs font-normal text-slate-500 ml-2">
              — Associate ki ID dalkar select karein jinke account me bank detail link karni hai
            </span>
          </label>

          {!selectedAssociate ? (
            <div className="relative">
              <div className="relative">
                <input
                  type="text"
                  value={associateQuery}
                  onChange={(e) => {
                    setAssociateQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  onFocus={() => {
                    if (associateSuggestions.length > 0) setShowDropdown(true);
                  }}
                  placeholder="e.g. DIR-3568, LVL-881253, Rahul Sharma..."
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white"
                />
                <Search
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                {searchingAssociate ? (
                  <Loader2
                    size={16}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-[#5A0000]"
                  />
                ) : associateQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAssociateQuery("");
                      setAssociateSuggestions([]);
                    }}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                ) : null}
              </div>

              {/* Suggestions Dropdown */}
              {showDropdown && associateSuggestions.length > 0 && (
                <div className="absolute z-30 mt-1.5 w-full bg-white rounded-xl border border-slate-200 shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {associateSuggestions.map((item) => (
                    <div
                      key={item.associateCode + item.associateId}
                      onClick={() => handleSelectAssociate(item)}
                      className="p-3 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#5A0000]/10 text-[#5A0000] font-black flex items-center justify-center text-xs">
                          {item.associateName?.charAt(0) || "A"}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {item.associateName}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-[#5A0000] border border-rose-100">
                              {item.associateCode}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              ({item.associateType})
                            </span>
                            {item.isKycComplete || item.kycStatus === "Verified" || item.kycStatus === "Submitted" ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ✓ KYC Done
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                ✕ KYC Pending
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-3 mt-0.5">
                            {item.mobileNo && <span>📱 {item.mobileNo}</span>}
                            {item.email && <span>✉️ {item.email}</span>}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#5A0000] hover:underline">
                        Select →
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {showDropdown &&
                !searchingAssociate &&
                associateQuery.trim().length >= 2 &&
                associateSuggestions.length === 0 && (
                  <div className="absolute z-30 mt-1.5 w-full bg-white rounded-xl border border-slate-200 shadow-lg p-3 text-center text-xs font-semibold text-slate-500">
                    No associates found matching "{associateQuery}".
                  </div>
                )}
            </div>
          ) : (
            /* Selected Associate Card */
            <div className="bg-gradient-to-r from-rose-50/50 via-slate-50 to-white border border-[#5A0000]/20 rounded-xl p-4 flex items-center justify-between shadow-2xs">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#5A0000] text-white flex items-center justify-center shadow-xs">
                  <UserCheck size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm sm:text-base font-black text-slate-900">
                      {selectedAssociate.associateName}
                    </h3>
                    <span className="px-2 py-0.5 rounded-md text-xs font-black uppercase tracking-wider bg-[#5A0000] text-white">
                      {selectedAssociate.associateCode}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {selectedAssociate.associateType} Associate
                    </span>
                    {selectedAssociate.isKycComplete ||
                    selectedAssociate.kycStatus === "Verified" ||
                    selectedAssociate.kycStatus === "Submitted" ? (
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 size={12} /> KYC Complete
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                        <AlertCircle size={12} /> KYC Pending
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1">
                    {selectedAssociate.mobileNo && (
                      <span className="flex items-center gap-1">
                        <Phone size={12} className="text-slate-400" />
                        {selectedAssociate.mobileNo}
                      </span>
                    )}
                    {selectedAssociate.email && (
                      <span className="flex items-center gap-1">
                        <Mail size={12} className="text-slate-400" />
                        {selectedAssociate.email}
                      </span>
                    )}
                    <span className="text-emerald-700 font-bold">
                      ✓ Details will sync to this associate's dashboard
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRemoveAssociate}
                className="px-3 py-1.5 text-xs font-bold text-rose-700 hover:text-rose-900 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors cursor-pointer shrink-0"
              >
                ✕ Change
              </button>
            </div>
          )}
        </div>

        {/* BANK DETAILS FORM */}
        <form onSubmit={handleSubmit} className="space-y-6 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {/* 1. Bank Name * (Required) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Bank Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={formData.bankName}
                  onChange={(e) =>
                    setFormData({ ...formData, bankName: e.target.value })
                  }
                  placeholder="e.g. State Bank of India"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white"
                />
                <Building2
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* 2. Account Number * (Required) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Account No <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={formData.accountNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, accountNumber: e.target.value })
                  }
                  placeholder="e.g. 123456789012"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white font-mono"
                />
                <CreditCard
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* 3. IFSC Code * (Required) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                IFSC Code <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={formData.ifscCode}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      ifscCode: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="e.g. SBIN0001234"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 placeholder-slate-400 uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white font-mono"
                />
                <Hash
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* 4. Branch * (Required) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Branch <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={formData.branch}
                  onChange={(e) =>
                    setFormData({ ...formData, branch: e.target.value })
                  }
                  placeholder="e.g. Main Branch, Hazratganj"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white"
                />
                <MapPin
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* 5. Registered Mobile No (Optional) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Registered Mobile No
              </label>
              <div className="relative">
                <input
                  type="tel"
                  maxLength={15}
                  value={formData.registeredMobile}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      registeredMobile: e.target.value,
                    })
                  }
                  placeholder="e.g. 9876543210"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white"
                />
                <Phone
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* 6. Email (Optional) */}
            <div>
              <label className="block text-xs sm:text-sm font-bold text-slate-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      email: e.target.value,
                    })
                  }
                  placeholder="e.g. associate@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all bg-white"
                />
                <Mail
                  size={18}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Bottom Actions Row: Previous, View Bank List, Save & Continue */}
          <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            {/* Left Actions: Previous & View List */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/admin/master/plot")}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 text-xs sm:text-sm font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft size={16} />
                Previous
              </button>

              <button
                type="button"
                onClick={() => navigate("/admin/master/bank/list")}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:text-slate-900 hover:bg-slate-50 text-xs sm:text-sm font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
              >
                <List size={16} />
                View Bank List
              </button>
            </div>

            {/* Right Action: Save & Continue Button */}
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#700000] text-white text-xs sm:text-sm font-bold transition-all shadow-sm hover:shadow flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Saving to MongoDB...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>{editId ? "Update Bank Details" : "Save & Continue"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
