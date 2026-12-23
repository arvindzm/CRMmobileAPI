import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import api from '../../../services/api';
import hrmsApi from '../../../hrms/services/hrmsApi';
import AttendanceCalendarGrid from '../../../hrms/components/AttendanceCalendarGrid';
import {
  Crown, Sparkles, TrendingUp, BarChart3, ChevronDown, ChevronLeft, ChevronRight,
  IndianRupee, GitBranch, Maximize2, UserCheck, Briefcase, Globe, ArrowRight,
  UserX, FileWarning, CheckCircle2, ShieldCheck, Activity, Trophy, CalendarClock,
  FileText, Clock3
} from 'lucide-react';

ChartJS.register(ArcElement, Tooltip, Legend);

const plotStatusColors = {
  Available: '#f59e0b',
  Booked: '#3b82f6',
  'On Hold': '#374151',
  Registered: '#4d9375',
  Cancelled: '#ef4444',
};

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatArea = (value) =>
  `${(Number(value) || 0).toFixed(2)} Sq. Mtr.`;

export default function Dashboard() {
  const [selectedSite, setSelectedSite] = useState('All Sites');
  const [siteDropdownOpen, setSiteDropdownOpen] = useState(false);

  const [associateStats, setAssociateStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  });
  const [associateStatsLoading, setAssociateStatsLoading] = useState(true);

  const [customerStats, setCustomerStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
  });
  const [customerStatsLoading, setCustomerStatsLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    stats: {
      totalBookings: 0,
      totalBusiness: 0,
      directBusiness: 0,
      levelBusiness: 0,
      unclassifiedBusiness: 0,
      bookedAreaSqM: 0,
      onHoldAreaSqM: 0,
      registeredAreaSqM: 0,
      inactiveAssociates: 0,
      pendingDocuments: 0,
      pendingPayouts: 0,
    },
    sitePlotStats: { "All Sites": [] },
    recentBookings: [],
    topPerformer: null,
    pendingActions: {
      pendingDocuments: 0,
      pendingPayouts: 0,
      emiDueToday: null,
      expiringHolds: null,
    },
  });

  const [dashboardStatsLoading, setDashboardStatsLoading] = useState(true);
  const [attCalMonthYear, setAttCalMonthYear] = useState(() => ({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
  }));
  const [attCalData, setAttCalData] = useState({ employees: [], holidays: [] });
  const [attCalLoading, setAttCalLoading] = useState(true);
  const [attCalAllowed, setAttCalAllowed] = useState(true);

  useEffect(() => {
    let active = true;
    setAttCalLoading(true);
    hrmsApi
      .getAttendanceCalendar({ month: attCalMonthYear.month, year: attCalMonthYear.year })
      .then((res) => {
        if (active) {
          setAttCalData(res.data || { employees: [], holidays: [] });
          setAttCalAllowed(true);
        }
      })
      .catch((err) => {
        if (active) {
          if (err?.response?.status === 403 || err?.response?.status === 401) {
            setAttCalAllowed(false);
          }
          setAttCalData({ employees: [], holidays: [] });
        }
      })
      .finally(() => {
        if (active) setAttCalLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attCalMonthYear.month, attCalMonthYear.year]);

  useEffect(() => {
    let isMounted = true;

    const fetchAssociateStats = async () => {
      try {
        const response = await api.get('/associates/stats');
        const stats = response.data?.stats || {};

        if (isMounted) {
          setAssociateStats({
            total: Number(stats.total) || 0,
            active: Number(stats.active) || 0,
            inactive: Number(stats.inactive) || 0,
          });
        }
      } catch (error) {
        console.error('Failed to fetch associate statistics:', error);
      } finally {
        if (isMounted) {
          setAssociateStatsLoading(false);
        }
      }
    };

    fetchAssociateStats();

    return () => {
      isMounted = false;
    };
  }, []);

  // Payment Analytics (Date / Week / Month / Year / All Time)
  const [payPeriod, setPayPeriod] = useState("month");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payAnalytics, setPayAnalytics] = useState({
    summary: {
      incomes: { total: 0, thisYear: 0, thisMonth: 0, thisWeek: 0, today: 0 },
      expenses: { total: 0, thisYear: 0, thisMonth: 0, thisWeek: 0, today: 0 },
    },
    series: [],
  });
  const [payAnalyticsLoading, setPayAnalyticsLoading] = useState(true);
  const [hoveredPointIdx, setHoveredPointIdx] = useState(null);

  useEffect(() => {
    let active = true;
    setPayAnalyticsLoading(true);
    api
      .get("/dashboard/payment-analytics", {
        params: {
          period: payPeriod,
          ...(payPeriod === "date" ? { date: payDate } : {}),
        },
      })
      .then((res) => {
        if (active && res.data?.success) {
          setPayAnalytics({
            summary: res.data.summary || {
              incomes: { total: 0, thisYear: 0, thisMonth: 0, thisWeek: 0, today: 0 },
              expenses: { total: 0, thisYear: 0, thisMonth: 0, thisWeek: 0, today: 0 },
            },
            series: Array.isArray(res.data.series) ? res.data.series : [],
          });
          setHoveredPointIdx(null);
        }
      })
      .catch((err) => console.error("Payment analytics error:", err))
      .finally(() => {
        if (active) setPayAnalyticsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [payPeriod, payDate]);

  useEffect(() => {
    let isMounted = true;

    const fetchCustomerStats = async () => {
      try {
        const response = await api.get('/customers/stats');
        const stats = response.data?.stats || {};

        if (isMounted) {
          setCustomerStats({
            total: Number(stats.total) || 0,
            active: Number(stats.active) || 0,
            inactive: Number(stats.inactive) || 0,
          });
        }
      } catch (error) {
        console.error('Failed to fetch customer statistics:', error);
      } finally {
        if (isMounted) {
          setCustomerStatsLoading(false);
        }
      }
    };

    fetchCustomerStats();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchDashboardStats = async () => {
      try {
        const response = await api.get('/dashboard/stats');
        const data = response.data || {};

        if (isMounted && data.success) {
          if (data.stats && data.stats.totalAssociates !== undefined) {
            setAssociateStats((prev) => ({
              ...prev,
              total: Number(data.stats.totalAssociates) || prev.total,
              active: Number(data.stats.activeAssociates) || prev.active,
              inactive: Number(data.stats.inactiveAssociates) || prev.inactive,
            }));
            setAssociateStatsLoading(false);
          }
          setDashboardData((previous) => ({
            ...previous,
            stats: { ...previous.stats, ...(data.stats || {}) },
            sitePlotStats: data.sitePlotStats || previous.sitePlotStats,
            recentBookings: Array.isArray(data.recentBookings)
              ? data.recentBookings
              : [],
            topPerformer: data.topPerformer || null,
            pendingActions: {
              ...previous.pendingActions,
              ...(data.pendingActions || {}),
            },
          }));
        }
      } catch (error) {
        console.error('Failed to fetch admin dashboard statistics:', error);
      } finally {
        if (isMounted) setDashboardStatsLoading(false);
      }
    };

    fetchDashboardStats();

    return () => {
      isMounted = false;
    };
  }, []);

  const availableSites = Object.keys(dashboardData.sitePlotStats || {});
  const activeSite = dashboardData.sitePlotStats?.[selectedSite]
    ? selectedSite
    : 'All Sites';
  const activePercentage = associateStats.total > 0
    ? Math.round((associateStats.active / associateStats.total) * 100)
    : 0;

  return (
    <div className="w-full pb-14 font-sans text-slate-800">
      
      {/* Top Section: First 4 Gradient Metric Cards */}
      <div className="dashboard-metrics-grid">
        
        {/* Card 1: Pink/Purple Gradient - Total Associates */}
        <div className="dashboard-metric-card bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 text-white">
          <div className="card-top">
            <span className="card-title">Total Associates</span>
          </div>
          <div className="card-bottom">
            <div className="card-icon-box">
              <BarChart3 className="metric-svg-icon text-white" />
            </div>
            <div className="card-value-box">
              <h3 className="card-value">{associateStatsLoading ? "..." : associateStats.total}</h3>
              <p className="card-subtext">{associateStatsLoading ? "Loading database..." : `${associateStats.active} Active • ${associateStats.inactive} Inactive`}</p>
            </div>
          </div>
        </div>

        {/* Card 2: Deep Purple/Violet Gradient - Total Customer */}
        <div className="dashboard-metric-card bg-gradient-to-r from-purple-600 via-indigo-600 to-indigo-700 text-white">
          <div className="card-top">
            <span className="card-title">Total Customer</span>
          </div>
          <div className="card-bottom">
            <div className="card-icon-box">
              <div className="h-7 flex items-end gap-1.5 px-1">
                <span className="w-1.5 h-3 bg-white rounded-full"></span>
                <span className="w-1.5 h-6.5 bg-white rounded-full"></span>
                <span className="w-1.5 h-4.5 bg-white rounded-full"></span>
                <span className="w-1.5 h-7 bg-white rounded-full"></span>
              </div>
            </div>
            <div className="card-value-box">
              <h3 className="card-value">{customerStatsLoading ? "..." : customerStats.total}</h3>
              <p className="card-subtext">{customerStatsLoading ? "Loading..." : `${customerStats.active} active • ${customerStats.inactive} inactive`}</p>
            </div>
          </div>
        </div>

        {/* Card 3: Cyan/Blue Gradient - Total Bookings */}
        <div className="dashboard-metric-card bg-gradient-to-r from-cyan-500 via-teal-500 to-blue-600 text-white">
          <div className="card-top">
            <span className="card-title">Total Bookings</span>
            <div className="bg-white/25 hover:bg-white/35 transition-colors px-2.5 py-0.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs">
              All Time
            </div>
          </div>
          <div className="card-bottom">
            <div className="card-icon-box">
              <svg className="metric-wave-icon w-11 h-6 stroke-white fill-none stroke-[2.5]" viewBox="0 0 100 30">
                <path d="M0 25 Q 25 5, 50 20 T 100 10" />
              </svg>
            </div>
            <div className="card-value-box">
              <h3 className="card-value">{dashboardStatsLoading ? "..." : dashboardData.stats.totalBookings}</h3>
              <p className="card-subtext">All recorded bookings</p>
            </div>
          </div>
        </div>

        {/* Card 4: Orange/Amber Gradient - Total Active Associate */}
        <div className="dashboard-metric-card bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white">
          <div className="card-top">
            <span className="card-title">Total Active Associate</span>
          </div>
          <div className="card-bottom">
            <div className="card-icon-box">
              <BarChart3 className="metric-svg-icon text-white" />
            </div>
            <div className="card-value-box">
              <h3 className="card-value">{associateStatsLoading ? "..." : associateStats.active}</h3>
              <p className="card-subtext">{associateStatsLoading ? "Loading..." : `${associateStats.inactive} inactive`}</p>
            </div>
          </div>
        </div>

      </div>

      {/* Second Row: 4 Metric Cards (Total Business, Direct Business, Level Business, Booked Area) */}
      <div className="dashboard-metrics-grid">
        
        {/* Card 5: Emerald/Teal Gradient - Total Business */}
        <div className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-emerald-500 via-teal-600 to-cyan-700 text-white">
          <div className="card-top-title">
            <span className="card-title">Total Business</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">{dashboardStatsLoading ? "..." : `INR ${formatCurrency(dashboardData.stats.totalBusiness)}`}</h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Verified payment collections</span>
            <div className="card-icon-box">
              <IndianRupee className="metric-svg-icon text-white" />
            </div>
          </div>
        </div>

        {/* Card 6: Sapphire/Indigo Gradient - Direct Business */}
        <div className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-700 text-white">
          <div className="card-top-title">
            <span className="card-title">Direct Business</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">{dashboardStatsLoading ? "..." : `INR ${formatCurrency(dashboardData.stats.directBusiness)}`}</h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Direct associate collections</span>
            <div className="card-icon-box">
              <TrendingUp className="metric-svg-icon text-white" />
            </div>
          </div>
        </div>

        {/* Card 7: Violet/Purple Gradient - Level Business */}
        <div className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-700 text-white">
          <div className="card-top-title">
            <span className="card-title">Level Business</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">{dashboardStatsLoading ? "..." : `INR ${formatCurrency(dashboardData.stats.levelBusiness)}`}</h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Level associate collections</span>
            <div className="card-icon-box">
              <GitBranch className="metric-svg-icon text-white" />
            </div>
          </div>
        </div>

        {/* Card 8: Amber/Orange/Rose Gradient - Booked Area sq. mtr. */}
        <div className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-amber-500 via-orange-600 to-rose-600 text-white">
          <div className="card-top-title">
            <span className="card-title">Booked Area sq. mtr.</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">{dashboardStatsLoading ? "..." : formatArea(dashboardData.stats.bookedAreaSqM)}</h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Booked plot area</span>
            <div className="card-icon-box">
              <Maximize2 className="metric-svg-icon text-white" />
            </div>
          </div>
        </div>

      </div>

      {/* 4 Metric Cards (Inactive Associates, Pending Documents, Alloted Area, Registered Area) */}
      <div className="dashboard-metrics-grid mb-8">
        
        {/* Card 9: Inactive Associates */}
        <Link
          to="/admin/associate/direct-list"
          className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-rose-500 via-pink-600 to-red-600 text-white block no-underline hover:opacity-95"
        >
          <div className="card-top-title">
            <span className="card-title">Inactive Associates</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">{associateStatsLoading ? "..." : associateStats.inactive}</h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Action required</span>
            <div className="card-icon-box">
              <UserX className="metric-svg-icon text-white" />
            </div>
          </div>
        </Link>

        {/* Card 10: Pending Documents */}
        <Link
          to="/admin/associate/level-list"
          className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white block no-underline hover:opacity-95"
        >
          <div className="card-top-title">
            <span className="card-title">Pending Documents</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">
              {dashboardStatsLoading ? "..." : (dashboardData.stats.pendingDocuments ?? 0)}
            </h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Pending</span>
            <div className="card-icon-box">
              <FileWarning className="metric-svg-icon text-white" />
            </div>
          </div>
        </Link>

        {/* Card 11: Alloted Area */}
        <Link
          to="/admin/master/plot"
          className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-blue-600 via-cyan-600 to-teal-600 text-white block no-underline hover:opacity-95"
        >
          <div className="card-top-title">
            <span className="card-title">Alloted Area</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">
              {dashboardStatsLoading
                ? "..."
                : formatArea(dashboardData.stats.allottedAreaSqM ?? dashboardData.stats.bookedAreaSqM)}
            </h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Alloted</span>
            <div className="card-icon-box">
              <CheckCircle2 className="metric-svg-icon text-white" />
            </div>
          </div>
        </Link>

        {/* Card 12: Registered Area */}
        <Link
          to="/admin/master/plot"
          className="dashboard-metric-card dashboard-kpi-card bg-gradient-to-r from-emerald-600 via-teal-600 to-green-700 text-white block no-underline hover:opacity-95"
        >
          <div className="card-top-title">
            <span className="card-title">Registered Area</span>
          </div>
          <div className="card-middle-value">
            <h3 className="card-value">
              {dashboardStatsLoading ? "..." : formatArea(dashboardData.stats.registeredAreaSqM)}
            </h3>
          </div>
          <div className="card-bottom-row">
            <span className="card-subtext">Registered</span>
            <div className="card-icon-box">
              <ShieldCheck className="metric-svg-icon text-white" />
            </div>
          </div>
        </Link>

      </div>

      {/* Row 3: Plot Status Overview & Associate Health Gauge */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        
        {/* Left Card: Plot Status Overview */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-xl font-bold text-slate-900">Plot Status Overview</h2>

              {/* Site Dropdown Pill */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setSiteDropdownOpen(!siteDropdownOpen)}
                  className="bg-blue-50/80 hover:bg-blue-100/80 text-blue-600 text-xs font-bold px-3.5 py-1.5 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Globe size={14} className="text-blue-600" />
                  <span>{activeSite}</span>
                  <ChevronDown size={14} className="text-blue-600" />
                </button>

                {siteDropdownOpen && (
                  <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-lg border border-slate-100 py-1.5 z-30 text-xs">
                    {availableSites.map((site) => (
                      <button
                        key={site}
                        type="button"
                        onClick={() => {
                          setSelectedSite(site);
                          setSiteDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 hover:bg-slate-50 transition-colors font-medium ${
                          selectedSite === site ? 'text-blue-600 font-bold bg-blue-50/50' : 'text-slate-700'
                        }`}
                      >
                        {site}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Doughnut Ring Chart + Status Breakdown */}
            {(() => {
              const siteItems = dashboardData.sitePlotStats?.[activeSite] || [];
              const totalPlotsCount = siteItems.reduce(
                (sum, item) => sum + (Number(item.count) || 0),
                0
              );
              const chartData = {
                labels: siteItems.map((i) => i.label),
                datasets: [
                  {
                    data:
                      totalPlotsCount > 0
                        ? siteItems.map((i) => Number(i.count) || 0)
                        : [1],
                    backgroundColor:
                      totalPlotsCount > 0
                        ? siteItems.map(
                            (i) => plotStatusColors[i.label] || '#94a3b8'
                          )
                        : ['#e2e8f0'],
                    borderWidth: 0,
                  },
                ],
              };

              return (
                <div className="py-3 flex flex-col sm:flex-row items-center gap-6">
                  <div className="relative w-44 h-44 shrink-0">
                    <Doughnut
                      data={chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '64%',
                        plugins: {
                          legend: { display: false },
                          tooltip: {
                            enabled: totalPlotsCount > 0,
                            callbacks: {
                              label: (ctx) => {
                                const item = siteItems[ctx.dataIndex];
                                return item
                                  ? `${item.label}: ${item.count} (${item.pct}%)`
                                  : '';
                              },
                            },
                          },
                        },
                      }}
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-2xl font-black text-slate-900 leading-none">
                        {totalPlotsCount}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400 mt-1">
                        Total Plots
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 w-full space-y-2.5">
                    {siteItems.map((item) => (
                      <div
                        key={item.label}
                        className="flex items-center justify-between text-xs sm:text-sm"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor:
                                plotStatusColors[item.label] || '#94a3b8',
                            }}
                          />
                          <span className="font-semibold text-slate-600">
                            {item.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-black text-slate-900 tabular-nums">
                            {item.count}
                          </span>
                          <span className="w-9 text-right text-xs font-semibold text-slate-400 tabular-nums">
                            {item.pct}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Legend Footer */}
          <div className="pt-4 mt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" /> Available</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" /> Booked</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#374151]" /> On Hold</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#4d9375]" /> Registered</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#ef4444]" /> Cancelled</span>
          </div>
        </div>

        {/* Right Card: Associate Health (5-Segment Semi-Circular Gauge) */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Activity className="text-teal-600 w-5 h-5" /> Associate Health
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                {associateStatsLoading ? "..." : `${activePercentage}% Active`}
              </span>
            </div>

            {(() => {
              const pct = Math.max(0, Math.min(100, Number(activePercentage) || 0));
              const cx = 130;
              const cy = 115;
              const rOut = 84;
              const rIn = 50;
              const polar = (r, deg) => {
                const rad = (deg * Math.PI) / 180;
                return {
                  x: cx + r * Math.cos(rad),
                  y: cy - r * Math.sin(rad),
                };
              };
              const arcSlice = (startDeg, endDeg) => {
                const p1 = polar(rOut, startDeg);
                const p2 = polar(rOut, endDeg);
                const p3 = polar(rIn, endDeg);
                const p4 = polar(rIn, startDeg);
                return `M ${p1.x} ${p1.y} A ${rOut} ${rOut} 0 0 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rIn} ${rIn} 0 0 0 ${p4.x} ${p4.y} Z`;
              };
              const segments = [
                { range: "Between 0-20", label: "Below Par", color: "#e55353", s: 180, e: 144 },
                { range: "Between 20-40", label: "Bad", color: "#e99695", s: 144, e: 108 },
                { range: "Between 40-60", label: "Normal", color: "#e598e5", s: 108, e: 72 },
                { range: "Between 60-80", label: "Good", color: "#5b9bd5", s: 72, e: 36 },
                { range: "Between 80-100", label: "Exceptional", color: "#58c994", s: 36, e: 0 },
              ];
              const ticks = [
                { val: 0, deg: 180 },
                { val: 20, deg: 144 },
                { val: 40, deg: 108 },
                { val: 60, deg: 72 },
                { val: 80, deg: 36 },
                { val: 100, deg: 0 },
              ];
              const needleDeg = 180 - (pct / 100) * 180;
              const needleTip = polar(rOut + 8, needleDeg);
              const needleBaseL = polar(4, needleDeg + 90);
              const needleBaseR = polar(4, needleDeg - 90);
              const statusBand =
                pct >= 80
                  ? "Exceptional"
                  : pct >= 60
                  ? "Good"
                  : pct >= 40
                  ? "Normal"
                  : pct >= 20
                  ? "Bad"
                  : "Below Par";

              return (
                <div className="space-y-3">
                  <div className="flex flex-col items-center">
                    <div className="text-center mb-1">
                      <span className="text-2xl font-black text-slate-900">
                        {associateStatsLoading ? "..." : `${pct}%`}
                      </span>
                      <span className="ml-2 text-xs font-bold text-slate-500">
                        ({statusBand}) · {associateStatsLoading ? "..." : associateStats.total} Total
                      </span>
                    </div>
                    <svg viewBox="0 0 260 132" className="w-full max-w-[260px] h-auto overflow-visible">
                      {segments.map((seg) => (
                        <path key={seg.range} d={arcSlice(seg.s, seg.e)} fill={seg.color} />
                      ))}
                      {ticks.map((t) => {
                        const tIn = polar(rOut, t.deg);
                        const tOut = polar(rOut + 6, t.deg);
                        const lbl = polar(rOut + 15, t.deg);
                        return (
                          <g key={t.val}>
                            <line
                              x1={tIn.x}
                              y1={tIn.y}
                              x2={tOut.x}
                              y2={tOut.y}
                              stroke="#94a3b8"
                              strokeWidth="1.2"
                            />
                            <text
                              x={lbl.x}
                              y={lbl.y}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize="8.5"
                              fontWeight="700"
                              fill="#64748b"
                            >
                              {t.val}
                            </text>
                          </g>
                        );
                      })}
                      <polygon
                        points={`${needleBaseL.x},${needleBaseL.y} ${needleTip.x},${needleTip.y} ${needleBaseR.x},${needleBaseR.y}`}
                        fill="#1e293b"
                      />
                      <circle cx={cx} cy={cy} r="5.5" fill="#1e293b" />
                    </svg>
                  </div>

                  {/* 5-band Legend matching reference */}
                  <div className="space-y-1 text-[10px]">
                    {segments.map((seg) => (
                      <div key={seg.range} className="flex items-center gap-2">
                        <span
                          className="w-24 px-1.5 py-0.5 rounded font-bold text-slate-900 text-center"
                          style={{ backgroundColor: seg.color }}
                        >
                          {seg.range}
                        </span>
                        <span className="font-semibold text-slate-600">{seg.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 mt-3">
            <div className="p-2.5 bg-emerald-50/70 rounded-xl border border-emerald-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-slate-700">Active</span>
              </div>
              <span className="text-sm font-black text-emerald-700">
                {associateStatsLoading ? "..." : associateStats.active}
              </span>
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span className="text-xs font-bold text-slate-700">Inactive</span>
              </div>
              <span className="text-sm font-black text-slate-500">
                {associateStatsLoading ? "..." : associateStats.inactive}
              </span>
            </div>
          </div>
        </div>

      </div>

      {/* Row 4: Payment Analytics Graph (Income vs Expenses by Date / Week / Month / Year / All Time) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 mb-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-xl font-bold text-slate-900">Payment &amp; Income Overview</h2>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-4 h-1.5 rounded bg-emerald-600 inline-block" /> Income
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="w-4 h-1.5 rounded bg-rose-600 inline-block" /> Expenses
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "all", label: "ALL TIME" },
              { key: "year", label: "THIS YEAR" },
              { key: "month", label: "THIS MONTH" },
              { key: "week", label: "THIS WEEK" },
              { key: "date", label: "DATE" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPayPeriod(tab.key)}
                className={`px-3 py-1.5 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                  payPeriod === tab.key
                    ? "border-blue-600 text-blue-700 bg-blue-50/60 rounded-t-lg"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
            {payPeriod === "date" && (
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700"
              />
            )}
          </div>
        </div>

        {/* Dual-Line SVG Chart */}
        <div className="relative">
          {payAnalyticsLoading ? (
            <div className="h-56 flex items-center justify-center text-xs font-semibold text-slate-400">
              Loading payment analytics...
            </div>
          ) : payAnalytics.series.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs font-semibold text-slate-400">
              No income or expense records found for this period.
            </div>
          ) : (
            (() => {
              const series = payAnalytics.series;
              const W = 900;
              const H = 230;
              const padL = 62;
              const padR = 20;
              const padT = 16;
              const padB = 34;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const maxVal = Math.max(
                100,
                ...series.map((s) => Math.max(s.income || 0, s.expense || 0))
              );
              const xAt = (i) =>
                series.length === 1
                  ? padL + plotW / 2
                  : padL + (i / (series.length - 1)) * plotW;
              const yAt = (v) => padT + plotH - (v / maxVal) * plotH;

              const incPath = series
                .map((s, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yAt(s.income)}`)
                .join(" ");
              const expPath = series
                .map((s, i) => `${i === 0 ? "M" : "L"} ${xAt(i)} ${yAt(s.expense)}`)
                .join(" ");
              const labelStep = Math.max(1, Math.ceil(series.length / 12));

              return (
                <div className="w-full overflow-x-auto">
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px] h-60">
                    {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                      const y = padT + plotH * (1 - frac);
                      const val = Math.round(maxVal * frac);
                      return (
                        <g key={frac}>
                          <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" />
                          <text x={padL - 8} y={y} textAnchor="end" dominantBaseline="central" fontSize="10" fill="#64748b">
                            {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                          </text>
                        </g>
                      );
                    })}

                    <path d={incPath} fill="none" stroke="#16a34a" strokeWidth="2.2" />
                    <path d={expPath} fill="none" stroke="#dc2626" strokeWidth="2.2" />

                    {series.map((s, i) => {
                      const cx = xAt(i);
                      return (
                        <g key={s.key}>
                          <circle
                            cx={cx}
                            cy={yAt(s.income)}
                            r={hoveredPointIdx === i ? 5 : 3}
                            fill="#16a34a"
                          />
                          <circle
                            cx={cx}
                            cy={yAt(s.expense)}
                            r={hoveredPointIdx === i ? 5 : 3}
                            fill="#dc2626"
                          />
                          {i % labelStep === 0 && (
                            <text
                              x={cx}
                              y={H - 10}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#64748b"
                            >
                              {s.label}
                            </text>
                          )}
                          <rect
                            x={cx - 12}
                            y={padT}
                            width={24}
                            height={plotH}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredPointIdx(i)}
                            onMouseLeave={() => setHoveredPointIdx(null)}
                          />
                        </g>
                      );
                    })}
                  </svg>
                  {hoveredPointIdx !== null && series[hoveredPointIdx] && (
                    <div className="mt-1 text-xs font-semibold text-slate-700 flex items-center gap-4">
                      <span>{series[hoveredPointIdx].label}:</span>
                      <span className="text-emerald-700">
                        Income: Rs. {formatCurrency(series[hoveredPointIdx].income)}
                      </span>
                      <span className="text-rose-700">
                        Expenses: Rs. {formatCurrency(series[hoveredPointIdx].expense)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>

        {/* Incomes Summary Cards */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-800">Incomes</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-white">
            <div className="p-3.5 rounded-xl bg-emerald-600 shadow-xs">
              <div className="text-xs font-semibold opacity-90">Total</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.incomes.total)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-500 shadow-xs">
              <div className="text-xs font-semibold opacity-90">This Month</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.incomes.thisMonth)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-500/85 shadow-xs">
              <div className="text-xs font-semibold opacity-90">This Week</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.incomes.thisWeek)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-400 text-slate-900 shadow-xs">
              <div className="text-xs font-bold opacity-80">Today</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.incomes.today)}</div>
            </div>
          </div>
        </div>

        {/* Expenses Summary Cards */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-800">Expenses</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-white">
            <div className="p-3.5 rounded-xl bg-rose-600 shadow-xs">
              <div className="text-xs font-semibold opacity-90">Total</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.expenses.total)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-500 shadow-xs">
              <div className="text-xs font-semibold opacity-90">This Month</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.expenses.thisMonth)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-400 shadow-xs">
              <div className="text-xs font-semibold opacity-90">This Week</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.expenses.thisWeek)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-300 text-slate-900 shadow-xs">
              <div className="text-xs font-bold opacity-80">Today</div>
              <div className="text-lg font-black mt-0.5">Rs. {formatCurrency(payAnalytics.summary.expenses.today)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Bookings (Below Payment Analytics) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 mb-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-3">
          <h2 className="text-xl font-bold text-slate-900">Recent Bookings</h2>
          <Link
            to="/admin/plot-booking"
            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
          >
            View All <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-4 items-center bg-[#f8fafc] px-4 py-3 rounded-2xl text-[11px] font-bold text-slate-500 tracking-wider uppercase mb-1">
          <div>CUSTOMER</div>
          <div className="text-center">PLOT</div>
          <div className="text-right">AMOUNT</div>
          <div className="text-right">STATUS</div>
        </div>

        <div className="divide-y divide-slate-100">
          {dashboardData.recentBookings.length > 0 ? (
            dashboardData.recentBookings.map((b, idx) => (
              <div
                key={b.bookingNo || idx}
                className="grid grid-cols-4 items-center px-4 py-3 hover:bg-slate-50/60 transition-colors"
              >
                <div className="text-xs font-bold text-slate-800 leading-snug">
                  {b.customerName || "—"}
                </div>
                <div className="text-xs font-bold text-slate-700 text-center">
                  {b.plotNumber || "—"}
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-slate-500 mr-1">Rs.</span>
                  <span className="text-xs font-black text-slate-900">
                    {formatCurrency(b.netAmount)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-50 text-slate-600 border border-slate-200">
                    {b.status || "Pending"}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              No bookings found
            </div>
          )}
        </div>
      </div>

      {/* Row 5: Pending Actions & Top Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        
        {/* Card 1: Pending Actions */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Clock3 className="text-amber-500 w-5 h-5" /> Pending Actions
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                Action Items
              </span>
            </div>

            {/* 4 Action Tiles Grid */}
            <div className="grid grid-cols-2 gap-3">
              {/* Item 1: Pending Documents */}
              <Link
                to="/admin/associate/level-list"
                className="p-3.5 bg-slate-50 hover:bg-amber-50/70 rounded-2xl border border-slate-100 hover:border-amber-200 transition-all flex flex-col justify-between group no-underline"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-8 h-8 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center font-bold">
                    <FileText size={16} />
                  </span>
                  <span className="text-xl font-black text-slate-900 group-hover:text-amber-600 transition-colors">
                    {dashboardStatsLoading ? "..." : (dashboardData.pendingActions.pendingDocuments ?? 0)}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 leading-tight">Pending Documents</p>
                  <span className="text-[10px] text-slate-400 font-medium">Approve KYC</span>
                </div>
              </Link>

              {/* Item 2: EMI Due Today */}
              <Link
                to="/admin/reports/due-installment-statement"
                className="p-3.5 bg-slate-50 hover:bg-blue-50/70 rounded-2xl border border-slate-100 hover:border-blue-200 transition-all flex flex-col justify-between group no-underline"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                    <CalendarClock size={16} />
                  </span>
                  <span className="text-xl font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                    {dashboardStatsLoading ? "..." : (dashboardData.pendingActions.emiDueToday ?? 0)}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 leading-tight">EMI Due Today</p>
                  <span className="text-[10px] text-slate-400 font-medium">Due Installments</span>
                </div>
              </Link>

              {/* Item 3: Approve Payments */}
              <Link
                to="/admin/accounts"
                className="p-3.5 bg-slate-50 hover:bg-emerald-50/70 rounded-2xl border border-slate-100 hover:border-emerald-200 transition-all flex flex-col justify-between group no-underline"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                    <IndianRupee size={16} />
                  </span>
                  <span className="text-xl font-black text-slate-900 group-hover:text-emerald-600 transition-colors">
                    {dashboardStatsLoading
                      ? "..."
                      : (dashboardData.pendingActions.pendingPlotPayments ?? dashboardData.pendingActions.pendingPayouts ?? 0)}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 leading-tight">Approve Payments</p>
                  <span className="text-[10px] text-slate-400 font-medium">Payment Approvals</span>
                </div>
              </Link>

              {/* Item 4: Expiring Holds */}
              <Link
                to="/admin/plot/plot-hold-list"
                className="p-3.5 bg-slate-50 hover:bg-rose-50/70 rounded-2xl border border-slate-100 hover:border-rose-200 transition-all flex flex-col justify-between group no-underline"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-8 h-8 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                    <Clock3 size={16} />
                  </span>
                  <span className="text-xl font-black text-slate-900 group-hover:text-rose-600 transition-colors">
                    {dashboardStatsLoading ? "..." : (dashboardData.pendingActions.expiringHolds ?? 0)}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-700 leading-tight">Expiring Holds</p>
                  <span className="text-[10px] text-slate-400 font-medium">Hold List</span>
                </div>
              </Link>
            </div>
          </div>

          <div className="pt-3.5 mt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
            <span>Critical operation queues</span>
            {(() => {
              const pa = dashboardData.pendingActions || {};
              const totalPending =
                (pa.pendingDocuments || 0) +
                (pa.emiDueToday || 0) +
                (pa.pendingPlotPayments ?? pa.pendingPayouts ?? 0) +
                (pa.expiringHolds || 0);
              return totalPending > 0 ? (
                <span className="font-semibold text-amber-600 flex items-center gap-1">
                  <Clock3 size={13} /> {totalPending} pending
                </span>
              ) : (
                <span className="font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 size={13} /> All caught up
                </span>
              );
            })()}
          </div>
        </div>

        {/* Card 2: Top Performers */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <Trophy className="text-amber-500 w-5 h-5" /> Top Performers
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                <Sparkles size={12} className="text-amber-500" /> Top 1
              </span>
            </div>

            {/* Spotlight Card */}
            {dashboardData.topPerformer ? (
              <div className="p-4 bg-gradient-to-br from-amber-50/70 via-white to-slate-50 rounded-2xl border border-amber-200/60 mb-2">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-400 to-yellow-500 text-white flex items-center justify-center font-black shadow-xs">
                    <Crown size={18} />
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500 text-white shadow-xs">
                    Rank #1
                  </span>
                </div>

                <h4 className="text-base font-black text-slate-900 leading-tight">
                  {dashboardData.topPerformer.associateName}
                </h4>
                <p className="text-xs font-semibold text-slate-500 mt-1 flex items-center gap-1.5">
                  <span>ID:</span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-mono rounded-md font-bold text-[11px]">
                    {dashboardData.topPerformer.associateCode}
                  </span>
                </p>
                <p className="text-xs font-bold text-amber-700 mt-1.5">
                  INR {formatCurrency(dashboardData.topPerformer.business)}
                </p>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center text-xs text-slate-400 mb-2">
                {dashboardStatsLoading ? "Loading top performer..." : "No top performer data available yet."}
              </div>
            )}
          </div>

          {/* Status Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-2">
            <span className="text-[11px] font-medium text-slate-400">Leading Infratech Network</span>
            <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg flex items-center gap-1">
              <CheckCircle2 size={12} /> Active Top
            </span>
          </div>
        </div>

      </div>

      {/* Row 5: All-Employees Monthly Attendance Calendar (HRMS) */}
      {attCalAllowed && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-xs border border-slate-100 mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Monthly Attendance Calendar</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hover or click any employee&apos;s day badge to view punch-in/out times, location, and selfies.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={attCalMonthYear.month}
                onChange={(e) => setAttCalMonthYear((p) => ({ ...p, month: Number(e.target.value) }))}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
              >
                {Array.from({ length: 12 }, (_, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {new Date(2026, idx, 1).toLocaleString('en', { month: 'long' })}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={attCalMonthYear.year}
                onChange={(e) => setAttCalMonthYear((p) => ({ ...p, year: Number(e.target.value) }))}
                className="w-20 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white text-slate-700"
              />
              <Link
                to="/admin/hrms/attendance"
                className="text-xs font-bold text-[#5A0000] hover:underline flex items-center gap-1 ml-1"
              >
                Full Attendance <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          {attCalLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading monthly attendance calendar...</div>
          ) : (
            <AttendanceCalendarGrid
              year={attCalMonthYear.year}
              month={attCalMonthYear.month}
              employees={attCalData.employees || []}
              holidays={attCalData.holidays || []}
              isSelf={false}
            />
          )}
        </div>
      )}

    </div>
  );
}