import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Users,
  MapPin,
  Calculator,
  Star,
  CreditCard,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  X,
} from "lucide-react";
import api from "../../../../services/api";

const PAYMENT_MODES = [
  "Cash",
  "Cheque",
  "Online",
  "NEFT/RTGS",
  "UPI",
  "Bank Transfer",
  "Demand Draft",
];

const PAYMENT_PLANS = [
  "Down Payment",
  "EMI / Installment",
  "Construction Linked",
  "Flexi Plan",
  "Full Payment",
];

export default function PlotBookingForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefillAppliedRef = useRef(false);

  // Master Data loaded from MongoDB
  const [loadingMasters, setLoadingMasters] = useState(true);
  const [sites, setSites] = useState([]);
  const [sectors, setSectors] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [availablePlots, setAvailablePlots] = useState([]);
  const [plcList, setPlcList] = useState([]);
  const [bankList, setBankList] = useState([]);

  // Loading indicators for cascading dropdowns & lookups
  const [loadingPlots, setLoadingPlots] = useState(false);
  const [plotLookupState, setPlotLookupState] = useState({
    status: "idle", // idle | checking | available | unavailable | not_found | ambiguous
    message: "",
  });
  const [lookingUpCustomer, setLookingUpCustomer] = useState(false);
  const [lookingUpAssociate, setLookingUpAssociate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const plotLookupTimerRef = useRef(null);
  const plotLookupSeqRef = useRef(0);

  // Success & Error feedback
  const [feedback, setFeedback] = useState(null);
  const [createdBooking, setCreatedBooking] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    // Section 1: Customer & Associate Information
    customerId: "",
    customerName: "",
    associateId: "",
    associateName: "",

    // Section 2: Site & Plot Selection
    selectedSite: "",
    selectedSector: "",
    selectedBlock: "",
    selectedPlotNumber: "",
    selectedPlotDoc: null,

    // Auto-populated Plot Specs from DB
    actualPlotAmount: 0,
    actualPlotRate: 0,
    plotSize: "",
    dimension: "",
    areaSqFt: 0,

    // Section 3: Pricing & Charges
    plotRate: 0,
    developmentCharge: 0,
    discount: 0,

    // Section 4: PLC Selection (Map of plcId -> boolean)
    selectedPlcs: {},

    // Section 5: Payment Details
    bookingDate: new Date().toISOString().slice(0, 10),
    payAmount: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    paymentMode: "Cash",
    paymentPlan: "Full Payment",
    noOfEmi: "0",
    firstEmiDueDate: (() => {
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      return d.toISOString().slice(0, 10);
    })(),
    debitToBankId: "",
    debitToBankName: "",

    // Footer
    sendSms: true,
  });

  // 1. Initial Load of Master Options from MongoDB
  const loadInitialMasters = useCallback(async () => {
    setLoadingMasters(true);
    try {
      const [filterRes, plcRes, bankRes] = await Promise.allSettled([
        api.get("/plots/filters-meta"),
        api.get("/plc"),
        api.get("/banks"),
      ]);

      if (filterRes.status === "fulfilled" && filterRes.value.data?.success) {
        const meta = filterRes.value.data.filtersMeta || {};
        setSites(meta.sites || []);
        setSectors(meta.sectors || []);
        setBlocks(meta.blocks || []);
      }

      if (plcRes.status === "fulfilled" && plcRes.value.data?.success) {
        const plcs = plcRes.value.data.plcs || [];
        setPlcList(plcs);
      }

      if (bankRes.status === "fulfilled" && bankRes.value.data?.success) {
        const banks = bankRes.value.data.banks || [];
        setBankList(banks);
      }
    } catch (err) {
      console.error("Failed to load initial master data:", err);
      setFeedback({
        type: "error",
        message: "Unable to load initial master data from database.",
      });
    } finally {
      setLoadingMasters(false);
    }
  }, []);

  useEffect(() => {
    loadInitialMasters();
  }, [loadInitialMasters]);

  // Pre-select plot when navigated from Sales Availability Workspace ("Book this plot")
  useEffect(() => {
    const navState = location.state;
    if (
      !navState?.fromPlotOverview ||
      !navState?.plotId ||
      loadingMasters ||
      prefillAppliedRef.current
    ) {
      return;
    }

    prefillAppliedRef.current = true;
    let cancelled = false;

    const applyPlotPrefill = async () => {
      try {
        // Fresh backend availability check (never trust stale navigation state alone)
        const detailRes = await api.get(
          `/plot-overview/plots/${encodeURIComponent(navState.plotId)}`
        );
        const live = detailRes.data?.data;
        if (cancelled) return;

        const liveStatus = String(
          live?.bookingStatus || live?.plotStatus || ""
        ).trim();
        if (liveStatus.toLowerCase() !== "available") {
          setFeedback({
            type: "error",
            message: `Plot ${
              live?.plotNumber || navState.plotNumber || ""
            } is no longer Available (current status: ${
              liveStatus || "Unavailable"
            }). Please select another plot.`,
          });
          return;
        }

        const rawSite = String(live?.projectName || navState.siteName || "").trim();
        const matchedSite =
          sites.find((s) => s.toLowerCase() === rawSite.toLowerCase()) || rawSite;
        if (!matchedSite) return;

        // Wait for cascading sectors/blocks and inventory for the selected site
        const rawSector = String(live?.sectorName ?? navState.sectorName ?? "").trim();
        const rawBlock = String(live?.blockName ?? navState.blockName ?? "").trim();

        const [metaRes, invRes] = await Promise.all([
          api.get(`/plots/filters-meta?site=${encodeURIComponent(matchedSite)}`),
          api.get(
            `/plots/inventory?site=${encodeURIComponent(matchedSite)}${
              rawSector ? `&sector=${encodeURIComponent(rawSector)}` : ""
            }${rawBlock ? `&block=${encodeURIComponent(rawBlock)}` : ""}`
          ),
        ]);
        if (cancelled) return;

        const nextSectors = metaRes.data?.filtersMeta?.sectors || [];
        let nextBlocks = metaRes.data?.filtersMeta?.blocks || [];
        const matchedSector =
          nextSectors.find((s) => s.toLowerCase() === rawSector.toLowerCase()) ||
          rawSector;

        if (matchedSector) {
          try {
            const secMeta = await api.get(
              `/plots/filters-meta?site=${encodeURIComponent(
                matchedSite
              )}&sector=${encodeURIComponent(matchedSector)}`
            );
            if (!cancelled && secMeta.data?.success) {
              nextBlocks = secMeta.data.filtersMeta?.blocks || nextBlocks;
            }
          } catch {
            // Keep site-level blocks if sector meta fails
          }
        }
        if (cancelled) return;

        const matchedBlock =
          nextBlocks.find((b) => b.toLowerCase() === rawBlock.toLowerCase()) ||
          rawBlock;

        const invPlots = (invRes.data?.plots || []).filter(
          (p) => p.status !== "Booked" && p.status !== "Registered"
        );
        const targetPlot = invPlots.find(
          (p) => String(p._id || p.id) === String(navState.plotId)
        );

        setSectors(nextSectors);
        setBlocks(nextBlocks);
        setAvailablePlots(invPlots);

        if (!targetPlot || String(targetPlot.status || "").toLowerCase() !== "available") {
          setFeedback({
            type: "error",
            message: `Plot ${
              live?.plotNumber || navState.plotNumber || ""
            } is no longer Available in inventory. Please verify availability.`,
          });
          return;
        }

        const rate = Number(targetPlot.plotRate || targetPlot.ratePerSqFt || 0);
        const area = Number(targetPlot.areaSqFt || 0);
        const actualAmt = Number(
          targetPlot.totalAmount || targetPlot.basicAmount || area * rate || 0
        );
        let dimensionStr = targetPlot.dimension || "";
        if (!dimensionStr && targetPlot.facing) {
          dimensionStr = `${targetPlot.facing} Facing`;
        }
        let totalSizeStr = targetPlot.totalPlotSize || targetPlot.plotSize || "";
        if (!totalSizeStr && area > 0) {
          totalSizeStr = `${area} ${targetPlot.unit || "Sq/Ft"}`;
        }
        const initialPlcMap = {};
        if (Array.isArray(targetPlot.applicablePlcs)) {
          targetPlot.applicablePlcs.forEach((p) => {
            const plcIdStr = String(p.plcId || p._id || "");
            if (plcIdStr) initialPlcMap[plcIdStr] = true;
          });
        }

        setFormData((prev) => ({
          ...prev,
          selectedSite: matchedSite,
          selectedSector: matchedSector,
          selectedBlock: matchedBlock,
          selectedPlotNumber: targetPlot.plotNumber,
          selectedPlotDoc: targetPlot,
          actualPlotAmount: actualAmt,
          actualPlotRate: rate,
          plotSize: totalSizeStr,
          dimension: dimensionStr,
          areaSqFt: area,
          plotRate: rate,
          selectedPlcs: initialPlcMap,
        }));
        setPlotLookupState({
          status: "available",
          message: `Plot ${targetPlot.plotNumber} is Available.`,
        });
      } catch (err) {
        if (!cancelled) {
          setFeedback({
            type: "error",
            message:
              err.response?.data?.message ||
              "Unable to verify plot availability from Sales Workspace.",
          });
        }
      }
    };

    applyPlotPrefill();
    return () => {
      cancelled = true;
    };
  }, [location.state, loadingMasters, sites]);

  // Fetch available plots for current location selection
  const fetchPlotsForLocation = useCallback(async (site, sector, block) => {
    if (!site) {
      setAvailablePlots([]);
      return;
    }
    setLoadingPlots(true);
    try {
      let url = `/plots/inventory?site=${encodeURIComponent(site)}`;
      if (sector) url += `&sector=${encodeURIComponent(sector)}`;
      if (block) url += `&block=${encodeURIComponent(block)}`;

      const res = await api.get(url);
      if (res.data?.success) {
        // Exclude plots that are already booked or registered
        const plots = (res.data.plots || []).filter(
          (p) => p.status !== "Booked" && p.status !== "Registered"
        );
        setAvailablePlots(plots);
      }
    } catch (err) {
      console.error("Failed to load plots:", err);
    } finally {
      setLoadingPlots(false);
    }
  }, []);

  // 2. Cascading location changes
  const handleSiteChange = async (e) => {
    const siteVal = e.target.value;
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    plotLookupSeqRef.current += 1;
    setPlotLookupState({ status: "idle", message: "" });
    setFormData((prev) => ({
      ...prev,
      selectedSite: siteVal,
      selectedSector: "",
      selectedBlock: "",
      selectedPlotNumber: "",
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      selectedPlcs: {},
    }));
    setSectors([]);
    setBlocks([]);
    setAvailablePlots([]);

    if (!siteVal) return;

    // Load available plots and cascading sectors
    fetchPlotsForLocation(siteVal, "", "");

    try {
      const res = await api.get(`/plots/filters-meta?site=${encodeURIComponent(siteVal)}`);
      if (res.data?.success) {
        setSectors(res.data.filtersMeta?.sectors || []);
        setBlocks(res.data.filtersMeta?.blocks || []);
      }
    } catch (err) {
      console.warn("Failed to update cascading sectors for site:", err);
    }
  };

  const handleSectorChange = async (e) => {
    const sectorVal = e.target.value;
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    plotLookupSeqRef.current += 1;
    setPlotLookupState({ status: "idle", message: "" });
    setFormData((prev) => ({
      ...prev,
      selectedSector: sectorVal,
      selectedBlock: "",
      selectedPlotNumber: "",
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      selectedPlcs: {},
    }));
    setBlocks([]);

    if (!formData.selectedSite) return;

    // Load plots for site + sector
    fetchPlotsForLocation(formData.selectedSite, sectorVal, "");

    if (sectorVal) {
      try {
        const res = await api.get(
          `/plots/filters-meta?site=${encodeURIComponent(formData.selectedSite)}&sector=${encodeURIComponent(sectorVal)}`
        );
        if (res.data?.success) {
          setBlocks(res.data.filtersMeta?.blocks || []);
        }
      } catch (err) {
        console.warn("Failed to update cascading blocks for sector:", err);
      }
    }
  };

  const handleBlockChange = async (e) => {
    const blockVal = e.target.value;
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    plotLookupSeqRef.current += 1;
    setPlotLookupState({ status: "idle", message: "" });
    setFormData((prev) => ({
      ...prev,
      selectedBlock: blockVal,
      selectedPlotNumber: "",
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      selectedPlcs: {},
    }));

    if (!formData.selectedSite) return;
    // Load plots for site + sector + block
    fetchPlotsForLocation(formData.selectedSite, formData.selectedSector, blockVal);
  };

  const clearPlotSpecs = useCallback((keepPlotNumber = true) => {
    setFormData((prev) => ({
      ...prev,
      selectedPlotNumber: keepPlotNumber ? prev.selectedPlotNumber : "",
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      selectedPlcs: {},
    }));
  }, []);

  const applyVerifiedPlotSpecs = useCallback((plotDoc) => {
    const rate = Number(plotDoc.plotRate || plotDoc.ratePerSqFt || 0);
    const area = Number(plotDoc.areaSqFt || 0);
    const actualAmt = Number(
      plotDoc.totalAmount || plotDoc.basicAmount || area * rate || 0
    );

    let dimensionStr = plotDoc.dimension || "";
    if (!dimensionStr && plotDoc.facing) {
      dimensionStr = `${plotDoc.facing} Facing`;
    }

    let totalSizeStr = plotDoc.totalPlotSize || plotDoc.plotSize || "";
    if (!totalSizeStr && area > 0) {
      totalSizeStr = `${area} ${plotDoc.unit || "Sq/Ft"}`;
    }

    const initialPlcMap = {};
    if (Array.isArray(plotDoc.applicablePlcs)) {
      plotDoc.applicablePlcs.forEach((p) => {
        const plcIdStr = String(p.plcId || p._id || "");
        if (plcIdStr) initialPlcMap[plcIdStr] = true;
      });
    }

    setFormData((prev) => ({
      ...prev,
      selectedPlotNumber: plotDoc.plotNumber,
      selectedPlotDoc: plotDoc,
      selectedSite: prev.selectedSite || plotDoc.siteName || "",
      selectedSector: prev.selectedSector || plotDoc.sectorName || "",
      selectedBlock: prev.selectedBlock || plotDoc.blockName || "",
      actualPlotAmount: actualAmt,
      actualPlotRate: rate,
      plotSize: totalSizeStr,
      dimension: dimensionStr,
      areaSqFt: area,
      plotRate: rate,
      selectedPlcs: initialPlcMap,
    }));
  }, []);

  // 3. Verify manually entered Plot Number against live database inventory
  const verifyManualPlotNumber = useCallback(
    async (rawPlotNo, overrides = {}) => {
      const cleanNo = String(rawPlotNo ?? "").trim();
      const targetSite =
        overrides.site !== undefined ? overrides.site : formData.selectedSite;
      const targetSector =
        overrides.sector !== undefined ? overrides.sector : formData.selectedSector;
      const targetBlock =
        overrides.block !== undefined ? overrides.block : formData.selectedBlock;

      if (!targetSite || !cleanNo) {
        clearPlotSpecs(Boolean(cleanNo));
        setPlotLookupState({ status: "idle", message: "" });
        return null;
      }

      const reqId = ++plotLookupSeqRef.current;
      setPlotLookupState({
        status: "checking",
        message: "Checking live plot availability...",
      });

      try {
        let url = `/plots/inventory?site=${encodeURIComponent(
          targetSite
        )}&plotNumber=${encodeURIComponent(cleanNo)}`;
        if (targetSector) url += `&sector=${encodeURIComponent(targetSector)}`;
        if (targetBlock) url += `&block=${encodeURIComponent(targetBlock)}`;

        const res = await api.get(url);
        if (reqId !== plotLookupSeqRef.current) return null;

        const plots = res.data?.plots || [];
        const exactMatches = plots.filter(
          (p) =>
            String(p.plotNumber || "").trim().toLowerCase() ===
            cleanNo.toLowerCase()
        );

        if (exactMatches.length === 0) {
          clearPlotSpecs(true);
          setPlotLookupState({
            status: "not_found",
            message: `Plot "${cleanNo.toUpperCase()}" was not found in selected location.`,
          });
          return null;
        }

        if (exactMatches.length > 1) {
          clearPlotSpecs(true);
          const missing =
            !targetSector && !targetBlock
              ? "Sector and Block"
              : !targetSector
              ? "Sector"
              : !targetBlock
              ? "Block"
              : "exact Sector/Block";
          setPlotLookupState({
            status: "ambiguous",
            message: `Multiple plots match "${cleanNo.toUpperCase()}" (${
              exactMatches.length
            } found). Please select ${missing}.`,
          });
          return null;
        }

        const matched = exactMatches[0];
        if (String(matched.status || "").trim() !== "Available") {
          clearPlotSpecs(true);
          setPlotLookupState({
            status: "unavailable",
            message: `Plot ${matched.plotNumber} is currently "${
              matched.status || "Unavailable"
            }" and cannot be booked.`,
          });
          return null;
        }

        applyVerifiedPlotSpecs(matched);
        setPlotLookupState({
          status: "available",
          message: `Plot ${matched.plotNumber} is Available.`,
        });
        return matched;
      } catch (err) {
        if (reqId !== plotLookupSeqRef.current) return null;
        clearPlotSpecs(true);
        setPlotLookupState({
          status: "not_found",
          message:
            err.response?.data?.message || "Failed to verify plot availability.",
        });
        return null;
      }
    },
    [
      formData.selectedSite,
      formData.selectedSector,
      formData.selectedBlock,
      clearPlotSpecs,
      applyVerifiedPlotSpecs,
    ]
  );

  const handlePlotNumberChange = (e) => {
    const val = e.target.value;
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    plotLookupSeqRef.current += 1;

    setFormData((prev) => ({
      ...prev,
      selectedPlotNumber: val,
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      selectedPlcs: {},
    }));

    const clean = val.trim();
    if (!formData.selectedSite || !clean) {
      setPlotLookupState({ status: "idle", message: "" });
      return;
    }

    setPlotLookupState({
      status: "checking",
      message: "Checking live plot availability...",
    });

    plotLookupTimerRef.current = setTimeout(() => {
      verifyManualPlotNumber(val);
    }, 350);
  };

  const handlePlotNumberImmediateVerify = () => {
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    if (formData.selectedSite && formData.selectedPlotNumber.trim()) {
      verifyManualPlotNumber(formData.selectedPlotNumber);
    }
  };

  // Customer ID Lookup from MongoDB
  const handleCustomerLookup = async (codeToLookup) => {
    const code = (codeToLookup !== undefined ? codeToLookup : formData.customerId).trim();
    if (!code) return;

    setLookingUpCustomer(true);
    try {
      const res = await api.get(`/customers/lookup/${encodeURIComponent(code)}`);
      if (res.data?.success && res.data.customer) {
        const cust = res.data.customer;
        setFormData((prev) => ({
          ...prev,
          customerName: cust.customerName || `${cust.firstName || ""} ${cust.lastName || ""}`.trim(),
          associateId: cust.associateCode || prev.associateId,
          associateName: cust.associateName || prev.associateName,
        }));
      }
    } catch {
      try {
        const searchRes = await api.get(`/customers?loginId=${encodeURIComponent(code)}`);
        if (searchRes.data?.customers && searchRes.data.customers.length > 0) {
          const cust = searchRes.data.customers[0];
          setFormData((prev) => ({
            ...prev,
            customerName: cust.customerName || `${cust.firstName || ""} ${cust.lastName || ""}`.trim(),
            associateId: cust.associateCode || prev.associateId,
            associateName: cust.associateName || prev.associateName,
          }));
        }
      } catch (searchErr) {
        console.warn("Customer lookup error:", searchErr.message);
      }
    } finally {
      setLookingUpCustomer(false);
    }
  };

  // Associate ID Lookup from MongoDB
  const handleAssociateLookup = async (codeToLookup) => {
    const code = (codeToLookup !== undefined ? codeToLookup : formData.associateId).trim();
    if (!code) return;

    setLookingUpAssociate(true);
    try {
      const res = await api.get(`/associates/sponsor/${encodeURIComponent(code)}`);
      if (res.data?.success && res.data.sponsor) {
        setFormData((prev) => ({
          ...prev,
          associateName: res.data.sponsor.sponsorName || "",
        }));
      }
    } catch {
      try {
        const aliasRes = await api.get(`/associates/lookup/${encodeURIComponent(code)}`);
        if (aliasRes.data?.success && aliasRes.data.sponsor) {
          setFormData((prev) => ({
            ...prev,
            associateName: aliasRes.data.sponsor.sponsorName || "",
          }));
        }
      } catch (lookupErr) {
        console.warn("Associate lookup error:", lookupErr.message);
      }
    } finally {
      setLookingUpAssociate(false);
    }
  };

  // Toggle PLC selection checkbox
  const handleTogglePlc = (plcId) => {
    setFormData((prev) => ({
      ...prev,
      selectedPlcs: {
        ...prev.selectedPlcs,
        [plcId]: !prev.selectedPlcs[plcId],
      },
    }));
  };

  // Dynamic Financial Calculations
  const calculations = useMemo(() => {
    const area = Number(formData.areaSqFt) || 0;
    const rate = Number(formData.plotRate) || 0;
    const basicAmount = area > 0 && rate > 0 ? area * rate : 0;
    const devCharge = Number(formData.developmentCharge) || 0;
    const discount = Number(formData.discount) || 0;

    // Calculate PLC charges
    let totalPlcCharge = 0;
    const applicablePlcsList = [];

    plcList.forEach((plc) => {
      const isSelected = Boolean(formData.selectedPlcs[plc.id || plc._id]);
      if (isSelected) {
        const percent = Number(plc.chargePercent) || 0;
        const plcAmount = percent > 0 && basicAmount > 0 ? (basicAmount * percent) / 100 : 0;
        totalPlcCharge += plcAmount;

        applicablePlcsList.push({
          plcId: plc.id || plc._id,
          name: plc.name,
          chargePercent: percent,
          amount: Math.round(plcAmount * 100) / 100,
        });
      }
    });

    const netPlotAmount = Math.max(0, basicAmount + devCharge + totalPlcCharge - discount);

    // User requirement: "Pay Amount jitna dalenge vahi Booking Amount load hoga"
    const payAmountNum = Number(formData.payAmount) || 0;
    const bookingAmount = payAmountNum;

    const remainingEmiAmount = Math.max(
      0,
      Math.round((netPlotAmount - bookingAmount) * 100) / 100
    );
    const emiCount =
      formData.paymentPlan === "EMI / Installment"
        ? Math.max(0, Math.floor(Number(formData.noOfEmi) || 0))
        : 0;
    const emiSchedulePreview = [];
    let baseEmiAmount = 0;
    if (emiCount > 0 && remainingEmiAmount > 0) {
      baseEmiAmount = Math.floor(remainingEmiAmount / emiCount);
      const startDate = formData.firstEmiDueDate
        ? new Date(formData.firstEmiDueDate)
        : (() => {
            const d = new Date(formData.bookingDate || Date.now());
            d.setMonth(d.getMonth() + 1);
            return d;
          })();
      for (let i = 1; i <= emiCount; i += 1) {
        const isLast = i === emiCount;
        const amt = isLast
          ? Math.round((remainingEmiAmount - baseEmiAmount * (emiCount - 1)) * 100) / 100
          : baseEmiAmount;
        const due = new Date(startDate);
        const targetMonth = due.getMonth() + (i - 1);
        const origDay = due.getDate();
        due.setDate(1);
        due.setMonth(targetMonth);
        const maxDay = new Date(due.getFullYear(), due.getMonth() + 1, 0).getDate();
        due.setDate(Math.min(origDay, maxDay));
        emiSchedulePreview.push({
          installmentNo: i,
          dueDate: due.toISOString().slice(0, 10),
          emiAmount: amt,
          isAdjusted: isLast && amt !== baseEmiAmount,
        });
      }
    }

    return {
      basicAmount: Math.round(basicAmount * 100) / 100,
      totalPlcCharge: Math.round(totalPlcCharge * 100) / 100,
      netPlotAmount: Math.round(netPlotAmount * 100) / 100,
      bookingAmount: Math.round(bookingAmount * 100) / 100,
      remainingEmiAmount,
      baseEmiAmount,
      emiSchedulePreview,
      applicablePlcsList,
    };
  }, [
    formData.areaSqFt,
    formData.plotRate,
    formData.developmentCharge,
    formData.discount,
    formData.selectedPlcs,
    formData.payAmount,
    formData.paymentPlan,
    formData.noOfEmi,
    formData.firstEmiDueDate,
    formData.bookingDate,
    plcList,
  ]);

  // Handle Form Submission
  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    setFeedback(null);

    // Validation
    if (!formData.customerId.trim()) {
      setFeedback({ type: "error", message: "Customer ID is required." });
      return;
    }

    if (!formData.customerName.trim()) {
      setFeedback({ type: "error", message: "Customer Name is required." });
      return;
    }

    if (!formData.associateId.trim()) {
      setFeedback({ type: "error", message: "Associate ID is required." });
      return;
    }

    if (!formData.selectedSite) {
      setFeedback({ type: "error", message: "Please select a Site / Project." });
      return;
    }

    if (!formData.selectedPlotNumber || !formData.selectedPlotNumber.trim()) {
      setFeedback({ type: "error", message: "Please enter a Plot Number." });
      return;
    }

    if (plotLookupState.status === "checking") {
      setFeedback({
        type: "error",
        message: "Please wait while live plot availability is being checked.",
      });
      return;
    }

    if (
      plotLookupState.status === "unavailable" ||
      plotLookupState.status === "not_found" ||
      plotLookupState.status === "ambiguous"
    ) {
      setFeedback({
        type: "error",
        message:
          plotLookupState.message ||
          "Selected plot is not available for booking.",
      });
      return;
    }

    if (Number(formData.plotRate) <= 0) {
      setFeedback({ type: "error", message: "Plot Rate must be greater than 0." });
      return;
    }

    if (Number(formData.developmentCharge) < 0 || Number(formData.discount) < 0) {
      setFeedback({ type: "error", message: "Charges and discount cannot be negative." });
      return;
    }

    if (!formData.payAmount || Number(formData.payAmount) <= 0) {
      setFeedback({
        type: "error",
        message: "Pay Amount is required and must be greater than 0.",
      });
      return;
    }

    if (
      calculations.netPlotAmount > 0 &&
      Number(formData.payAmount) > calculations.netPlotAmount
    ) {
      setFeedback({
        type: "error",
        message: "Pay Amount cannot exceed Net Plot Amount.",
      });
      return;
    }

    if (
      formData.paymentPlan === "EMI / Installment" &&
      (!formData.noOfEmi || Number(formData.noOfEmi) <= 0)
    ) {
      setFeedback({
        type: "error",
        message: "Please enter No of EMI (> 0) for EMI / Installment plan.",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Fresh live inventory verification right before booking submission
      const freshPlot = await verifyManualPlotNumber(formData.selectedPlotNumber);
      if (
        !freshPlot ||
        String(freshPlot.status || "").trim() !== "Available" ||
        !(freshPlot.id || freshPlot._id) ||
        String(freshPlot.plotNumber || "").trim().toLowerCase() !==
          formData.selectedPlotNumber.trim().toLowerCase()
      ) {
        setFeedback({
          type: "error",
          message:
            "Plot availability could not be verified as Available. Please check the Plot Number and try again.",
        });
        setSubmitting(false);
        return;
      }

      const payAmountNum = Number(formData.payAmount) || 0;

      const payload = {
        customerCode: formData.customerId.trim().toUpperCase(),
        customerName: formData.customerName.trim(),
        associateCode: formData.associateId.trim().toUpperCase(),
        associateName: formData.associateName.trim(),
        siteName: formData.selectedSite,
        sectorName: formData.selectedSector,
        blockName: formData.selectedBlock,
        plotNumber: freshPlot.plotNumber,
        plotId: freshPlot.id || freshPlot._id,
        actualPlotAmount: formData.actualPlotAmount,
        actualPlotRate: formData.actualPlotRate,
        plotRate: Number(formData.plotRate),
        plotSize: formData.plotSize,
        dimension: formData.dimension,
        areaSqFt: Number(formData.areaSqFt) || 0,
        basicAmount: calculations.basicAmount,
        developmentCharge: Number(formData.developmentCharge) || 0,
        discount: Number(formData.discount) || 0,
        applicablePlcs: calculations.applicablePlcsList,
        totalPlcAmount: calculations.totalPlcCharge,
        netAmount: calculations.netPlotAmount,
        bookingAmount: payAmountNum, // Booking Amount matches Pay Amount
        totalPaid: payAmountNum,     // Total Paid equals Pay Amount
        bookingDate: formData.bookingDate,
        paymentDate: formData.paymentDate,
        paymentMode: formData.paymentMode,
        paymentPlan: formData.paymentPlan,
        noOfEmi: Number(formData.noOfEmi) || 0,
        firstEmiDueDate:
          formData.paymentPlan === "EMI / Installment"
            ? formData.firstEmiDueDate || null
            : null,
        idempotencyKey: `BK-IDEM-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
        bankId: formData.debitToBankId || null,
        bankName: formData.debitToBankName || "",
        sendSms: Boolean(formData.sendSms),
      };

      const res = await api.post("/bookings", payload);

      if (res.data?.success && res.data.booking) {
        setCreatedBooking(res.data.booking);
        setFeedback({
          type: "success",
          message: `Plot ${formData.selectedPlotNumber} booked successfully! Booking No: ${res.data.booking.bookingNo}`,
        });
      } else {
        throw new Error(res.data?.message || "Failed to book plot.");
      }
    } catch (err) {
      console.error("Booking Error:", err);
      const msg = err.response?.data?.message || err.message || "Failed to create plot booking.";
      setFeedback({ type: "error", message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  // Reset form to book another plot
  const handleResetForm = () => {
    if (plotLookupTimerRef.current) clearTimeout(plotLookupTimerRef.current);
    plotLookupSeqRef.current += 1;
    setPlotLookupState({ status: "idle", message: "" });
    setCreatedBooking(null);
    setFeedback(null);
    setFormData((prev) => ({
      ...prev,
      customerId: "",
      customerName: "",
      associateId: "",
      associateName: "",
      selectedPlotNumber: "",
      selectedPlotDoc: null,
      actualPlotAmount: 0,
      actualPlotRate: 0,
      plotSize: "",
      dimension: "",
      areaSqFt: 0,
      plotRate: 0,
      developmentCharge: 0,
      discount: 0,
      selectedPlcs: {},
      payAmount: "",
      noOfEmi: "0",
    }));
    // Re-fetch plots for selected location
    if (formData.selectedSite) {
      fetchPlotsForLocation(formData.selectedSite, formData.selectedSector, formData.selectedBlock);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 sm:p-6 lg:p-8">
      <div className="max-w-[1240px] mx-auto space-y-6">
        {/* Top Header & Breadcrumbs */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              <span>Admin Dashboard</span>
              <span>/</span>
              <span>Plot Module</span>
              <span>/</span>
              <span className="text-[#5A0000]">Booking</span>
            </div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-2.5">
              <span>Plot Booking</span>
              <span className="text-xs px-2.5 py-0.5 font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                Live DB Sync
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/admin/plot-booking")}
              className="px-4 py-2 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 hover:border-slate-400 transition-all flex items-center gap-2"
            >
              <span>View Plot Approvals & Holds</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Global Feedback Banner */}
        {feedback && (
          <div
            className={`p-4 rounded-xl border flex items-start justify-between gap-3 shadow-sm transition-all ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-rose-50 border-rose-200 text-rose-900"
            }`}
          >
            <div className="flex items-center gap-3">
              {feedback.type === "success" ? (
                <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle size={22} className="text-rose-600 shrink-0" />
              )}
              <span className="text-sm font-semibold leading-relaxed">
                {feedback.message}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Main Booking Form */}
        <form onSubmit={handleSubmitBooking} className="space-y-6">
          {/* ==============================================================
              CARD 1: Customer & Associate Information (Deep Red Header)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="bg-gradient-to-r from-[#5A0000] to-[#780000] px-5 py-3 text-white flex items-center gap-2.5">
              <Users size={18} className="shrink-0 text-white/90" />
              <h2 className="text-[15px] font-bold tracking-wide">
                Customer & Associate Information
              </h2>
            </div>

            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {/* Customer Id */}
              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  Customer Id <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.customerId}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, customerId: e.target.value }))
                    }
                    onBlur={() => handleCustomerLookup()}
                    placeholder="Enter Customer ID"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                  />
                  {lookingUpCustomer && (
                    <Loader2
                      size={16}
                      className="absolute right-3 top-3 animate-spin text-slate-400"
                    />
                  )}
                </div>
              </div>

              {/* Customer Name */}
              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.customerName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, customerName: e.target.value }))
                  }
                  placeholder="Customer Name"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                />
              </div>

              {/* Associate ID */}
              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  Associate ID <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.associateId}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, associateId: e.target.value }))
                    }
                    onBlur={() => handleAssociateLookup()}
                    placeholder="Associate ID"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                  />
                  {lookingUpAssociate && (
                    <Loader2
                      size={16}
                      className="absolute right-3 top-3 animate-spin text-slate-400"
                    />
                  )}
                </div>
              </div>

              {/* Associate Name */}
              <div>
                <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                  Associate Name
                </label>
                <input
                  type="text"
                  value={formData.associateName}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, associateName: e.target.value }))
                  }
                  placeholder="Associate Name"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5A0000]/20 focus:border-[#5A0000] transition-all"
                />
              </div>
            </div>
          </div>

          {/* ==============================================================
              CARD 2: Site & Plot Selection (Ochre/Gold Header)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="bg-gradient-to-r from-[#b88a38] to-[#cba052] px-5 py-3 text-white flex items-center gap-2.5">
              <MapPin size={18} className="shrink-0 text-white/95" />
              <h2 className="text-[15px] font-bold tracking-wide">
                Site & Plot Selection
              </h2>
            </div>

            <div className="p-5 sm:p-6 space-y-4 sm:space-y-5">
              {/* Row 1: Dropdowns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Select Site */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Select Site <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.selectedSite}
                    onChange={handleSiteChange}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/30 focus:border-[#b88a38] transition-all"
                  >
                    <option value="">Select Site</option>
                    {sites.map((siteName) => (
                      <option key={siteName} value={siteName}>
                        {siteName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Sector */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Select Sector <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.selectedSector}
                    onChange={handleSectorChange}
                    disabled={!formData.selectedSite}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/30 focus:border-[#b88a38] disabled:bg-slate-50 disabled:text-slate-400 transition-all"
                  >
                    <option value="">Select Sector</option>
                    {sectors.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Select Block */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Select Block <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.selectedBlock}
                    onChange={handleBlockChange}
                    disabled={!formData.selectedSite}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#b88a38]/30 focus:border-[#b88a38] disabled:bg-slate-50 disabled:text-slate-400 transition-all"
                  >
                    <option value="">Select Block</option>
                    {blocks.map((blk) => (
                      <option key={blk} value={blk}>
                        {blk}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Plot Number (Manual Text Input with Live Inventory Verification) */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                    <span>
                      Plot Number <span className="text-red-500">*</span>
                    </span>
                    {plotLookupState.status === "checking" && (
                      <span className="text-[11px] font-normal text-amber-700 flex items-center gap-1">
                        <Loader2 size={12} className="animate-spin" /> Checking...
                      </span>
                    )}
                    {plotLookupState.status === "available" && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        Available
                      </span>
                    )}
                    {plotLookupState.status === "unavailable" && (
                      <span className="text-[11px] font-semibold text-red-600">
                        Unavailable
                      </span>
                    )}
                    {(plotLookupState.status === "not_found" ||
                      plotLookupState.status === "ambiguous") && (
                      <span className="text-[11px] font-semibold text-red-600">
                        {plotLookupState.status === "ambiguous" ? "Select Sector/Block" : "Not Found"}
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={formData.selectedPlotNumber}
                    onChange={handlePlotNumberChange}
                    onBlur={handlePlotNumberImmediateVerify}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handlePlotNumberImmediateVerify();
                      }
                    }}
                    disabled={!formData.selectedSite}
                    placeholder={
                      formData.selectedSite ? "Enter Plot No (e.g. A-1)" : "Select Site first"
                    }
                    className={`w-full px-3.5 py-2.5 bg-white border rounded-[8px] text-[14px] text-slate-800 font-semibold tracking-wide focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-400 transition-all uppercase ${
                      plotLookupState.status === "available"
                        ? "border-emerald-500 focus:ring-emerald-500/25 focus:border-emerald-600"
                        : plotLookupState.status === "unavailable" ||
                          plotLookupState.status === "not_found" ||
                          plotLookupState.status === "ambiguous"
                        ? "border-red-400 focus:ring-red-400/25 focus:border-red-500"
                        : "border-slate-300 focus:ring-[#b88a38]/30 focus:border-[#b88a38]"
                    }`}
                  />
                  {plotLookupState.message && (
                    <p
                      className={`mt-1 text-[11px] font-medium ${
                        plotLookupState.status === "available"
                          ? "text-emerald-700"
                          : plotLookupState.status === "checking"
                          ? "text-amber-700"
                          : "text-red-600"
                      }`}
                    >
                      {plotLookupState.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Row 2: Auto-populated Read-Only Specs (Plot Size, Dimension, Actual Amounts) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 pt-2">
                {/* Actual Plot Amount */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Actual Plot Amount
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={
                      formData.actualPlotAmount > 0
                        ? `₹ ${Number(formData.actualPlotAmount).toLocaleString("en-IN")}`
                        : ""
                    }
                    placeholder="Actual Plot Amount"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[14px] text-slate-700 font-medium cursor-not-allowed placeholder-slate-400"
                  />
                </div>

                {/* Actual Plot Rate */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Actual Plot Rate
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.actualPlotRate > 0 ? formData.actualPlotRate : ""}
                    placeholder="Actual Plot Rate"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[14px] text-slate-700 font-medium cursor-not-allowed placeholder-slate-400"
                  />
                </div>

                {/* Plot Size (Total Plot Size from DB) */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Plot Size
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.plotSize || ""}
                    placeholder="Plot Size"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[14px] text-slate-700 font-bold cursor-not-allowed placeholder-slate-400"
                  />
                </div>

                {/* Dimension (Plot Dimension from DB) */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Dimension
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formData.dimension || ""}
                    placeholder="Dimension"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[14px] text-slate-700 font-medium cursor-not-allowed placeholder-slate-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ==============================================================
              CARD 3: Pricing & Charges (Emerald/Teal Header)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="bg-gradient-to-r from-[#10b981] to-[#059669] px-5 py-3 text-white flex items-center gap-2.5">
              <Calculator size={18} className="shrink-0 text-white/95" />
              <h2 className="text-[15px] font-bold tracking-wide">
                Pricing & Charges
              </h2>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Row 1: Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                {/* Plot Rate */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Plot Rate <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.plotRate || ""}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, plotRate: e.target.value }))
                    }
                    placeholder="Enter Plot Rate"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#10b981]/30 focus:border-[#10b981] transition-all"
                  />
                </div>

                {/* Development Charge */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Development Charge <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.developmentCharge}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        developmentCharge: e.target.value,
                      }))
                    }
                    placeholder="Enter Development Ch..."
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#10b981]/30 focus:border-[#10b981] transition-all"
                  />
                </div>

                {/* Discount */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Discount (In Rs) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={formData.discount}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, discount: e.target.value }))
                    }
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#10b981]/30 focus:border-[#10b981] transition-all"
                  />
                </div>
              </div>

              {/* Row 2: Live Summary Box (Net Plot Amount & Booking Amount loaded from Pay Amount) */}
              <div className="bg-slate-50/70 border border-slate-200 rounded-xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <div>
                  <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Net Plot Amount
                  </span>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                    <span className="text-[#10b981] font-bold">₹</span>
                    <span>
                      {calculations.netPlotAmount > 0
                        ? calculations.netPlotAmount.toLocaleString("en-IN")
                        : "0"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Basic (₹{calculations.basicAmount.toLocaleString("en-IN")})
                    {calculations.totalPlcCharge > 0 ? ` + PLC (₹${calculations.totalPlcCharge.toLocaleString("en-IN")})` : ""} + Dev (₹
                    {Number(formData.developmentCharge || 0).toLocaleString("en-IN")}) - Disc (₹
                    {Number(formData.discount || 0).toLocaleString("en-IN")})
                  </span>
                </div>

                <div>
                  <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Booking Amount
                  </span>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                    <span className="text-[#10b981] font-bold">₹</span>
                    <span>
                      {Number(formData.payAmount) > 0
                        ? Number(formData.payAmount).toLocaleString("en-IN")
                        : "0"}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Pay Amount ke according live updated
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* ==============================================================
              CARD 4: PLC Master (Pink/Rose Header)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="bg-gradient-to-r from-[#ec4899] to-[#f43f5e] px-5 py-3 text-white flex items-center gap-2.5">
              <Star size={18} className="shrink-0 text-white/95" />
              <h2 className="text-[15px] font-bold tracking-wide">PLC Master</h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-slate-600 text-[12px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-5 w-20">SELECT</th>
                    <th className="py-3 px-5">PLC NAME</th>
                    <th className="py-3 px-5 text-right w-44">CHARGE (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[14px]">
                  {plcList.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-slate-400 text-sm">
                        No active PLC configurations found in database.
                      </td>
                    </tr>
                  ) : (
                    plcList.map((plc) => {
                      const plcId = plc.id || plc._id;
                      const isChecked = Boolean(formData.selectedPlcs[plcId]);
                      return (
                        <tr
                          key={plcId}
                          onClick={() => handleTogglePlc(plcId)}
                          className={`cursor-pointer transition-colors ${
                            isChecked ? "bg-rose-50/40" : "hover:bg-slate-50/70"
                          }`}
                        >
                          <td className="py-3.5 px-5" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleTogglePlc(plcId)}
                              className="h-4 w-4 rounded text-rose-600 border-slate-300 focus:ring-rose-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-5 font-bold text-slate-800 uppercase tracking-wide">
                            {plc.name}
                          </td>
                          <td className="py-3.5 px-5 text-right font-semibold text-slate-700">
                            {Number(plc.chargePercent || 0).toFixed(2)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ==============================================================
              CARD 5: Payment Details (Coral/Red Header)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 overflow-hidden">
            <div className="bg-gradient-to-r from-[#ef4444] to-[#f87171] px-5 py-3 text-white flex items-center gap-2.5">
              <CreditCard size={18} className="shrink-0 text-white/95" />
              <h2 className="text-[15px] font-bold tracking-wide">Payment Details</h2>
            </div>

            <div className="p-5 sm:p-6 space-y-4 sm:space-y-5">
              {/* Row 1 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Booking Date */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Booking Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.bookingDate}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, bookingDate: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  />
                </div>

                {/* Pay Amount */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Pay Amount <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={formData.payAmount}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, payAmount: e.target.value }))
                    }
                    placeholder="Enter Pay Amount"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  />
                </div>

                {/* Payment Date */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Payment Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.paymentDate}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, paymentDate: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  />
                </div>

                {/* Payment Mode */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Payment Mode <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.paymentMode}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, paymentMode: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  >
                    <option value="">Select Payment Mode</option>
                    {PAYMENT_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* Payment Plan */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Payment Plan <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.paymentPlan}
                    onChange={(e) => {
                      const nextPlan = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        paymentPlan: nextPlan,
                        noOfEmi: nextPlan === "Full Payment" ? "0" : prev.noOfEmi,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  >
                    <option value="">Select</option>
                    {PAYMENT_PLANS.map((plan) => (
                      <option key={plan} value={plan}>
                        {plan}
                      </option>
                    ))}
                  </select>
                </div>

                {/* No of EMI */}
                <div>
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    No of EMI <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={formData.paymentPlan === "Full Payment"}
                    value={formData.noOfEmi}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, noOfEmi: e.target.value }))
                    }
                    placeholder="Enter No of EMI"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  />
                </div>

                {/* Debit To (Bank) */}
                <div className="sm:col-span-2">
                  <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                    Debit To
                  </label>
                  <select
                    value={formData.debitToBankId}
                    onChange={(e) => {
                      const bId = e.target.value;
                      const matched = bankList.find(
                        (b) => String(b._id || b.id) === String(bId)
                      );
                      setFormData((prev) => ({
                        ...prev,
                        debitToBankId: bId,
                        debitToBankName: matched ? matched.bankName || matched.name : "",
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-[8px] text-[14px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444] transition-all"
                  >
                    <option value="">Select Bank</option>
                    {bankList.map((b) => (
                      <option key={b._id || b.id} value={b._id || b.id}>
                        {b.bankName || b.name}{" "}
                        {b.accountNumber ? `(A/C: ${b.accountNumber})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* EMI Plan Configuration & Live Schedule Preview */}
              {formData.paymentPlan === "EMI / Installment" && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#5A0000]">
                        EMI Plan Summary & Schedule Preview
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Monthly installments are calculated from Remaining EMI Amount (rounding adjusted on final installment).
                      </p>
                    </div>
                    <div className="w-full sm:w-52">
                      <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                        First EMI Due Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={formData.firstEmiDueDate}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            firstEmiDueDate: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-[8px] text-[13px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#ef4444]/30 focus:border-[#ef4444]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] text-slate-500 block">Total Plot Cost</span>
                      <span className="text-sm font-bold text-slate-900">
                        ₹{calculations.netPlotAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] text-slate-500 block">Down Payment</span>
                      <span className="text-sm font-bold text-emerald-700">
                        ₹{calculations.bookingAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] text-slate-500 block">Remaining EMI Amt</span>
                      <span className="text-sm font-bold text-[#5A0000]">
                        ₹{calculations.remainingEmiAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] text-slate-500 block">No. of EMIs</span>
                      <span className="text-sm font-bold text-slate-900">
                        {Number(formData.noOfEmi) || 0} Months
                      </span>
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-2.5">
                      <span className="text-[11px] text-slate-500 block">Monthly EMI</span>
                      <span className="text-sm font-bold text-slate-900">
                        ₹{calculations.baseEmiAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {calculations.emiSchedulePreview.length > 0 && (
                    <div className="max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-100 sticky top-0 text-[11px] uppercase tracking-wider text-slate-600">
                          <tr>
                            <th className="px-3 py-2 font-bold">EMI No.</th>
                            <th className="px-3 py-2 font-bold">Due Date</th>
                            <th className="px-3 py-2 font-bold text-right">EMI Amount</th>
                            <th className="px-3 py-2 font-bold text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {calculations.emiSchedulePreview.map((item) => (
                            <tr key={item.installmentNo} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 font-semibold text-slate-800">
                                EMI #{item.installmentNo}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {item.dueDate}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-slate-900">
                                ₹{item.emiAmount.toLocaleString("en-IN")}
                                {item.isAdjusted && (
                                  <span className="ml-1.5 text-[10px] font-medium text-amber-700">
                                    (Final Adj.)
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-center">
                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                  Pending
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-900">
                          <tr>
                            <td colSpan={2} className="px-3 py-2">
                              Total EMI Schedule ({calculations.emiSchedulePreview.length} Installments)
                            </td>
                            <td className="px-3 py-2 text-right text-[#5A0000]">
                              ₹
                              {calculations.emiSchedulePreview
                                .reduce((s, r) => s + r.emiAmount, 0)
                                .toLocaleString("en-IN")}
                            </td>
                            <td className="px-3 py-2 text-center text-[10px] text-emerald-700">
                              Reconciled
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ==============================================================
              CARD 6: Footer Actions (SMS Checkbox + Book Plot Button)
              ============================================================== */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200/80 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.sendSms}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, sendSms: e.target.checked }))
                }
                className="h-4 w-4 rounded text-[#5A0000] border-slate-300 focus:ring-[#5A0000] cursor-pointer"
              />
              <span className="text-[13px] font-semibold text-slate-700">
                Send SMS confirmation to Customer
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3 bg-[#5A0000] hover:bg-[#460000] text-white text-[14px] font-bold rounded-[8px] shadow-md shadow-[#5A0000]/25 hover:shadow-lg transition-all flex items-center justify-center gap-2.5 disabled:opacity-75 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin text-white" />
                  <span>Processing Booking...</span>
                </>
              ) : (
                <>
                  <Save size={18} />
                  <span>Book Plot Now</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* ==============================================================
            MODAL: Booking Confirmation & Summary
            ============================================================== */}
        {createdBooking && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-6 text-white text-center">
                <div className="mx-auto w-14 h-14 bg-white/20 rounded-full flex items-center justify-center mb-3">
                  <CheckCircle2 size={32} className="text-white" />
                </div>
                <h3 className="text-2xl font-black tracking-tight">
                  Plot Booked Successfully!
                </h3>
                <p className="text-emerald-100 text-sm font-medium mt-1">
                  Saved permanently in MongoDB
                </p>
              </div>

              <div className="p-6 space-y-4">
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2.5 text-sm">
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Booking No:</span>
                    <span className="font-mono font-bold text-slate-900 text-base">
                      {createdBooking.bookingNo}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Customer:</span>
                    <span className="font-semibold text-slate-800">
                      {createdBooking.customerName}{" "}
                      {createdBooking.customerCode ? `(${createdBooking.customerCode})` : ""}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Associate:</span>
                    <span className="font-semibold text-slate-800">
                      {createdBooking.associateCode} - {createdBooking.associateName}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Plot:</span>
                    <span className="font-bold text-slate-900">
                      {createdBooking.siteName} / {createdBooking.sectorName} /{" "}
                      {createdBooking.blockName} - Plot #{createdBooking.plotNumber}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Plot Size:</span>
                    <span className="font-bold text-slate-800">
                      {createdBooking.plotSize || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Dimension:</span>
                    <span className="font-semibold text-slate-800">
                      {createdBooking.dimension || "-"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500 font-medium">Net Amount:</span>
                    <span className="font-bold text-emerald-700">
                      ₹ {Number(createdBooking.netAmount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500 font-medium">Booking / Paid Amount:</span>
                    <span className="font-bold text-slate-900">
                      ₹ {Number(createdBooking.totalPaid || createdBooking.bookingAmount || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-sm transition-all"
                  >
                    Book Another Plot
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/admin/plot-booking")}
                    className="w-full py-2.5 px-4 bg-[#5A0000] hover:bg-[#460000] text-white font-bold rounded-lg text-sm shadow-md transition-all flex items-center justify-center gap-1.5"
                  >
                    <span>View Approvals</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
