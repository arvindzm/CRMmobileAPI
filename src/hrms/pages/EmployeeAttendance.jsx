import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Clock,
  FileEdit,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Calendar as CalendarIcon,
  Info,
  X,
} from "lucide-react";
import hrmsApi from "../services/hrmsApi";
import AttendanceCalendarGrid from "../components/AttendanceCalendarGrid";
import { FeedbackBanner, KpiCard, LoadingState } from "../components/HrmsUi";

const IST_TIMEZONE = "Asia/Kolkata";

function toIstYmd(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function formatTime12(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatTimeWithSeconds(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatDisplayDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export default function EmployeeAttendance() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // GPS + Reverse-geocoded address state
  const [coords, setCoords] = useState({ latitude: null, longitude: null, accuracy: null, address: "", source: "" });
  const [gpsStatus, setGpsStatus] = useState("idle"); // idle | capturing | ready | error
  const [gpsError, setGpsError] = useState("");

  // Camera state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraStatus, setCameraStatus] = useState("idle"); // idle | initializing | ready | error
  const [cameraError, setCameraError] = useState("");
  const [facingMode, setFacingMode] = useState("user");
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState("");
  const [photoConfirmed, setPhotoConfirmed] = useState(false);

  // Saved private photo URLs
  const [checkInThumbUrl, setCheckInThumbUrl] = useState("");
  const [checkOutThumbUrl, setCheckOutThumbUrl] = useState("");

  // Server time clock synced with backend response
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [liveTime, setLiveTime] = useState(new Date());

  // Regularization modal
  const [regModal, setRegModal] = useState(false);
  const [regForm, setRegForm] = useState({
    workDate: toIstYmd(now),
    requestedStatus: "Present",
    checkOutTime: "",
    reason: "",
  });
  const [crossMonthRegRecord, setCrossMonthRegRecord] = useState(null);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrmsApi.getMyAttendance({ month, year, _t: Date.now() });
      const payload = res.data || {};
      setData(payload);
      if (payload.serverTime) {
        const srvMs = new Date(payload.serverTime).getTime();
        if (!Number.isNaN(srvMs)) {
          setClockOffsetMs(srvMs - Date.now());
        }
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || "Failed to load your attendance.",
      });
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Live clock tick
  useEffect(() => {
    const id = setInterval(() => {
      setLiveTime(new Date(Date.now() + clockOffsetMs));
    }, 1000);
    return () => clearInterval(id);
  }, [clockOffsetMs]);

  // Free reverse-geocoding via BigDataCloud (no API key required, 2.5s timeout)
  const resolveAddressFromCoords = useCallback(async (lat, lon) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`,
        { signal: ctrl.signal }
      );
      if (!res.ok) return "";
      const geo = await res.json();
      const parts = [geo.locality, geo.city, geo.principalSubdivision, geo.countryName].filter(Boolean);
      const unique = parts.filter((v, i) => i === 0 || v !== parts[i - 1]);
      return unique.join(", ");
    } catch {
      return "";
    } finally {
      clearTimeout(timer);
    }
  }, []);

  // Capture GPS automatically on mount, with free ipwho.is fallback if GPS unavailable
  const captureGps = useCallback(() => {
    const fallbackIpLocation = async (reason) => {
      try {
        const res = await fetch("https://ipwho.is/");
        const ipData = await res.json();
        if (ipData?.success && ipData.latitude != null && ipData.longitude != null) {
          const address = [ipData.city, ipData.region, ipData.country].filter(Boolean).join(", ");
          setCoords({
            latitude: Number(Number(ipData.latitude).toFixed(6)),
            longitude: Number(Number(ipData.longitude).toFixed(6)),
            accuracy: null,
            address: address || "Approximate IP Location",
            source: "ip",
          });
          setGpsStatus("ready");
          setGpsError("");
          return;
        }
      } catch {
        // Ignore network fallback failure
      }
      setGpsStatus("error");
      setGpsError(reason || "Location permission denied.");
    };

    if (!navigator.geolocation) {
      fallbackIpLocation("Geolocation not supported.");
      return;
    }
    setGpsStatus("capturing");
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));
        const accuracy = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
        setCoords({ latitude: lat, longitude: lon, accuracy, address: "Resolving address...", source: "gps" });
        setGpsStatus("ready");
        const addr = await resolveAddressFromCoords(lat, lon);
        setCoords((prev) => (prev.latitude === lat && prev.longitude === lon ? { ...prev, address: addr } : prev));
      },
      (err) => {
        fallbackIpLocation(err.message || "Location permission denied.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }, [resolveAddressFromCoords]);

  useEffect(() => {
    captureGps();
  }, [captureGps]);

  // Stop camera tracks cleanly
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStatus("idle");
  }, []);

  // Start / restart live camera
  const startCamera = useCallback(async (mode = "user") => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("error");
      setCameraError("Camera API is unavailable in this browser context.");
      return;
    }
    setCameraStatus("initializing");
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraStatus("ready");
    } catch (err) {
      setCameraStatus("error");
      setCameraError(err.message || "Camera permission denied or device not found.");
    }
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    };
  }, [capturedPreviewUrl]);

  // Load saved check-in & check-out private selfie thumbnails
  useEffect(() => {
    let active = true;
    let inUrl = "";
    let outUrl = "";
    const inId = data?.todayRecord?.checkInPhotoFileId;
    const outId = data?.todayRecord?.checkOutPhotoFileId;

    if (inId) {
      hrmsApi
        .fetchPhotoBlobUrl(inId, true)
        .then((url) => {
          if (active) {
            inUrl = url;
            setCheckInThumbUrl(url);
          } else {
            URL.revokeObjectURL(url);
          }
        })
        .catch(() => active && setCheckInThumbUrl(""));
    } else {
      setCheckInThumbUrl("");
    }

    if (outId) {
      hrmsApi
        .fetchPhotoBlobUrl(outId, true)
        .then((url) => {
          if (active) {
            outUrl = url;
            setCheckOutThumbUrl(url);
          } else {
            URL.revokeObjectURL(url);
          }
        })
        .catch(() => active && setCheckOutThumbUrl(""));
    } else {
      setCheckOutThumbUrl("");
    }

    return () => {
      active = false;
      if (inUrl) URL.revokeObjectURL(inUrl);
      if (outUrl) URL.revokeObjectURL(outUrl);
    };
  }, [data?.todayRecord?.checkInPhotoFileId, data?.todayRecord?.checkOutPhotoFileId]);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || cameraStatus !== "ready") return;
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
        setCapturedBlob(blob);
        setCapturedPreviewUrl(URL.createObjectURL(blob));
        setPhotoConfirmed(false);
        stopCamera();
      },
      "image/jpeg",
      0.85
    );
  };

  const handleRetake = () => {
    if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    setCapturedBlob(null);
    setCapturedPreviewUrl("");
    setPhotoConfirmed(false);
    startCamera(facingMode);
  };

  const handleCancelPhoto = () => {
    if (capturedPreviewUrl) URL.revokeObjectURL(capturedPreviewUrl);
    setCapturedBlob(null);
    setCapturedPreviewUrl("");
    setPhotoConfirmed(false);
    stopCamera();
  };

  // Capture fresh GPS coordinates right before Check-In / Check-Out submission
  const getFreshGpsAsync = useCallback(() => {
    return new Promise((resolve) => {
      const fallbackIp = async () => {
        if (coords.latitude != null && coords.longitude != null) {
          resolve(coords);
          return;
        }
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        try {
          const res = await fetch("https://ipwho.is/", { signal: ctrl.signal });
          const ipData = await res.json();
          if (ipData?.success && ipData.latitude != null && ipData.longitude != null) {
            const fresh = {
              latitude: Number(Number(ipData.latitude).toFixed(6)),
              longitude: Number(Number(ipData.longitude).toFixed(6)),
              accuracy: null,
              address: [ipData.city, ipData.region, ipData.country].filter(Boolean).join(", "),
              source: "ip",
            };
            setCoords(fresh);
            setGpsStatus("ready");
            resolve(fresh);
            return;
          }
        } catch {
          // Ignore
        } finally {
          clearTimeout(timer);
        }
        resolve(null);
      };

      if (!navigator.geolocation) {
        fallbackIp();
        return;
      }
      setGpsStatus("capturing");
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(6));
          const lon = Number(pos.coords.longitude.toFixed(6));
          const accuracy = pos.coords.accuracy ? Math.round(pos.coords.accuracy) : null;
          const address = (await resolveAddressFromCoords(lat, lon)) || coords.address || "";
          const fresh = { latitude: lat, longitude: lon, accuracy, address, source: "gps" };
          setCoords(fresh);
          setGpsStatus("ready");
          resolve(fresh);
        },
        () => fallbackIp(),
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 0 }
      );
    });
  }, [coords, resolveAddressFromCoords]);

  const handlePunch = async (type) => {
    if (!capturedBlob || !photoConfirmed) {
      setFeedback({
        type: "error",
        message: "Please capture and confirm a live photo before submitting attendance.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      const freshCoords = await getFreshGpsAsync();
      if (!freshCoords || freshCoords.latitude == null || freshCoords.longitude == null) {
        setFeedback({
          type: "error",
          message: "Valid GPS coordinates are required. Please allow location access and retry.",
        });
        setSubmitting(false);
        return;
      }

      const fd = new FormData();
      fd.append("file", capturedBlob, `selfie-${type}-${Date.now()}.jpg`);
      const uploadRes = await hrmsApi.uploadMyPhoto(fd);
      const photoFileId = uploadRes.data?.id;
      if (!photoFileId) {
        throw new Error("Photo upload failed.");
      }

      const payload = {
        latitude: freshCoords.latitude,
        longitude: freshCoords.longitude,
        accuracy: freshCoords.accuracy ?? undefined,
        locationAddress: freshCoords.address || "",
        photoFileId,
      };
      if (type === "in") {
        const res = await hrmsApi.myCheckIn(payload);
        if (!res?.success || !res?.data?.checkInAt) {
          throw new Error(res?.message || "Check-In was not confirmed by the server.");
        }
        setData((prev) => {
          const base = prev || { records: [] };
          const filtered = (base.records || []).filter((r) => r.workDate !== res.data.workDate);
          return { ...base, todayRecord: res.data, records: [res.data, ...filtered] };
        });
        setFeedback({
          type: "success",
          message: "Check-In completed. You can now use Capture Photo & Check-Out when leaving.",
        });
      } else {
        const res = await hrmsApi.myCheckOut(payload);
        if (!res?.success || !res?.data?.checkOutAt) {
          throw new Error(res?.message || "Check-Out was not confirmed by the server.");
        }
        setData((prev) => {
          const base = prev || { records: [] };
          const filtered = (base.records || []).filter((r) => r.workDate !== res.data.workDate);
          return { ...base, todayRecord: res.data, records: [res.data, ...filtered] };
        });
        setFeedback({ type: "success", message: "Check-Out completed successfully." });
      }
      handleCancelPhoto();
      await loadAttendance();
    } catch (err) {
      if (err?.response?.status === 409) {
        await loadAttendance();
      }
      setFeedback({
        type: "error",
        message: err.response?.data?.message || err.message || `Failed to mark check-${type}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const buildLocalDateTime = (ymd, hhmm) => {
    if (!ymd || !hhmm) return null;
    const [y, m, d] = ymd.split("-").map(Number);
    const [hh, mm] = hhmm.split(":").map(Number);
    if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
    const dt = new Date(
      `${ymd}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00+05:30`
    );
    return Number.isNaN(dt.getTime()) ? null : dt;
  };

  useEffect(() => {
    if (!regModal || !/^\d{4}-\d{2}-\d{2}$/.test(regForm.workDate || "")) {
      setCrossMonthRegRecord(null);
      return undefined;
    }
    const [ry, rm] = regForm.workDate.split("-").map(Number);
    if (ry === year && rm === month) {
      setCrossMonthRegRecord(null);
      return undefined;
    }
    let active = true;
    hrmsApi
      .getMyAttendance({ month: rm, year: ry, _t: Date.now() })
      .then((res) => {
        if (!active) return;
        const found = (res?.data?.records || []).find((r) => r.workDate === regForm.workDate) || null;
        setCrossMonthRegRecord(found);
      })
      .catch(() => {
        if (active) setCrossMonthRegRecord(null);
      });
    return () => {
      active = false;
    };
  }, [regModal, regForm.workDate, year, month]);

  const regDateRecord = useMemo(() => {
    if (!regForm.workDate) return null;
    const [ry, rm] = regForm.workDate.split("-").map(Number);
    if (ry === year && rm === month) {
      return (data?.records || []).find((r) => r.workDate === regForm.workDate) || null;
    }
    return crossMonthRegRecord;
  }, [data?.records, regForm.workDate, year, month, crossMonthRegRecord]);

  const regPreviewOut = buildLocalDateTime(regForm.workDate, regForm.checkOutTime);
  const regCheckInDate = regDateRecord?.checkInAt ? new Date(regDateRecord.checkInAt) : null;
  const regInvalidCheckOut = Boolean(
    regPreviewOut && regCheckInDate && regPreviewOut <= regCheckInDate
  );

  const handleRegularize = async (e) => {
    e.preventDefault();
    if (regInvalidCheckOut) {
      setFeedback({
        type: "error",
        message: `Requested Check-Out (${formatTime12(regPreviewOut)}) must be later than Check-In (${formatTime12(regCheckInDate)}). Please verify AM/PM.`,
      });
      return;
    }
    setSubmitting(true);
    setFeedback({ type: "", message: "" });
    try {
      const payload = {
        workDate: regForm.workDate,
        requestedStatus: regForm.requestedStatus,
        reason: regForm.reason,
      };
      if (regPreviewOut) {
        payload.requestedCheckOutAt = regPreviewOut.toISOString();
      }
      await hrmsApi.myRegularize(payload);
      setRegModal(false);
      setRegForm((prev) => ({ ...prev, checkOutTime: "", reason: "" }));
      setFeedback({ type: "success", message: "Regularization request submitted." });
      await loadAttendance();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err.response?.data?.message || "Regularization request failed.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openMissedCheckOutModal = (rec) => {
    setRegForm({
      workDate: rec?.workDate || toIstYmd(),
      requestedStatus: "Present",
      checkOutTime: "",
      reason: "",
    });
    setRegModal(true);
  };

  const employee = data?.employee;
  const site = employee?.siteId;
  const todayRecord = data?.todayRecord;
  const summary = data?.monthlySummary || {};
  const canCheckIn = !todayRecord?.checkInAt;
  const canCheckOut = Boolean(todayRecord?.checkInAt && !todayRecord?.checkOutAt);
  const allRecords = data?.records || [];
  const missedCheckOutRecords = allRecords.filter(
    (r) => r.checkInAt && !r.checkOutAt && r.regularization?.status !== "Pending"
  );
  const regularizationHistory = allRecords.filter(
    (r) => r.regularization?.status && r.regularization.status !== "None"
  );

  // Geofence / Office location visual calculation
  const geofenceInfo = useMemo(() => {
    if (!site || site.latitude == null || site.longitude == null) {
      return {
        configured: false,
        label:
          coords.latitude != null
            ? "Office location captured"
            : "Detecting current location...",
        within: coords.latitude != null ? true : null,
        distance: null,
      };
    }
    const radius = site.geofenceRadiusMeters || 100;
    if (coords.latitude == null || coords.longitude == null) {
      return { configured: true, radius, label: `${site.name} (${radius} m radius)`, within: null, distance: null };
    }
    const dist = haversineMeters(coords.latitude, coords.longitude, Number(site.latitude), Number(site.longitude));
    return {
      configured: true,
      radius,
      distance: dist,
      within: dist <= radius,
      label: dist <= radius ? `Within ${site.name} geofence (${dist} m)` : `Outside ${site.name} geofence (${dist} m / ${radius} m)`,
    };
  }, [site, coords]);

  // Build 1-row employee array strictly for the logged-in user
  const selfCalendarEmployees = useMemo(() => {
    if (!employee) return [];
    const days = {};
    for (const r of data?.records || []) {
      if (r.workDate) days[r.workDate] = r;
    }
    return [
      {
        employeeId: employee._id,
        employeeCode: employee.employeeCode,
        fullName: employee.fullName,
        departmentName: employee.departmentId?.name || "—",
        dateOfJoining: employee.dateOfJoining ? new Date(employee.dateOfJoining).toISOString().slice(0, 10) : null,
        days,
        leaves: data?.leaves || [],
      },
    ];
  }, [employee, data?.records, data?.leaves]);

  if (loading && !data) {
    return <LoadingState label="Loading your attendance..." />;
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mark Attendance</h1>
          <p className="text-sm text-slate-500">
            Capture a live photo and location to mark your attendance at the office.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRegModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileEdit className="h-3.5 w-3.5" /> Request Regularization
          </button>
          <button
            type="button"
            onClick={loadAttendance}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <FeedbackBanner
        feedback={feedback.message ? { type: feedback.type, text: feedback.message } : null}
        onClose={() => setFeedback({ type: "", message: "" })}
      />

      {/* Main Mark Attendance Card (Matches Screenshot 1) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Live Camera / Captured Photo */}
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-900">
              {capturedPreviewUrl ? (
                <img
                  src={capturedPreviewUrl}
                  alt="Captured selfie"
                  className="h-full w-full object-cover"
                />
              ) : (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
              )}
              <canvas ref={canvasRef} className="hidden" />

              {/* Top Overlay Badges */}
              <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                <span
                  className={`h-2 w-2 rounded-full ${
                    photoConfirmed ? "bg-emerald-400" : cameraStatus === "ready" ? "animate-pulse bg-red-500" : "bg-slate-400"
                  }`}
                />
                {photoConfirmed
                  ? "PHOTO CONFIRMED"
                  : capturedPreviewUrl
                  ? "PREVIEW"
                  : cameraStatus === "ready"
                  ? "LIVE • Front Camera"
                  : "Front Camera"}
              </div>
              {cameraStatus === "ready" && !capturedPreviewUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const next = facingMode === "user" ? "environment" : "user";
                    setFacingMode(next);
                    startCamera(next);
                  }}
                  title="Switch camera"
                  className="absolute right-3 top-3 rounded-full bg-slate-900/75 p-2 text-white hover:bg-slate-900"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Idle / Ready-to-Open Overlay */}
              {cameraStatus === "idle" && !capturedPreviewUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/85 p-4 text-center text-white">
                  <Camera className="mb-2 h-9 w-9 text-slate-300" />
                  <p className="text-xs text-slate-300 mb-3">
                    {!canCheckIn && !canCheckOut
                      ? "Today's attendance is completed"
                      : "Click below to open front camera"}
                  </p>
                  {(canCheckIn || canCheckOut) && (
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#8b1a2b] px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-[#731422]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Capture Live Photo
                    </button>
                  )}
                </div>
              )}

              {/* Face frame corner guides */}
              {!capturedPreviewUrl && cameraStatus === "ready" && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-40 w-36">
                    <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-lg border-l-2 border-t-2 border-white/80" />
                    <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-lg border-r-2 border-t-2 border-white/80" />
                    <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-lg border-b-2 border-l-2 border-white/80" />
                    <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-lg border-b-2 border-r-2 border-white/80" />
                  </div>
                </div>
              )}

              {/* Camera Error Overlay */}
              {cameraStatus === "error" && !capturedPreviewUrl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 p-4 text-center text-white">
                  <Camera className="mb-2 h-8 w-8 text-slate-400" />
                  <p className="text-xs font-medium text-slate-200">{cameraError || "Camera unavailable"}</p>
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="mt-2 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25"
                  >
                    Retry Camera
                  </button>
                </div>
              )}

              {/* Capture / Retake / Confirm Photo Controls */}
              <div className="absolute bottom-3 left-0 right-0 flex flex-wrap justify-center gap-2 px-3">
                {capturedPreviewUrl ? (
                  <>
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900/85 px-3.5 py-2 text-xs font-semibold text-white shadow-lg hover:bg-slate-900"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retake
                    </button>
                    {!photoConfirmed ? (
                      <button
                        type="button"
                        onClick={() => setPhotoConfirmed(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Photo
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-700/90 px-3 py-2 text-xs font-semibold text-white shadow-lg">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Photo Confirmed
                      </span>
                    )}
                  </>
                ) : cameraStatus === "ready" ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCapturePhoto}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#8b1a2b] px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-[#731422]"
                    >
                      <Camera className="h-3.5 w-3.5" /> Capture Live Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-900"
                    >
                      Cancel
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right: Attendance Verification + Geofence */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="space-y-3 md:col-span-7">
                <h2 className="text-base font-bold text-slate-900">Attendance Verification</h2>

                <ul className="space-y-1.5 text-xs">
                  <li className="flex items-center gap-2">
                    {photoConfirmed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : capturedPreviewUrl || cameraStatus === "ready" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                    )}
                    <span className="font-medium text-slate-700">
                      {photoConfirmed
                        ? "Photo Captured & Confirmed"
                        : capturedPreviewUrl
                        ? "Photo Preview (Click Confirm Photo)"
                        : cameraStatus === "ready"
                        ? "Camera Ready"
                        : "Camera Ready to Capture"}
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    {gpsStatus === "ready" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                    )}
                    <span className="font-medium text-slate-700">
                      {gpsStatus === "ready" ? "GPS captured" : gpsStatus === "capturing" ? "Capturing GPS..." : gpsError || "GPS not captured"}
                    </span>
                    <button
                      type="button"
                      onClick={captureGps}
                      className="ml-auto text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      Refresh
                    </button>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="font-medium text-slate-700">Time verified</span>
                  </li>
                  <li className="flex items-center gap-2">
                    {geofenceInfo.within === true ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : geofenceInfo.within === false ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span className="font-medium text-slate-700">{geofenceInfo.label}</span>
                  </li>
                </ul>

                {/* Metadata rows */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                    <span className="w-24 text-slate-500">Date</span>
                    <span className="font-semibold text-slate-800">: {formatDisplayDate(data?.today || liveTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span className="w-24 text-slate-500">Server Time</span>
                    <span className="font-semibold text-slate-800">: {formatTimeWithSeconds(liveTime)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span className="w-24 text-slate-500">Office / Site</span>
                    <span className="truncate font-semibold text-slate-800">
                      : {site?.name || "Not Assigned (Contact Admin/HR)"}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="w-24 shrink-0 text-slate-500">Current Loc</span>
                    <span className="font-semibold text-slate-800">
                      : {coords.address || (coords.latitude != null ? "Location captured" : "Detecting...")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span className="w-24 text-slate-500">Coordinates</span>
                    <span className="font-mono text-[11px] font-semibold text-slate-800">
                      : {coords.latitude != null ? `${coords.latitude}°, ${coords.longitude}°` : "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                    <span className="w-24 text-slate-500">Accuracy</span>
                    <span className="font-semibold text-slate-800">
                      : {coords.accuracy != null ? `${coords.accuracy} m` : coords.source === "ip" ? "Auto IP" : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Visual Geofence Radius Box */}
              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-3 md:col-span-5">
                <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                  <div
                    className="absolute inset-0 opacity-30"
                    style={{
                      backgroundImage:
                        "linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)",
                      backgroundSize: "18px 18px",
                    }}
                  />
                  <div
                    className={`flex h-24 w-24 items-center justify-center rounded-full border-2 ${
                      geofenceInfo.within === false
                        ? "border-red-500 bg-red-500/15"
                        : "border-emerald-500 bg-emerald-500/15"
                    }`}
                  >
                    <MapPin
                      className={`h-6 w-6 ${
                        geofenceInfo.within === false ? "text-red-600" : "text-[#8b1a2b]"
                      }`}
                    />
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      geofenceInfo.within === false ? "bg-red-500" : "bg-emerald-500"
                    }`}
                  />
                  {geofenceInfo.configured
                    ? `Allowed radius (${geofenceInfo.radius} m)`
                    : coords.latitude != null
                    ? "Auto GPS Location Active"
                    : "Waiting for GPS Location"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Check-in & Check-out Summary Cards */}
        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Check-in Card */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CheckCircle2
                  className={`h-4 w-4 ${todayRecord?.checkInAt ? "text-emerald-600" : "text-slate-300"}`}
                />
                Check-in
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  todayRecord?.checkInAt
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-700"
                }`}
              >
                {todayRecord?.checkInAt ? "Completed" : "Pending"}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
                {checkInThumbUrl ? (
                  <img src={checkInThumbUrl} alt="Check-in" className="h-full w-full object-cover" />
                ) : canCheckIn && capturedPreviewUrl ? (
                  <img src={capturedPreviewUrl} alt="Ready" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-5 w-5 text-slate-400" />
                )}
              </div>
              <div className="grid flex-1 grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Check-in Time</div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">
                    {formatTime12(todayRecord?.checkInAt)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Location & Geo</div>
                  <div className="mt-0.5 font-semibold text-emerald-700">
                    {todayRecord?.checkInAt
                      ? todayRecord?.checkInLocation?.withinGeofence
                        ? "Geofence Approved"
                        : todayRecord?.checkInLocation?.latitude != null
                        ? "GPS Saved"
                        : "Recorded"
                      : "—"}
                  </div>
                  {todayRecord?.checkInLocation?.address && (
                    <div className="truncate text-[11px] text-slate-500" title={todayRecord.checkInLocation.address}>
                      {todayRecord.checkInLocation.address}
                    </div>
                  )}
                  {todayRecord?.checkInLocation?.latitude != null && (
                    <div className="font-mono text-[10px] text-slate-400">
                      {todayRecord.checkInLocation.latitude}°, {todayRecord.checkInLocation.longitude}°
                    </div>
                  )}
                  {todayRecord?.checkInDistanceMeters != null && (
                    <div className="text-[11px] text-slate-400">
                      {todayRecord.checkInDistanceMeters} m from site
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Check-out Card */}
          <div
            className={`rounded-xl border p-4 transition ${
              canCheckOut ? "border-amber-300 bg-amber-50/20" : "border-slate-200 bg-white"
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Clock
                  className={`h-4 w-4 ${todayRecord?.checkOutAt ? "text-emerald-600" : canCheckOut ? "text-amber-600" : "text-slate-400"}`}
                />
                Check-out
              </div>
              <div className="flex items-center gap-2">
                {canCheckOut && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      if (!photoConfirmed) {
                        if (cameraStatus === "idle" || cameraStatus === "error") startCamera(facingMode);
                        else if (cameraStatus === "ready") handleCapturePhoto();
                        return;
                      }
                      handlePunch("out");
                    }}
                    className="rounded-lg bg-[#8b1a2b] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#731422] disabled:opacity-50"
                  >
                    {submitting ? "Saving..." : photoConfirmed ? "Confirm Check-Out" : "Capture & Check-Out"}
                  </button>
                )}
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    todayRecord?.checkOutAt
                      ? "bg-emerald-50 text-emerald-700"
                      : canCheckOut
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {todayRecord?.checkOutAt ? "Completed" : canCheckOut ? "Ready" : "Waiting for Check-in"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
                {checkOutThumbUrl ? (
                  <img src={checkOutThumbUrl} alt="Check-out" className="h-full w-full object-cover" />
                ) : canCheckOut && capturedPreviewUrl ? (
                  <img src={capturedPreviewUrl} alt="Ready" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-5 w-5 text-slate-400" />
                )}
              </div>
              <div className="grid flex-1 grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Check-out Time</div>
                  <div className="mt-0.5 text-base font-bold text-slate-900">
                    {formatTime12(todayRecord?.checkOutAt)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Location & Geo</div>
                  <div className="mt-0.5 font-semibold text-emerald-700">
                    {todayRecord?.checkOutAt
                      ? todayRecord?.checkOutLocation?.withinGeofence
                        ? "Geofence Approved"
                        : todayRecord?.checkOutLocation?.latitude != null
                        ? "GPS Saved"
                        : "Recorded"
                      : "—"}
                  </div>
                  {todayRecord?.checkOutLocation?.address && (
                    <div className="truncate text-[11px] text-slate-500" title={todayRecord.checkOutLocation.address}>
                      {todayRecord.checkOutLocation.address}
                    </div>
                  )}
                  {todayRecord?.checkOutDistanceMeters != null && (
                    <div className="text-[11px] text-slate-400">
                      {todayRecord.checkOutDistanceMeters} m from site
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Confirm / Cancel Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {canCheckIn && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (!photoConfirmed) {
                  if (cameraStatus === "idle") startCamera(facingMode);
                  setFeedback({
                    type: "error",
                    message: "Capture and confirm your live photo first, then click Confirm Check-In.",
                  });
                  return;
                }
                handlePunch("in");
              }}
              className="inline-flex min-w-[220px] items-center justify-center gap-2 rounded-lg bg-[#8b1a2b] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#731422] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Confirm Check-In
            </button>
          )}
          {canCheckOut && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                if (!photoConfirmed) {
                  if (cameraStatus === "idle" || cameraStatus === "error") {
                    startCamera(facingMode);
                  } else if (cameraStatus === "ready") {
                    handleCapturePhoto();
                  }
                  return;
                }
                handlePunch("out");
              }}
              className="inline-flex min-w-[240px] items-center justify-center gap-2 rounded-lg bg-[#8b1a2b] px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#731422] disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : photoConfirmed ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              {photoConfirmed ? "Confirm Check-Out" : "Capture Photo & Check-Out"}
            </button>
          )}
          {!canCheckIn && !canCheckOut && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Attendance Completed ({todayRecord?.status} • {Math.round(((todayRecord?.workingMinutes || 0) / 60) * 10) / 10} hrs)
            </span>
          )}
          {(capturedPreviewUrl || cameraStatus === "ready") && (
            <button
              type="button"
              onClick={handleCancelPhoto}
              className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
        </div>

        {/* Inline Error Notice near action buttons */}
        {feedback.type === "error" && feedback.message && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Policy Notice */}
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900">
          <Info className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            <strong>Policy:</strong> Photo and location are captured only for attendance verification.
          </span>
        </div>
      </div>

      {/* Monthly KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard label="Present Days" value={summary.counts?.Present ?? 0} tone="bg-emerald-50 text-emerald-700" />
        <KpiCard label="Late Marks" value={summary.counts?.Late ?? 0} tone="bg-amber-50 text-amber-700" />
        <KpiCard label="Half-Day" value={summary.counts?.["Half-Day"] ?? 0} tone="bg-sky-50 text-sky-700" />
        <KpiCard label="Absent" value={summary.counts?.Absent ?? 0} tone="bg-rose-50 text-rose-700" />
        <KpiCard label="Working Hours" value={`${Math.round(((summary.totalWorkingMinutes || 0) / 60) * 10) / 10}h`} tone="bg-slate-100 text-slate-700" />
      </div>

      {/* Monthly Attendance Calendar Grid (Strictly Own Data) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">My Monthly Attendance Calendar</h2>
            <p className="text-xs text-slate-500">
              Showing only your own attendance records. Click any day badge to view punch times and selfies.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {new Date(2026, idx, 1).toLocaleString("en", { month: "long" })}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            />
          </div>
        </div>

        <AttendanceCalendarGrid
          year={year}
          month={month}
          employees={selfCalendarEmployees}
          holidays={data?.holidays || []}
          isSelf={true}
        />
      </div>

      {/* Missed Check-Out Quick Action */}
      {missedCheckOutRecords.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-2">
          <div className="text-xs font-black text-amber-900">
            Attendance Records Missing Check-Out ({missedCheckOutRecords.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {missedCheckOutRecords.map((r) => (
              <button
                key={r._id}
                type="button"
                onClick={() => openMissedCheckOutModal(r)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                <FileEdit className="h-3.5 w-3.5" />
                Missed Check-Out ({r.workDate} · In {formatTime12(r.checkInAt)})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* My Regularization Requests */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">My Regularization Requests</h2>
            <p className="text-xs text-slate-500">
              Track your missed check-out and attendance regularization requests with HR review remarks.
            </p>
          </div>
        </div>
        {regularizationHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs font-semibold text-slate-500">
            No regularization requests submitted for this month.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Req. Check-Out</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3">Requested On</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">HR Review Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {regularizationHistory.map((r) => {
                  const st = r.regularization?.status;
                  const badgeCls =
                    st === "Approved"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : st === "Rejected"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-800 border-amber-200";
                  return (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-mono font-bold text-slate-800">{r.workDate}</td>
                      <td className="py-2 px-3 font-mono">
                        {r.regularization?.requestedCheckOutAt
                          ? formatTime12(r.regularization.requestedCheckOutAt)
                          : "—"}
                      </td>
                      <td className="py-2 px-3 text-slate-700 max-w-[220px]">{r.regularization?.reason || "—"}</td>
                      <td className="py-2 px-3 text-slate-500">
                        {r.regularization?.requestedAt
                          ? new Date(r.regularization.requestedAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeCls}`}>
                          {st}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        {r.regularization?.reviewRemarks || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Regularization Modal */}
      {regModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Request Attendance Regularization</h3>
              <button type="button" onClick={() => setRegModal(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRegularize} className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Work Date</label>
                <input
                  type="date"
                  required
                  value={regForm.workDate}
                  onChange={(e) => setRegForm((p) => ({ ...p, workDate: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Actual Check-Out Time (For Missed Check-Out)
                  <span className="ml-1.5 font-normal text-slate-400">(24-hr IST, e.g. 18:40 = 06:40 PM)</span>
                </label>
                <input
                  type="time"
                  value={regForm.checkOutTime}
                  onChange={(e) => setRegForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                {regCheckInDate && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Recorded Check-In: <strong className="text-slate-700">{formatTime12(regCheckInDate)}</strong>
                    {regPreviewOut && !regInvalidCheckOut && (
                      <>
                        {" "}· Selected Out: <strong className="text-emerald-700">{formatTime12(regPreviewOut)}</strong>{" "}
                        ({Math.round((regPreviewOut - regCheckInDate) / 60000)} mins)
                      </>
                    )}
                  </p>
                )}
                {regInvalidCheckOut && (
                  <p className="mt-1 text-[11px] font-semibold text-rose-600">
                    Selected Check-Out ({formatTime12(regPreviewOut)}) is earlier than or equal to Check-In ({formatTime12(regCheckInDate)}). Please check AM/PM.
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Requested Status</label>
                <select
                  value={regForm.requestedStatus}
                  onChange={(e) => setRegForm((p) => ({ ...p, requestedStatus: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="Present">Present</option>
                  <option value="Half-Day">Half-Day</option>
                  <option value="On Leave">On Leave</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Reason</label>
                <textarea
                  required
                  rows={3}
                  value={regForm.reason}
                  onChange={(e) => setRegForm((p) => ({ ...p, reason: e.target.value }))}
                  placeholder="Explain why regularization is needed..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRegModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || regInvalidCheckOut}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
