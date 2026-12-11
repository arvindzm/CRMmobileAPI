import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  X,
  Ban,
  Edit2,
} from "lucide-react";
import api from "../../../../services/api";

const formatINR = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

const MODE_OPTIONS = [
  "Cash",
  "Bank Transfer",
  "NEFT/RTGS",
  "UPI",
  "Cheque",
  "Online",
];

export default function AccountVoucherManager({
  mode = "expense", // "expense" | "income"
  title,
  subtitle,
  icon: Icon,
}) {
  const isExpense = mode === "expense";
  const endpoint = isExpense ? "/accounts/expenses" : "/accounts/other-incomes";
  const dateField = isExpense ? "expenseDate" : "incomeDate";
  const partyField = isExpense ? "paidTo" : "receivedFrom";
  const partyLabel = isExpense ? "Paid To" : "Received From";
  const refField = isExpense ? "voucherNo" : "receiptNo";
  const listKey = isExpense ? "expenses" : "incomes";

  const [records, setRecords] = useState([]);
  const [totalActive, setTotalActive] = useState(0);
  const [accountHeads, setAccountHeads] = useState([]);
  const [banks, setBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [filterHeadId, setFilterHeadId] = useState("");
  const [search, setSearch] = useState("");

  // Form
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().slice(0, 10),
    accountHeadId: "",
    amount: "",
    paymentMode: "Cash",
    bankId: "",
    referenceNo: "",
    party: "",
    remarks: "",
  });

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const [headsRes, banksRes] = await Promise.all([
          api.get("/account-heads").catch(() => ({ data: { accountHeads: [] } })),
          api.get("/banks").catch(() => ({ data: { banks: [] } })),
        ]);
        const allHeads = headsRes.data?.accountHeads || [];
        const preferred = allHeads.filter((h) =>
          isExpense
            ? String(h.headType || "").toLowerCase().includes("expense")
            : String(h.headType || "").toLowerCase().includes("income")
        );
        setAccountHeads(preferred.length > 0 ? preferred : allHeads);
        setBanks(banksRes.data?.banks || []);
      } catch {
        // ignore meta errors
      }
    };
    loadMeta();
  }, [isExpense]);

  const fetchRecords = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;
      if (filterHeadId) params.accountHeadId = filterHeadId;
      if (search.trim()) params.search = search.trim();

      const res = await api.get(endpoint, { params });
      if (res.data?.success) {
        setRecords(res.data[listKey] || []);
        setTotalActive(res.data.totalActiveAmount || 0);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || `Failed to load ${title}.`,
      });
    } finally {
      setLoading(false);
    }
  }, [endpoint, listKey, fromDate, toDate, filterHeadId, search, title]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      date: new Date().toISOString().slice(0, 10),
      accountHeadId: "",
      amount: "",
      paymentMode: "Cash",
      bankId: "",
      referenceNo: "",
      party: "",
      remarks: "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const amt = Number(formData.amount);
    if (!formData.date) {
      setFeedback({ type: "error", text: "Date is required." });
      return;
    }
    if (!formData.accountHeadId) {
      setFeedback({ type: "error", text: "Please select an Account Head." });
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setFeedback({ type: "error", text: "Valid amount (> 0) is required." });
      return;
    }
    if (formData.paymentMode !== "Cash" && !formData.referenceNo.trim()) {
      setFeedback({
        type: "error",
        text: `Reference number is required for ${formData.paymentMode}.`,
      });
      return;
    }

    const payload = {
      [dateField]: formData.date,
      accountHeadId: formData.accountHeadId,
      amount: amt,
      paymentMode: formData.paymentMode,
      bankId: formData.bankId || null,
      referenceNo: formData.referenceNo.trim(),
      [partyField]: formData.party.trim(),
      remarks: formData.remarks.trim(),
    };

    try {
      setSaving(true);
      const res = editingId
        ? await api.put(`${endpoint}/${editingId}`, payload)
        : await api.post(endpoint, payload);

      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Saved successfully.",
        });
        resetForm();
        fetchRecords();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to save record.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (rec) => {
    setEditingId(rec._id);
    setFormData({
      date: (rec[dateField] || "").slice(0, 10),
      accountHeadId: rec.accountHeadId || "",
      amount: String(rec.amount || ""),
      paymentMode: rec.paymentMode || "Cash",
      bankId: rec.bankId || "",
      referenceNo: rec.referenceNo || "",
      party: rec[partyField] || "",
      remarks: rec.remarks || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelRecord = async () => {
    if (!cancelTarget || !cancelReason.trim()) return;
    try {
      setSaving(true);
      const res = await api.patch(`${endpoint}/${cancelTarget._id}/cancel`, {
        reason: cancelReason.trim(),
      });
      if (res.data?.success) {
        setFeedback({
          type: "success",
          text: res.data.message || "Record cancelled.",
        });
        setCancelTarget(null);
        setCancelReason("");
        fetchRecords();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to cancel record.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            {Icon && <Icon className="text-[#5A0000]" size={24} />}
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2 text-right">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">
            Total Active {isExpense ? "Expenses" : "Other Income"}
          </div>
          <div className="text-lg font-extrabold text-[#5A0000]">
            {formatINR(totalActive)}
          </div>
        </div>
      </div>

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

      {/* Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">
            {editingId ? `Edit ${title}` : `New ${title}`}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Date <span className="text-rose-600">*</span>
            </label>
            <input
              type="date"
              value={formData.date}
              onChange={(e) =>
                setFormData((p) => ({ ...p, date: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Account Head <span className="text-rose-600">*</span>
            </label>
            <select
              value={formData.accountHeadId}
              onChange={(e) =>
                setFormData((p) => ({ ...p, accountHeadId: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">-- Select Account Head --</option>
              {accountHeads.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.headType})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Amount (₹) <span className="text-rose-600">*</span>
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={formData.amount}
              onChange={(e) =>
                setFormData((p) => ({ ...p, amount: e.target.value }))
              }
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Payment Mode <span className="text-rose-600">*</span>
            </label>
            <select
              value={formData.paymentMode}
              onChange={(e) =>
                setFormData((p) => ({ ...p, paymentMode: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              {MODE_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Reference No {formData.paymentMode !== "Cash" && "*"}
            </label>
            <input
              type="text"
              value={formData.referenceNo}
              onChange={(e) =>
                setFormData((p) => ({ ...p, referenceNo: e.target.value }))
              }
              placeholder="UTR / Cheque / Ref"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Bank (Optional)
            </label>
            <select
              value={formData.bankId}
              onChange={(e) =>
                setFormData((p) => ({ ...p, bankId: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="">-- Select Bank --</option>
              {banks.map((b) => (
                <option key={b._id || b.id} value={b._id || b.id}>
                  {b.bankName || b.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {partyLabel}
            </label>
            <input
              type="text"
              value={formData.party}
              onChange={(e) =>
                setFormData((p) => ({ ...p, party: e.target.value }))
              }
              placeholder={`Enter ${partyLabel.toLowerCase()} name`}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Remarks
            </label>
            <input
              type="text"
              value={formData.remarks}
              onChange={(e) =>
                setFormData((p) => ({ ...p, remarks: e.target.value }))
              }
              placeholder="Description / notes"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#5A0000] text-white text-xs font-bold hover:bg-[#420000] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Plus size={14} />
            )}
            {editingId ? "Update Entry" : `Save ${title}`}
          </button>
        </div>
      </form>

      {/* Filters + Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search voucher, party, ref..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg"
          />
          <select
            value={filterHeadId}
            onChange={(e) => setFilterHeadId(e.target.value)}
            className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white"
          >
            <option value="">All Account Heads</option>
            {accountHeads.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={fetchRecords}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 size={18} className="animate-spin" />
            Loading records...
          </div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-sm">
            No records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] font-bold">
                <tr>
                  <th className="px-4 py-3">Voucher / Receipt</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Account Head</th>
                  <th className="px-4 py-3">{partyLabel}</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Mode / Ref</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {r[refField]}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(r[dateField])}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {r.accountHeadName}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {r[partyField] || "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatINR(r.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.paymentMode}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.referenceNo || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          r.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.status === "Active" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleEdit(r)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="Edit"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTarget(r);
                              setCancelReason("");
                            }}
                            className="p-1.5 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50"
                            title="Cancel"
                          >
                            <Ban size={13} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Voided</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Cancel {cancelTarget[refField]}
            </h3>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Enter cancellation reason..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Close
              </button>
              <button
                type="button"
                disabled={saving || !cancelReason.trim()}
                onClick={handleCancelRecord}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
