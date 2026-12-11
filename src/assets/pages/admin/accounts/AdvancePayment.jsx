import React, { useState, useEffect, useMemo } from "react";
import {
  CheckCircle2,
  AlertCircle,
  X,
  UserCheck,
  Landmark,
  ShieldCheck,
  HandCoins,
  Building2,
  Contact,
} from "lucide-react";
import api, { API_ORIGIN } from "../../../../services/api";

export default function AdvancePayment() {
  const [associates, setAssociates] = useState([]);
  const [banks, setBanks] = useState([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [memberLoginId, setMemberLoginId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [debitBankId, setDebitBankId] = useState("");
  const [bankName, setBankName] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [bankBranch, setBankBranch] = useState("");
  const [description, setDescription] = useState("");
  const [imgLoadError, setImgLoadError] = useState(false);

  useEffect(() => {
    const loadMasterData = async () => {
      const [directRes, levelRes, bankRes] = await Promise.allSettled([
        api.get("/associates"),
        api.get("/level-associates"),
        api.get("/banks"),
      ]);

      const listA =
        directRes.status === "fulfilled"
          ? directRes.value.data?.associates || []
          : [];
      const listB =
        levelRes.status === "fulfilled"
          ? levelRes.value.data?.associates ||
            levelRes.value.data?.levelAssociates ||
            levelRes.value.data?.data ||
            []
          : [];

      const merged = [...listA, ...listB].map((a) => ({
        code: String(a.associateCode || "").trim().toUpperCase(),
        name:
          a.fullName ||
          [a.firstName, a.lastName].filter(Boolean).join(" ") ||
          a.associateCode ||
          "",
        email: a.email || "",
        mobileNo: a.mobileNo || a.mobile || "",
        address: a.address || "",
        accountNo: a.accountNo || "",
        bankName: a.bankName || "",
        ifsc: a.ifsc || "",
        aadharNo: a.aadharNo || a.aadhaarNo || "",
        panNo: a.panNo || a.pan || "",
        profilePic: a.kycDocuments?.profilePic || a.profilePic || a.photo || "",
      }));

      const unique = Array.from(
        new Map(merged.filter((m) => m.code).map((m) => [m.code, m])).values()
      );
      setAssociates(unique);

      if (bankRes.status === "fulfilled") {
        const list =
          bankRes.value.data?.banks ||
          bankRes.value.data?.data ||
          (Array.isArray(bankRes.value.data) ? bankRes.value.data : []);
        setBanks(list);
      }
    };
    loadMasterData();
  }, []);

  const selectedMember = useMemo(() => {
    const code = memberLoginId.trim().toUpperCase();
    if (!code) return null;
    return associates.find((a) => a.code === code) || null;
  }, [associates, memberLoginId]);

  const handleDebitBankChange = (id) => {
    setDebitBankId(id);
    const found = banks.find((b) => String(b._id) === String(id));
    if (found) {
      setBankName(found.bankName || "");
      setBankBranch(found.branchName || found.branch || "");
    }
  };

  const resetForm = () => {
    setMemberLoginId("");
    setAmount("");
    setPaymentMode("");
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setDebitBankId("");
    setBankName("");
    setTransactionRef("");
    setTransactionDate(new Date().toISOString().slice(0, 10));
    setBankBranch("");
    setDescription("");
    setImgLoadError(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const cleanCode = memberLoginId.trim().toUpperCase();
    const amountNum = Number(amount);

    if (!cleanCode || !selectedMember) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Member Login ID found in the system.",
      });
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setFeedback({
        type: "error",
        text: "Valid advance amount (> 0) is required.",
      });
      return;
    }
    if (!paymentMode) {
      setFeedback({
        type: "error",
        text: "Please select a Payment Mode.",
      });
      return;
    }
    if (!paymentDate) {
      setFeedback({
        type: "error",
        text: "Payment Date is required.",
      });
      return;
    }
    if (paymentMode !== "Cash" && !transactionRef.trim()) {
      setFeedback({
        type: "error",
        text: `Transaction/Cheque No is required for ${paymentMode}.`,
      });
      return;
    }

    const debitObj = banks.find((b) => String(b._id) === String(debitBankId));
    const debitBankLabel = debitObj
      ? `${debitObj.bankName}${
          debitObj.accountNumber ? ` (${debitObj.accountNumber})` : ""
        }`
      : "";

    try {
      setSaving(true);
      const res = await api.post("/associates/admin/advances", {
        associateCode: cleanCode,
        amount: amountNum,
        paymentMode,
        paymentDate,
        debitBank: debitBankLabel,
        bankName: bankName.trim(),
        transactionRef: transactionRef.trim(),
        transactionDate,
        bankBranch: bankBranch.trim(),
        description: description.trim(),
        remarks: description.trim(),
      });

      if (res.data?.success) {
        const savedPic = res.data.advance?.profilePic;
        if (savedPic) {
          setAssociates((prev) =>
            prev.map((a) =>
              a.code === cleanCode ? { ...a, profilePic: savedPic } : a
            )
          );
        }
        setFeedback({
          type: "success",
          text: `${res.data.message || "Advance payment recorded."} (Ref: ${
            res.data.advance?.advanceNo || ""
          })`,
        });
        resetForm();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message || "Failed to record advance payment.",
      });
    } finally {
      setSaving(false);
    }
  };

  const profileImgSrc = selectedMember?.profilePic
    ? selectedMember.profilePic.startsWith("http")
      ? selectedMember.profilePic
      : `${API_ORIGIN}${
          selectedMember.profilePic.startsWith("/")
            ? selectedMember.profilePic
            : `/${selectedMember.profilePic}`
        }`
    : "";

  return (
    <div className="p-4 sm:p-6 space-y-5 bg-slate-50 min-h-full">
      <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Advance Payment Processing
      </h1>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <AlertCircle size={16} />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Top Section: Member Lookup + Quick Information Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Left Card: Member Lookup */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
            <div className="bg-[#5A0000] text-white px-5 py-3 font-bold text-sm">
              Member Lookup
            </div>
            <div className="p-5 space-y-4 flex-1 flex flex-col">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Member Login ID <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  list="advance-member-ids"
                  value={memberLoginId}
                  onChange={(e) => {
                    setMemberLoginId(e.target.value);
                    setImgLoadError(false);
                  }}
                  placeholder="Enter ID"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
                />
                <datalist id="advance-member-ids">
                  {associates.map((a) => (
                    <option key={a.code} value={a.code}>
                      {a.name}
                    </option>
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Member Name
                </label>
                <input
                  type="text"
                  readOnly
                  value={selectedMember?.name || ""}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-700"
                />
              </div>

              <div className="pt-2 flex flex-col items-center justify-center flex-1">
                <div className="w-24 h-24 rounded-full border-2 border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                  {profileImgSrc && !imgLoadError ? (
                    <img
                      src={profileImgSrc}
                      alt={selectedMember?.name || "Profile"}
                      onError={() => setImgLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserCheck size={32} className="text-slate-400" />
                  )}
                </div>
                <span className="text-[11px] text-slate-400 mt-2">
                  Member Profile Image
                </span>
              </div>
            </div>
          </div>

          {/* Right Card: Quick Information Summary */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-[#C89B3C] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
              <Contact size={16} />
              <span>Quick Information Summary</span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Contact Details */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 border-b border-slate-100 pb-1.5">
                    <Contact size={14} className="text-blue-700" />
                    <span>Contact Details</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Email Address
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.email || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.mobileNo || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Residential Address
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.address || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                </div>

                {/* Banking Information */}
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 border-b border-slate-100 pb-1.5">
                    <Landmark size={14} />
                    <span>Banking Information</span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.accountNo || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.bankName || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.ifsc || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                </div>
              </div>

              {/* KYC Documents */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#C89B3C] border-b border-slate-100 pb-1.5">
                  <ShieldCheck size={14} />
                  <span>KYC Documents</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Aadhar Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.aadharNo || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      PAN Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={selectedMember?.panNo || ""}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50/70 text-slate-700"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Card: Payment Details Entry */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="bg-[#5A0000] text-white px-5 py-3 flex items-center gap-2 font-bold text-sm">
            <HandCoins size={16} />
            <span>Payment Details Entry</span>
          </div>

          <div className="p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Amount <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Mode <span className="text-rose-600">*</span>
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                >
                  <option value="">Select Payment Mode</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="NEFT/RTGS">NEFT/RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Payment Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Debit To Bank
                </label>
                <select
                  value={debitBankId}
                  onChange={(e) => handleDebitBankChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                >
                  <option value="">Select Bank</option>
                  {banks.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.bankName}
                      {b.accountNumber ? ` (${b.accountNumber})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Bank Transaction Info Sub-box */}
            <div className="bg-slate-50/80 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-600">
                <Building2 size={14} />
                <span>Bank Transaction Info</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="Enter Bank Name"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Transaction/Cheque No
                  </label>
                  <input
                    type="text"
                    value={transactionRef}
                    onChange={(e) => setTransactionRef(e.target.value)}
                    placeholder="Enter Number"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Transaction Date
                  </label>
                  <input
                    type="date"
                    value={transactionDate}
                    onChange={(e) => setTransactionDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Bank Branch
                  </label>
                  <input
                    type="text"
                    value={bankBranch}
                    onChange={(e) => setBankBranch(e.target.value)}
                    placeholder="Enter Branch"
                    className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#5A0000]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Description / Narration
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Enter payment description..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#5A0000]"
              />
            </div>

            <div className="flex justify-center pt-1">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#2e7d32] hover:bg-[#1b5e20] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60"
              >
                <CheckCircle2 size={16} />
                <span>{saving ? "Submitting..." : "Submit Advance Payment"}</span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
