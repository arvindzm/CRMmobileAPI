import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import {
  User,
  Users,
  Building,
  Phone,
  CreditCard,
  Camera,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileText,
  Copy,
  Eye,
  EyeOff,
  Check,
  ShieldAlert,
  IndianRupee,
  Plus,
  Trash2,
} from "lucide-react";
import api, { API_ORIGIN } from "../../../../services/api";
import PermissionNav from "./PermissionNav";
import { setSessionCredentials } from "../../../../utils/sessionCredentialsStore";

const resolveUploadUrl = (path) => {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
};

// 11 Exact Office User Types as specified by business requirements
export const USER_TYPES = [
  "Admin",
  "Account",
  "Backoffice",
  "Sales Department",
  "Senior Development Manager",
  "Business Development Manager",
  "HR Department",
  "Direct",
  "ABM",
  "SDO",
  "Branch Manager",
];

// Today's date in YYYY-MM-DD
const getTodayDate = () => {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

export default function AddUser() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get("edit");

  const photoInputRef = useRef(null);
  const docScanInputRef = useRef(null);

  const [saving, setSaving] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [generatingCode, setGeneratingCode] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Success modal for displaying generated credentials after registration
  const [credentialsModal, setCredentialsModal] = useState({
    isOpen: false,
    employeeCode: "",
    loginId: "",
    password: "",
    name: "",
    userType: "",
    showPassword: true,
    copied: false,
  });

  // Form State
  const [formData, setFormData] = useState({
    // Personal Information
    employeeCode: "",
    joiningDate: getTodayDate(),
    userType: "Backoffice",
    fullName: "",
    mobileNo: "",
    emailId: "",
    dob: "",
    qualification: "",

    // Bank Details
    bankName: "",
    accountNo: "",
    ifscCode: "",

    // Emergency Contact
    contactPerson: "",
    contactNo: "",
    bloodGroup: "",

    // Identity & Photo
    documentType: "",
    documentNo: "",
    expiryDate: "",
    panNo: "",
    photo: "",
    documentScan: "",
    documentScanName: "",
  });

  // Initial Salary Structure State (new registration only)
  const [salaryForm, setSalaryForm] = useState({
    basicSalary: "",
    hra: "0",
    allowances: [{ name: "Conveyance Allowance", amount: "0" }],
    otherEarnings: [],
    deductions: [{ name: "PF / Professional Tax", amount: "0" }],
  });

  const addSalaryLine = (key) =>
    setSalaryForm((p) => ({ ...p, [key]: [...p[key], { name: "", amount: "0" }] }));

  const updateSalaryLine = (key, idx, field, val) =>
    setSalaryForm((p) => ({
      ...p,
      [key]: p[key].map((row, i) => (i === idx ? { ...row, [field]: val } : row)),
    }));

  const removeSalaryLine = (key, idx) =>
    setSalaryForm((p) => ({ ...p, [key]: p[key].filter((_, i) => i !== idx) }));

  const salaryPreview = (() => {
    const basic = Math.max(0, Number(salaryForm.basicSalary || 0));
    const hra = Math.max(0, Number(salaryForm.hra || 0));
    const allowSum = salaryForm.allowances.reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const otherSum = salaryForm.otherEarnings.reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const dedSum = salaryForm.deductions.reduce((s, r) => s + Math.max(0, Number(r.amount || 0)), 0);
    const gross = Math.round((basic + hra + allowSum + otherSum) * 100) / 100;
    const totalDed = Math.round(dedSum * 100) / 100;
    const net = Math.round(Math.max(0, gross - totalDed) * 100) / 100;
    return { gross, totalDed, net };
  })();

  // Fetch unique Employee Code preview from backend on new registration mount
  const fetchNewEmployeeCode = async () => {
    try {
      setGeneratingCode(true);
      const res = await api.get("/users/generate-code");
      if (res.data?.success && res.data.employeeCode) {
        setFormData((prev) => ({
          ...prev,
          employeeCode: res.data.employeeCode,
        }));
      }
    } catch (err) {
      console.error("Failed to generate employee code from backend:", err);
      // Fallback fallback format
      const fallbackCode = `EMP-${Math.floor(100000 + Math.random() * 900000)}`;
      setFormData((prev) => ({
        ...prev,
        employeeCode: fallbackCode,
      }));
    } finally {
      setGeneratingCode(false);
    }
  };

  // Load existing user details if editId is present, else fetch backend-generated code
  useEffect(() => {
    if (editId) {
      let isMounted = true;
      const loadUser = async () => {
        try {
          setLoadingEdit(true);
          const res = await api.get(`/users/${editId}`);
          if (res.data?.success && res.data.user && isMounted) {
            const u = res.data.user;
            setFormData({
              employeeCode: u.employeeCode || u.loginId || "",
              joiningDate: u.joiningDate || getTodayDate(),
              userType: u.userType || "Backoffice",
              fullName: u.name || "",
              mobileNo: u.phone || "",
              emailId: u.email || "",
              dob: u.dob || "",
              qualification: u.qualification || "",

              bankName: u.bankDetails?.bankName || "",
              accountNo: u.bankDetails?.accountNumber || "",
              ifscCode: u.bankDetails?.ifscCode || "",

              contactPerson: u.emergencyContact?.contactPerson || "",
              contactNo: u.emergencyContact?.contactNo || "",
              bloodGroup: u.emergencyContact?.bloodGroup || "",

              documentType: u.identity?.documentType || "",
              documentNo: u.identity?.documentNo || "",
              expiryDate: u.identity?.expiryDate || "",
              panNo: u.identity?.panNo || "",
              photo: u.identity?.photo || "",
              documentScan: u.identity?.documentScan || "",
              documentScanName: u.identity?.documentScan
                ? "Scanned Document"
                : "",
            });
          }
        } catch (err) {
          if (isMounted) {
            setFeedback({
              type: "error",
              message:
                err.response?.data?.message ||
                "Failed to load user details for editing.",
            });
          }
        } finally {
          if (isMounted) setLoadingEdit(false);
        }
      };

      loadUser();
      return () => {
        isMounted = false;
      };
    } else {
      fetchNewEmployeeCode();
    }
  }, [editId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle Photo File Upload to backend
  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({
        type: "error",
        message: "Please upload an image file (JPG, PNG, WEBP).",
      });
      return;
    }

    try {
      setUploadingPhoto(true);
      const data = new FormData();
      data.append("photo", file);
      if (formData.employeeCode) {
        data.append("employeeCode", formData.employeeCode);
      }

      const res = await api.post("/users/upload", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success && res.data.files?.photo) {
        setFormData((prev) => ({
          ...prev,
          photo: res.data.files.photo,
        }));
        setFeedback({
          type: "success",
          message: "Profile photo uploaded successfully.",
        });
      }
    } catch (err) {
      console.error("Photo Upload Error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to upload profile photo. Please try again.",
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Handle Document Scan Upload to backend
  const handleDocScanSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingDoc(true);
      const data = new FormData();
      data.append("documentScan", file);
      if (formData.employeeCode) {
        data.append("employeeCode", formData.employeeCode);
      }

      const res = await api.post("/users/upload", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success && res.data.files?.documentScan) {
        setFormData((prev) => ({
          ...prev,
          documentScan: res.data.files.documentScan,
          documentScanName: file.name,
        }));
        setFeedback({
          type: "success",
          message: "Document scan uploaded successfully.",
        });
      }
    } catch (err) {
      console.error("Document Scan Upload Error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to upload document scan. Please try again.",
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  const removePhoto = () => {
    setFormData((prev) => ({ ...prev, photo: "" }));
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const removeDocScan = () => {
    setFormData((prev) => ({
      ...prev,
      documentScan: "",
      documentScanName: "",
    }));
    if (docScanInputRef.current) docScanInputRef.current.value = "";
  };

  // Form Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    // Validate Required Fields
    if (!formData.joiningDate) {
      setFeedback({ type: "error", message: "Joining Date is required." });
      return;
    }
    if (!formData.userType) {
      setFeedback({ type: "error", message: "User Type is required." });
      return;
    }
    if (!formData.fullName.trim()) {
      setFeedback({ type: "error", message: "Full Name is required." });
      return;
    }
    if (!formData.mobileNo.trim()) {
      setFeedback({ type: "error", message: "Mobile Number is required." });
      return;
    }
    if (!formData.emailId.trim()) {
      setFeedback({ type: "error", message: "Email Id is required." });
      return;
    }

    if (!editId) {
      const basicNum = Number(salaryForm.basicSalary);
      if (!Number.isFinite(basicNum) || basicNum <= 0) {
        setFeedback({ type: "error", message: "Basic Salary is required and must be greater than 0." });
        return;
      }
      const hraNum = Number(salaryForm.hra === "" ? 0 : salaryForm.hra);
      if (!Number.isFinite(hraNum) || hraNum < 0) {
        setFeedback({ type: "error", message: "HRA must be a non-negative number." });
        return;
      }
      for (const [key, label] of [
        ["allowances", "Allowances"],
        ["otherEarnings", "Other Earnings"],
        ["deductions", "Deductions"],
      ]) {
        for (const row of salaryForm[key]) {
          const nm = String(row.name || "").trim();
          const amt = Number(row.amount === "" ? 0 : row.amount);
          if (!Number.isFinite(amt) || amt < 0) {
            setFeedback({ type: "error", message: `${label} amount must be non-negative.` });
            return;
          }
          if (!nm && amt > 0) {
            setFeedback({ type: "error", message: `Please enter a component name for ${label}.` });
            return;
          }
        }
      }
    }

    try {
      setSaving(true);

      const payload = {
        name: formData.fullName.trim(),
        employeeCode: formData.employeeCode.trim().toUpperCase(),
        joiningDate: formData.joiningDate,
        userType: formData.userType,
        phone: formData.mobileNo.trim(),
        email: formData.emailId.trim().toLowerCase(),
        dob: formData.dob,
        qualification: formData.qualification.trim(),

        bankDetails: {
          bankName: formData.bankName.trim(),
          accountNumber: formData.accountNo.trim(),
          ifscCode: formData.ifscCode.trim().toUpperCase(),
        },

        emergencyContact: {
          contactPerson: formData.contactPerson.trim(),
          contactNo: formData.contactNo.trim(),
          bloodGroup: formData.bloodGroup.trim(),
        },

        identity: {
          documentType: formData.documentType.trim(),
          documentNo: formData.documentNo.trim(),
          expiryDate: formData.expiryDate,
          panNo: formData.panNo.trim().toUpperCase(),
          photo: formData.photo,
          documentScan: formData.documentScan,
        },
      };

      if (editId) {
        const res = await api.put(`/users/${editId}`, payload);
        if (res.data?.success) {
          setFeedback({
            type: "success",
            message: `User '${formData.fullName}' updated successfully in database.`,
          });
          setTimeout(() => {
            navigate("/admin/permission/user-list");
          }, 1200);
        }
      } else {
        const cleanItems = (arr) =>
          arr
            .filter((x) => String(x.name || "").trim())
            .map((x) => ({
              name: String(x.name).trim(),
              amount: Math.round(Number(x.amount || 0) * 100) / 100,
            }));

        const res = await api.post("/users", {
          ...payload,
          salaryStructure: {
            effectiveFrom: formData.joiningDate,
            basicSalary: Math.round(Number(salaryForm.basicSalary) * 100) / 100,
            hra: Math.round(Number(salaryForm.hra || 0) * 100) / 100,
            allowances: cleanItems(salaryForm.allowances),
            otherEarnings: cleanItems(salaryForm.otherEarnings),
            deductions: cleanItems(salaryForm.deductions),
          },
        });
        if (res.data?.success) {
          // Registration succeeded! Present generated credentials in a modal
          const generatedPwd =
            res.data.generatedPassword ||
            res.data.credentials?.password ||
            "";
          const finalEmpCode =
            res.data.credentials?.employeeCode ||
            res.data.user?.employeeCode ||
            formData.employeeCode;
          const finalLoginId =
            res.data.credentials?.loginId ||
            res.data.user?.loginId ||
            finalEmpCode.toLowerCase();

          const createdUserId = res.data.user?.id || res.data.user?._id;
          if (createdUserId && generatedPwd) {
            setSessionCredentials(createdUserId, {
              employeeCode: finalEmpCode,
              loginId: finalLoginId,
              password: generatedPwd,
              name: formData.fullName,
              userType: formData.userType,
            });
          }

          setCredentialsModal({
            isOpen: true,
            employeeCode: finalEmpCode,
            loginId: finalLoginId,
            password: generatedPwd,
            name: formData.fullName,
            userType: formData.userType,
            showPassword: true,
            copied: false,
          });
        }
      }
    } catch (err) {
      console.error("Save User Error:", err);
      setFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to save employee registration. Please verify details.",
      });
    } finally {
      setSaving(false);
    }
  };

  const copyCredentialsToClipboard = () => {
    const credText = `AucTech Office Portal Login Credentials:
Employee Name: ${credentialsModal.name}
User Type: ${credentialsModal.userType}
Employee Code / Login ID: ${credentialsModal.employeeCode}
Password: ${credentialsModal.password}`;

    navigator.clipboard.writeText(credText);
    setCredentialsModal((prev) => ({ ...prev, copied: true }));
    setTimeout(() => {
      setCredentialsModal((prev) => ({ ...prev, copied: false }));
    }, 2500);
  };

  const resetFormForNextUser = () => {
    setCredentialsModal({
      isOpen: false,
      employeeCode: "",
      loginId: "",
      password: "",
      name: "",
      userType: "",
      showPassword: true,
      copied: false,
    });
    setFormData({
      employeeCode: "",
      joiningDate: getTodayDate(),
      userType: "Backoffice",
      fullName: "",
      mobileNo: "",
      emailId: "",
      dob: "",
      qualification: "",
      bankName: "",
      accountNo: "",
      ifscCode: "",
      contactPerson: "",
      contactNo: "",
      bloodGroup: "",
      documentType: "",
      documentNo: "",
      expiryDate: "",
      panNo: "",
      photo: "",
      documentScan: "",
      documentScanName: "",
    });
    setFeedback(null);
    fetchNewEmployeeCode();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 font-sans antialiased text-slate-800">
      {/* Submodule Navigation */}
      <PermissionNav />

      {/* Main Title & Context Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {editId ? "Edit Office User" : "Employee Registration"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {editId
              ? `Update employee profile and details for ${formData.fullName || "User"}.`
              : "Register office staff and generate system credentials with automatic Employee Code."}
          </p>
        </div>

        <Link
          to="/admin/permission/user-list"
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 shadow-2xs transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Users size={14} className="text-[#5A0000]" />
          View Office Users
        </Link>
      </div>

      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-start gap-3 text-xs sm:text-sm font-semibold transition-all ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80"
              : "bg-rose-50 text-rose-800 border border-rose-200/80"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2
              size={18}
              className="text-emerald-600 shrink-0 mt-0.5"
            />
          ) : (
            <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loadingEdit ? (
        <div className="py-24 bg-white rounded-2xl border border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="animate-spin text-[#6B1D2F]" size={36} />
          <span className="text-sm font-semibold">
            Loading user details from database...
          </span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* SECTION 1: Personal Information Card (Maroon Header) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            {/* Maroon Header Bar */}
            <div className="bg-[#6B1D2F] px-5 sm:px-6 py-3.5 flex items-center justify-between text-white">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
                  <User size={14} />
                </span>
                <h2 className="text-sm sm:text-base font-bold tracking-wide">
                  Personal Information
                </h2>
              </div>
              {!editId && (
                <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-0.5 rounded-full text-white/90">
                  Auto Credentials Mode
                </span>
              )}
            </div>

            {/* Card Content: 2 rows of 4 columns */}
            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* 1. Employee Code (Auto-generated by backend, strictly read-only) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Employee Code <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[10px] font-bold text-[#6B1D2F] bg-[#6B1D2F]/10 px-2 py-0.2 rounded">
                    Backend Auto
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    name="employeeCode"
                    value={formData.employeeCode}
                    readOnly
                    placeholder="Generating code..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-700 bg-slate-100 cursor-not-allowed select-all"
                    title="Employee Code is automatically generated and secured by the backend system."
                  />
                  {generatingCode && (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2">
                      <Loader2
                        size={15}
                        className="animate-spin text-[#6B1D2F]"
                      />
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Joining Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  Joining Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  name="joiningDate"
                  value={formData.joiningDate}
                  onChange={handleChange}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all cursor-pointer"
                />
              </div>

              {/* 3. User Type (Exact 11 dropdown options) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  User Type <span className="text-rose-500">*</span>
                </label>
                <select
                  name="userType"
                  value={formData.userType}
                  onChange={handleChange}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all cursor-pointer"
                >
                  {USER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* 4. Full Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="Enter employee full name"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all"
                />
              </div>

              {/* 5. Mobile No */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  Mobile No <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="mobileNo"
                  value={formData.mobileNo}
                  onChange={handleChange}
                  placeholder="10-digit mobile"
                  maxLength={10}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all"
                />
              </div>

              {/* 6. Email Id */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  Email Id <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="emailId"
                  value={formData.emailId}
                  onChange={handleChange}
                  placeholder="employee@auctech.com"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all"
                />
              </div>

              {/* 7. DOB (Optional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  DOB (Optional)
                </label>
                <input
                  type="date"
                  name="dob"
                  value={formData.dob}
                  onChange={handleChange}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all cursor-pointer"
                />
              </div>

              {/* 8. Qualification (Optional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 tracking-tight">
                  Qualification (Optional)
                </label>
                <input
                  type="text"
                  name="qualification"
                  value={formData.qualification}
                  onChange={handleChange}
                  placeholder="e.g. B.Tech, MBA, MCA"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6B1D2F]/20 focus:border-[#6B1D2F] bg-white transition-all"
                />
              </div>
            </div>
          </div>

          {/* SECTION 2: 3 Cards Grid (Bank Details, Emergency Contact, Identity & Photo) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
            {/* CARD 1: Bank Details (Ochre Header) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
              <div className="bg-[#B4832C] px-5 py-3.5 flex items-center gap-2.5 text-white">
                <Building size={16} />
                <h3 className="text-sm font-bold tracking-wide">Bank Details</h3>
              </div>
              <div className="p-5 sm:p-6 space-y-4 flex-1">
                {/* Bank Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    name="bankName"
                    value={formData.bankName}
                    onChange={handleChange}
                    placeholder="e.g. HDFC Bank, SBI"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* Account Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Account Number
                  </label>
                  <input
                    type="text"
                    name="accountNo"
                    value={formData.accountNo}
                    onChange={handleChange}
                    placeholder="Enter account number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* IFSC Code */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    name="ifscCode"
                    value={formData.ifscCode}
                    onChange={handleChange}
                    placeholder="e.g. HDFC0001234"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all uppercase"
                  />
                </div>
              </div>
            </div>

            {/* CARD 2: Emergency Contact (Ochre Header) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
              <div className="bg-[#B4832C] px-5 py-3.5 flex items-center gap-2.5 text-white">
                <Phone size={16} />
                <h3 className="text-sm font-bold tracking-wide">
                  Emergency Contact
                </h3>
              </div>
              <div className="p-5 sm:p-6 space-y-4 flex-1">
                {/* Contact Person */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    name="contactPerson"
                    value={formData.contactPerson}
                    onChange={handleChange}
                    placeholder="Name of contact"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* Contact Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    name="contactNo"
                    value={formData.contactNo}
                    onChange={handleChange}
                    placeholder="Emergency phone"
                    maxLength={10}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* Blood Group */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Blood Group
                  </label>
                  <input
                    type="text"
                    name="bloodGroup"
                    value={formData.bloodGroup}
                    onChange={handleChange}
                    placeholder="e.g. O+, A+, B+, AB+"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            {/* CARD 3: Identity & Photo (Ochre Header) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col">
              <div className="bg-[#B4832C] px-5 py-3.5 flex items-center gap-2.5 text-white">
                <CreditCard size={16} />
                <h3 className="text-sm font-bold tracking-wide">
                  Identity & Photo
                </h3>
              </div>
              <div className="p-5 sm:p-6 space-y-4 flex-1">
                {/* Document Type */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Document Type
                  </label>
                  <input
                    type="text"
                    name="documentType"
                    value={formData.documentType}
                    onChange={handleChange}
                    placeholder="Aadhaar / Voter ID / Passport"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* Document Number */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Document Number
                  </label>
                  <input
                    type="text"
                    name="documentNo"
                    value={formData.documentNo}
                    onChange={handleChange}
                    placeholder="Document number"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all"
                  />
                </div>

                {/* Row: Expiry Date + Pan No */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 tracking-tight">
                      Expiry Date
                    </label>
                    <input
                      type="date"
                      name="expiryDate"
                      value={formData.expiryDate}
                      onChange={handleChange}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 tracking-tight">
                      PAN Number
                    </label>
                    <input
                      type="text"
                      name="panNo"
                      value={formData.panNo}
                      onChange={handleChange}
                      placeholder="ABCDE1234F"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#B4832C]/20 focus:border-[#B4832C] bg-white transition-all uppercase"
                    />
                  </div>
                </div>

                {/* Photo Upload Box (Matches Reference Design) */}
                <div className="pt-1">
                  <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 flex flex-col items-center justify-center gap-2.5 bg-slate-50/60 relative group hover:border-[#B4832C]/50 transition-colors">
                    <div className="w-20 h-20 rounded-full bg-slate-200/80 border border-slate-300 flex items-center justify-center overflow-hidden shadow-inner">
                      {formData.photo ? (
                        <img
                          src={resolveUploadUrl(formData.photo)}
                          alt="Employee preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="text-slate-400 flex flex-col items-center">
                          <User size={38} className="text-slate-400" />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      disabled={uploadingPhoto}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 cursor-pointer pt-1 disabled:opacity-50"
                    >
                      {uploadingPhoto ? (
                        <>
                          <Loader2 size={14} className="animate-spin text-[#B4832C]" />
                          <span>Uploading Photo...</span>
                        </>
                      ) : (
                        <>
                          <Camera size={14} className="text-slate-600" />
                          <span>
                            {formData.photo ? "Change Photo" : "Upload Photo"}
                          </span>
                        </>
                      )}
                    </button>

                    {formData.photo && !uploadingPhoto && (
                      <button
                        type="button"
                        onClick={removePhoto}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove Photo
                      </button>
                    )}

                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Document Scan (Optional) */}
                <div className="space-y-1.5 pt-1">
                  <label className="text-xs font-bold text-slate-700 tracking-tight">
                    Document Scan (PDF or Image)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={docScanInputRef}
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleDocScanSelect}
                      disabled={uploadingDoc}
                      className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-slate-300 file:text-xs file:font-bold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 file:cursor-pointer cursor-pointer disabled:opacity-50"
                    />
                    {uploadingDoc && (
                      <Loader2
                        size={16}
                        className="animate-spin text-[#B4832C] shrink-0"
                      />
                    )}
                    {formData.documentScan && !uploadingDoc && (
                      <button
                        type="button"
                        onClick={removeDocScan}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer p-1"
                        title="Remove scan"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {formData.documentScan && (
                    <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-1">
                      <FileText size={12} />
                      <a
                        href={formData.documentScan}
                        target="_blank"
                        rel="noreferrer"
                        className="underline hover:text-emerald-900"
                      >
                        View Uploaded Document Scan
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 2B: Initial Salary Structure (New Registration Only) */}
          {!editId && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="bg-[#9E7618] px-5 py-3 flex items-center justify-between text-white">
                <h3 className="text-sm font-bold tracking-wide flex items-center gap-2">
                  <IndianRupee size={16} />
                  Initial Salary Structure (Revision #1)
                </h3>
                <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-0.5 rounded-full">
                  Effective: {formData.joiningDate || "Joining Date"}
                </span>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Basic Salary (₹) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      placeholder="e.g. 25000"
                      value={salaryForm.basicSalary}
                      onChange={(e) => setSalaryForm((p) => ({ ...p, basicSalary: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[#6B1D2F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      HRA (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={salaryForm.hra}
                      onChange={(e) => setSalaryForm((p) => ({ ...p, hra: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-[#6B1D2F]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                      Effective From (Auto)
                    </label>
                    <input
                      type="date"
                      readOnly
                      value={formData.joiningDate}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 cursor-not-allowed"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {[
                    ["allowances", "Allowances"],
                    ["otherEarnings", "Other Earnings"],
                    ["deductions", "Deductions"],
                  ].map(([key, label]) => (
                    <div key={key} className="border border-slate-200 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black uppercase text-slate-600">{label}</span>
                        <button
                          type="button"
                          onClick={() => addSalaryLine(key)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6B1D2F] cursor-pointer"
                        >
                          <Plus size={12} /> Add
                        </button>
                      </div>
                      {salaryForm[key].length === 0 ? (
                        <p className="text-[11px] text-slate-400">No items added</p>
                      ) : (
                        salaryForm[key].map((row, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              placeholder="Component Name"
                              value={row.name}
                              onChange={(e) => updateSalaryLine(key, idx, "name", e.target.value)}
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="Amount"
                              value={row.amount}
                              onChange={(e) => updateSalaryLine(key, idx, "amount", e.target.value)}
                              className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => removeSalaryLine(key, idx)}
                              className="text-rose-600 cursor-pointer p-1"
                              title="Remove"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                  <div>
                    <span className="text-slate-500 font-semibold">Gross Salary: </span>
                    <strong className="font-mono text-slate-900">₹{salaryPreview.gross.toLocaleString("en-IN")}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Total Deductions: </span>
                    <strong className="font-mono text-rose-700">₹{salaryPreview.totalDed.toLocaleString("en-IN")}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 font-semibold">Net Salary: </span>
                    <strong className="font-mono text-emerald-700">₹{salaryPreview.net.toLocaleString("en-IN")}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: Bottom Action Bar (Matches Reference Design) */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link
              to="/admin/permission/user-list"
              className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 hover:text-indigo-900 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Users size={15} />
              View User List
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-[#6B1D2F] hover:bg-[#521422] active:scale-[0.99] text-white text-xs font-bold tracking-wide shadow-md shadow-[#6B1D2F]/25 transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed shrink-0"
            >
              {saving ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Saving to Database...
                </>
              ) : (
                <>
                  <Save size={15} />
                  {editId ? "Update User" : "Save User"}
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* REGISTRATION SUCCESS & CREDENTIALS MODAL */}
      {credentialsModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150 space-y-5">
            {/* Modal Header */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                <CheckCircle2 size={26} />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-slate-900">
                  Office User Registered Successfully!
                </h3>
                <p className="text-xs text-slate-500">
                  Account has been created and saved in the MongoDB database.
                </p>
              </div>
            </div>

            {/* Credentials Card */}
            <div className="bg-slate-50 rounded-xl p-4 sm:p-5 border border-slate-200 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Employee Name
                </span>
                <span className="text-sm font-black text-slate-900">
                  {credentialsModal.name}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  User Type
                </span>
                <span className="text-xs font-black text-[#6B1D2F] bg-[#6B1D2F]/10 px-2 py-0.5 rounded">
                  {credentialsModal.userType}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Employee Code / Login ID
                </span>
                <span className="text-sm font-mono font-black text-[#5A0000]">
                  {credentialsModal.employeeCode}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Generated Password
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-black text-emerald-700 bg-white px-2.5 py-1 rounded border border-emerald-300">
                    {credentialsModal.showPassword
                      ? credentialsModal.password
                      : "••••••••"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCredentialsModal((p) => ({
                        ...p,
                        showPassword: !p.showPassword,
                      }))
                    }
                    className="p-1 rounded text-slate-500 hover:text-slate-800 cursor-pointer"
                    title={
                      credentialsModal.showPassword
                        ? "Hide password"
                        : "Show password"
                    }
                  >
                    {credentialsModal.showPassword ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Security Warning Notice */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-semibold leading-relaxed">
              <ShieldAlert size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span>
                Please copy or share these credentials with the employee. For security,
                the initial password is encrypted with bcrypt in the database and will not be displayed again.
              </span>
            </div>

            {/* Actions Toolbar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={copyCredentialsToClipboard}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-2xs transition-all cursor-pointer"
              >
                {credentialsModal.copied ? (
                  <>
                    <Check size={14} className="text-emerald-600" />
                    <span className="text-emerald-600">Credentials Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} className="text-slate-500" />
                    Copy Credentials
                  </>
                )}
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={resetFormForNextUser}
                  className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Register Another
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate("/admin/permission/user-list", {
                      state: {
                        newCredentials: {
                          employeeCode: credentialsModal.employeeCode,
                          loginId: credentialsModal.loginId,
                          password: credentialsModal.password,
                          name: credentialsModal.name,
                          userType: credentialsModal.userType,
                        },
                      },
                    })
                  }
                  className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-[#5A0000] hover:bg-[#450000] text-white text-xs font-black shadow-md shadow-[#5A0000]/20 transition-all cursor-pointer"
                >
                  Go to User List
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
