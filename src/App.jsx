import React from "react";
import ProtectedRoute from "./ProtectedRoute";
import { Routes, Route, Navigate, useParams } from "react-router-dom";

// Existing Login Page
import Login from "./login/login.jsx";

// Associate & Customer Dashboards
import AssociateDashboard from "./assets/pages/associate/AssociateDashboard.jsx";
import CustomerDashboard from "./assets/pages/customer/CustomerDashboard.jsx";

// Admin Layout & Components
import AdminLayout from "./assets/Layouts/AdminLayout.jsx";
import Dashboard from "./assets/pages/admin/Dashboard.jsx";

// Office Layout & Components
import OfficeLayout from "./assets/Layouts/OfficeLayout.jsx";
import OfficeDashboard from "./assets/pages/office/OfficeDashboard.jsx";
import OfficePermissionGuard from "./assets/components/office/OfficePermissionGuard.jsx";

// Master Submodule Pages
import ProjectMaster from "./assets/pages/admin/master/ProjectMaster.jsx";
import SectorMaster from "./assets/pages/admin/master/SectorMaster.jsx";
import BlockMaster from "./assets/pages/admin/master/BlockMaster.jsx";
import PlotSizeMaster from "./assets/pages/admin/master/PlotSizeMaster.jsx";
import PlotSizeList from "./assets/pages/admin/master/PlotSizeList.jsx";
import PlcMaster from "./assets/pages/admin/master/PlcMaster.jsx";
import PlcList from "./assets/pages/admin/master/PlcList.jsx";
import PlotMaster from "./assets/pages/admin/master/PlotMaster.jsx";
import PlotDetail from "./assets/pages/admin/master/PlotDetail.jsx";
import PlotList from "./assets/pages/admin/master/PlotList.jsx";
import AddBank from "./assets/pages/admin/master/AddBank.jsx";
import BankList from "./assets/pages/admin/master/BankList.jsx";
import SetCharges from "./assets/pages/admin/master/SetCharges.jsx";

// Payout Submodule Pages
import AdminMonthlyPayouts from "./assets/pages/admin/payout/AdminMonthlyPayouts.jsx";

// Permission Submodule Pages
import AddUser from "./assets/pages/admin/permission/AddUser.jsx";
import UserList from "./assets/pages/admin/permission/UserList.jsx";
import SetPermission from "./assets/pages/admin/permission/SetPermission.jsx";

// Team Submodule Pages
import TeamTree from "./assets/pages/admin/team/TeamTree.jsx";
import TeamDirect from "./assets/pages/admin/team/TeamDirect.jsx";

// Associate Submodule Pages
import LevelRegistration from "./assets/pages/admin/associate/LevelRegistration.jsx";
import LevelAssociateList from "./assets/pages/admin/associate/LevelAssociateList.jsx";
import DirectRegistration from "./assets/pages/admin/associate/DirectRegistration.jsx";
import DirectAssociateList from "./assets/pages/admin/associate/DirectAssociateList.jsx";

// Customer Submodule Pages
import CustomerRegistration from "./assets/pages/admin/customer/CustomerRegistration.jsx";
import CustomerList from "./assets/pages/admin/customer/CustomerList.jsx";

// Booking & Plot Approval
import PlotApprovalRequests from "./assets/pages/admin/booking/PlotApprovalRequests.jsx";
import PlotBookingForm from "./assets/pages/admin/booking/PlotBookingForm.jsx";

// Plot Sub-module Pages
import PlotListPage from "./assets/pages/admin/plot/PlotListPage.jsx";
import PayPlotAmount from "./assets/pages/admin/plot/PayPlotAmount.jsx";
import PayEmi from "./assets/pages/admin/plot/PayEmi.jsx";
import CancelPlot from "./assets/pages/admin/plot/CancelPlot.jsx";
import CancelPlotList from "./assets/pages/admin/plot/CancelPlotList.jsx";
import HoldPlot from "./assets/pages/admin/plot/HoldPlot.jsx";
import PlotHoldList from "./assets/pages/admin/plot/PlotHoldList.jsx";
import PlotRegistry from "./assets/pages/admin/plot/PlotRegistry.jsx";
import PlotRegistryList from "./assets/pages/admin/plot/PlotRegistryList.jsx";
import PrintReceipt from "./assets/pages/admin/plot/PrintReceipt.jsx";
import PlotStatus from "./assets/pages/admin/plot/PlotStatus.jsx";
import AllProjectsPlotOverview from "./assets/pages/admin/plot/AllProjectsPlotOverview.jsx";

// Accounts Sub-module Pages
import ApprovePayment from "./assets/pages/admin/accounts/ApprovePayment.jsx";
import PayPayout from "./assets/pages/admin/accounts/PayPayout.jsx";
import TrialBalance from "./assets/pages/admin/accounts/TrialBalance.jsx";
import AdvancePayment from "./assets/pages/admin/accounts/AdvancePayment.jsx";
import AdvancePaymentList from "./assets/pages/admin/accounts/AdvancePaymentList.jsx";
import DayBook from "./assets/pages/admin/accounts/DayBook.jsx";
import ExpenseEntry from "./assets/pages/admin/accounts/ExpenseEntry.jsx";
import CreditOtherIncome from "./assets/pages/admin/accounts/CreditOtherIncome.jsx";
import BalanceSheet from "./assets/pages/admin/accounts/BalanceSheet.jsx";

// Reports Module
import ReportsPage from "./assets/pages/admin/reports/ReportsPage.jsx";
import Ledger from "./assets/pages/admin/Ledger.jsx";

const OFFICE_REPORT_PERMISSIONS = {
  "payout-report": "report_payout_view",
  "direct-payout-report": "report_direct_payout_view",
  "monthly-payout-report": "report_monthly_payout_view",
  "club-income-statement": "report_club_income_view",
  "payment-collection": "report_payment_collection_view",
  "due-installment-statement": "report_due_installment_view",
  "bounced-cheques": "report_bounced_cheque_view",
  "bank-statement": "report_bank_statement_view",
  "self-team-business": "report_self_team_business_view",
  "project-plot-summary": "report_project_plot_summary_view",
};

function OfficeReportGuard() {
  const { reportId } = useParams();
  const required = OFFICE_REPORT_PERMISSIONS[reportId] || "reports_view";
  return (
    <OfficePermissionGuard
      requiredPermission={required}
      altPermission="reports_view"
      moduleTitle="Reports"
    >
      <ReportsPage />
    </OfficePermissionGuard>
  );
}

// HRMS Phase 1 Module
import HrmsLayout from "./hrms/components/HrmsLayout.jsx";
import HrmsOverview from "./hrms/pages/HrmsOverview.jsx";
import HrmsEmployees from "./hrms/pages/HrmsEmployees.jsx";
import HrmsDepartments from "./hrms/pages/HrmsDepartments.jsx";
import HrmsSites from "./hrms/pages/HrmsSites.jsx";
import HrmsAuditLogs from "./hrms/pages/HrmsAuditLogs.jsx";
import HrmsShifts from "./hrms/pages/HrmsShifts.jsx";
import HrmsAttendance from "./hrms/pages/HrmsAttendance.jsx";
import HrmsLeaves from "./hrms/pages/HrmsLeaves.jsx";
import HrmsHolidays from "./hrms/pages/HrmsHolidays.jsx";
import HrmsOvertime from "./hrms/pages/HrmsOvertime.jsx";
import HrmsDocuments from "./hrms/pages/HrmsDocuments.jsx";
import HrmsSalaryStructures from "./hrms/pages/HrmsSalaryStructures.jsx";
import HrmsPayroll from "./hrms/pages/HrmsPayroll.jsx";
import HrmsEmployeeAdvances from "./hrms/pages/HrmsEmployeeAdvances.jsx";
import HrmsEmployeeBonuses from "./hrms/pages/HrmsEmployeeBonuses.jsx";
import HrmsPayslips from "./hrms/pages/HrmsPayslips.jsx";
import HrmsPayrollHistory from "./hrms/pages/HrmsPayrollHistory.jsx";
import HrmsReports from "./hrms/pages/HrmsReports.jsx";
import EmployeeAttendance from "./hrms/pages/EmployeeAttendance.jsx";
import EmployeeLeaves from "./hrms/pages/EmployeeLeaves.jsx";

// Not Found Page
import NotFound from "./assets/pages/NotFound.jsx";

export default function App() {
  return (
    <Routes>
      {/* Root redirects to login */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* Existing Common Login Route */}
      <Route path="/login" element={<Login />} />

      {/* Protected Associate Dashboard Routes */}
      <Route element={<ProtectedRoute allowedRole="associate" />}>
        <Route path="/associate/dashboard" element={<AssociateDashboard />} />
      </Route>
      <Route
        path="/associate-dashboard"
        element={<Navigate to="/associate/dashboard" replace />}
      />

      {/* Protected Customer Dashboard Routes */}
      <Route element={<ProtectedRoute allowedRole="customer" />}>
        <Route path="/customer/dashboard" element={<CustomerDashboard />} />
      </Route>
      <Route
        path="/customer-dashboard"
        element={<Navigate to="/customer/dashboard" replace />}
      />

      {/* Protected Office User Workspace & Dashboard Routes */}
      <Route element={<ProtectedRoute allowedRole="office_user" />}>
        <Route path="/office" element={<OfficeLayout />}>
          <Route index element={<Navigate to="/office/dashboard" replace />} />
          <Route path="dashboard" element={<OfficeDashboard />} />
          <Route path="attendance" element={<EmployeeAttendance />} />
          <Route path="leaves" element={<EmployeeLeaves />} />
          <Route path="payslips" element={<HrmsPayslips selfService />} />

          {/* Dynamic HR Management Submodules (Guarded by Admin-assigned permissions) */}
          <Route path="hrms" element={<HrmsLayout />}>
            <Route
              index
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_overview_view"
                  altPermission="hrms_full_access"
                  moduleTitle="HR Overview"
                >
                  <HrmsOverview />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="employees"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_employee_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Employees"
                >
                  <HrmsEmployees />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="departments"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_department_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Departments"
                >
                  <HrmsDepartments />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="sites"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_site_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Sites"
                >
                  <HrmsSites />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="shifts"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_shift_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Shifts"
                >
                  <HrmsShifts />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="attendance"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_attendance_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Attendance"
                >
                  <HrmsAttendance />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="leaves"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_leave_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Leaves"
                >
                  <HrmsLeaves />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="holidays"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_holiday_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Holidays"
                >
                  <HrmsHolidays />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="overtime"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_overtime_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Overtime"
                >
                  <HrmsOvertime />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="salary-structures"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_salary_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Salary Structures"
                >
                  <HrmsSalaryStructures />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="advances"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_advance_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Employee Advances"
                >
                  <HrmsEmployeeAdvances />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="bonuses"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_bonus_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Employee Bonus"
                >
                  <HrmsEmployeeBonuses />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="payroll"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_payroll_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Payroll"
                >
                  <HrmsPayroll />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="payslips"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_payslip_admin_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Payslips"
                >
                  <HrmsPayslips />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="payroll-history"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_payroll_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Payroll History"
                >
                  <HrmsPayrollHistory />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="reports"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_report_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Reports"
                >
                  <HrmsReports />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="documents"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_file_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Documents"
                >
                  <HrmsDocuments />
                </OfficePermissionGuard>
              }
            />
            <Route
              path="audit-logs"
              element={
                <OfficePermissionGuard
                  requiredPermission="hrms_audit_view"
                  altPermission="hrms_full_access"
                  moduleTitle="Audit Logs"
                >
                  <HrmsAuditLogs />
                </OfficePermissionGuard>
              }
            />
          </Route>

          {/* Master Submodules (Guarded by Admin-assigned permissions) */}
          <Route
            path="master/project"
            element={
              <OfficePermissionGuard
                requiredPermission="master_project_view"
                moduleTitle="Project Master"
              >
                <ProjectMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/sector"
            element={
              <OfficePermissionGuard
                requiredPermission="master_sector_view"
                moduleTitle="Sector Master"
              >
                <SectorMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/block"
            element={
              <OfficePermissionGuard
                requiredPermission="master_block_view"
                moduleTitle="Block Master"
              >
                <BlockMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plot-size"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plotsize_view"
                moduleTitle="Plot Size Master"
              >
                <PlotSizeMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plot-size/list"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plotsize_view"
                moduleTitle="Plot Size List"
              >
                <PlotSizeList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plc"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plc_view"
                moduleTitle="PLC Master"
              >
                <PlcMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plc/list"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plc_view"
                moduleTitle="PLC List"
              >
                <PlcList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plot"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plot_view"
                moduleTitle="Plot Master"
              >
                <PlotMaster />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/plot/list"
            element={
              <OfficePermissionGuard
                requiredPermission="master_plot_view"
                moduleTitle="Plot List"
              >
                <PlotList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/bank"
            element={
              <OfficePermissionGuard
                requiredPermission="master_bank_view"
                moduleTitle="Add Bank"
              >
                <AddBank />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/bank/list"
            element={
              <OfficePermissionGuard
                requiredPermission="master_bank_view"
                moduleTitle="Bank List"
              >
                <BankList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="master/set-charges"
            element={
              <OfficePermissionGuard
                requiredPermission="master_charges_view"
                altPermission="master_setcharges_view"
                moduleTitle="Set Charges"
              >
                <SetCharges />
              </OfficePermissionGuard>
            }
          />

          {/* Associate Submodules (Guarded by Permission) */}
          <Route
            path="associate/level-registration"
            element={
              <OfficePermissionGuard
                requiredPermission="assoc_level_reg_view"
                moduleTitle="Level Associate Registration"
              >
                <LevelRegistration />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="associate/level-list"
            element={
              <OfficePermissionGuard
                requiredPermission="assoc_level_list_view"
                moduleTitle="Level Associate List"
              >
                <LevelAssociateList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="associate/direct-registration"
            element={
              <OfficePermissionGuard
                requiredPermission="assoc_direct_reg_view"
                moduleTitle="Direct Associate Registration"
              >
                <DirectRegistration />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="associate/direct-list"
            element={
              <OfficePermissionGuard
                requiredPermission="assoc_direct_list_view"
                moduleTitle="Direct Associate List"
              >
                <DirectAssociateList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="monthly-payouts"
            element={
              <OfficePermissionGuard
                requiredPermission="assoc_monthly_payouts_view"
                moduleTitle="Monthly Payouts"
              >
                <AdminMonthlyPayouts />
              </OfficePermissionGuard>
            }
          />

          {/* Customer Submodules (Guarded by Permission) */}
          <Route
            path="customer/registration"
            element={
              <OfficePermissionGuard
                requiredPermission="cust_reg_view"
                moduleTitle="Customer Registration"
              >
                <CustomerRegistration />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="customer/list"
            element={
              <OfficePermissionGuard
                requiredPermission="cust_list_view"
                moduleTitle="Customer List"
              >
                <CustomerList />
              </OfficePermissionGuard>
            }
          />

          {/* Team Submodules (Guarded by Permission) */}
          <Route
            path="team/tree"
            element={
              <OfficePermissionGuard
                requiredPermission="team_tree_view"
                moduleTitle="Team Tree View"
              >
                <TeamTree />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="team/direct"
            element={
              <OfficePermissionGuard
                requiredPermission="team_direct_view"
                moduleTitle="Direct Team"
              >
                <TeamDirect />
              </OfficePermissionGuard>
            }
          />

          {/* Permission Submodules (Guarded by Permission) */}
          <Route
            path="permission/add-user"
            element={
              <OfficePermissionGuard
                requiredPermission="perm_adduser_view"
                moduleTitle="Add User"
              >
                <AddUser />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="permission/user-list"
            element={
              <OfficePermissionGuard
                requiredPermission="perm_userlist_view"
                moduleTitle="User List"
              >
                <UserList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="permission/set-permission"
            element={
              <OfficePermissionGuard
                requiredPermission="perm_setpermission_view"
                moduleTitle="Set Permission"
              >
                <SetPermission />
              </OfficePermissionGuard>
            }
          />

          {/* Plot Booking & Approvals (Guarded by Permission) */}
          <Route
            path="plot/booking"
            element={
              <OfficePermissionGuard
                requiredPermission="booking_view"
                moduleTitle="Plot Booking"
              >
                <PlotBookingForm />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="booking"
            element={
              <OfficePermissionGuard
                requiredPermission="booking_view"
                moduleTitle="Plot Booking"
              >
                <PlotBookingForm />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot-booking"
            element={
              <OfficePermissionGuard
                requiredPermission="booking_view"
                moduleTitle="Plot Approval & Booking"
              >
                <PlotApprovalRequests />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot-requests"
            element={
              <OfficePermissionGuard
                requiredPermission="plot_approvals_view"
                altPermission="booking_view"
                moduleTitle="Plot Approval & Booking"
              >
                <PlotApprovalRequests />
              </OfficePermissionGuard>
            }
          />

          {/* Plot Sub-module Routes (Office) */}
          <Route
            path="plot/list"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_list_view" moduleTitle="Plot List">
                <PlotListPage />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/pay-plot-amount"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_pay_amount_view" moduleTitle="Pay Plot Amount">
                <PayPlotAmount />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/pay-emi"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_pay_emi_view" moduleTitle="Pay EMI">
                <PayEmi />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/cancel-plot"
            element={
              <OfficePermissionGuard requiredPermission="plot_approvals_view" altPermission="plot_cancel_view" moduleTitle="Cancel Plot">
                <CancelPlot />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/cancel-plot-list"
            element={
              <OfficePermissionGuard requiredPermission="plot_approvals_view" altPermission="plot_cancel_list_view" moduleTitle="Cancel Plot List">
                <CancelPlotList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/hold-plot"
            element={
              <OfficePermissionGuard requiredPermission="plot_approvals_view" altPermission="plot_hold_view" moduleTitle="Hold Plot">
                <HoldPlot />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/plot-hold-list"
            element={
              <OfficePermissionGuard requiredPermission="plot_approvals_view" altPermission="plot_hold_list_view" moduleTitle="Plot Hold List">
                <PlotHoldList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/plot-registry"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_registry_view" moduleTitle="Plot Registry">
                <PlotRegistry />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/plot-registry-list"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_registry_list_view" moduleTitle="Plot Registry List">
                <PlotRegistryList />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/print-receipt"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_print_receipt_view" moduleTitle="Print Receipt">
                <PrintReceipt />
              </OfficePermissionGuard>
            }
          />
          <Route
            path="plot/plot-status"
            element={
              <OfficePermissionGuard requiredPermission="booking_view" altPermission="plot_status_view" moduleTitle="Plot Status">
                <PlotStatus />
              </OfficePermissionGuard>
            }
          />
          <Route path="reports/:reportId" element={<OfficeReportGuard />} />
        </Route>
      </Route>
      <Route
        path="/office-dashboard"
        element={<Navigate to="/office/dashboard" replace />}
      />

      {/* Protected Admin Routes (Only Primary System Administrator) */}
      <Route element={<ProtectedRoute allowedRole="admin" />}>
        <Route path="/plot" element={<AllProjectsPlotOverview />} />
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />

          {/* Master Submodules */}
          <Route path="master/project" element={<ProjectMaster />} />
          <Route path="master/sector" element={<SectorMaster />} />
          <Route path="master/block" element={<BlockMaster />} />
          <Route path="master/plot-size" element={<PlotSizeMaster />} />
          <Route path="master/plot-size/list" element={<PlotSizeList />} />
          <Route path="master/plc" element={<PlcMaster />} />
          <Route path="master/plc/list" element={<PlcList />} />
          <Route path="master/plot" element={<PlotMaster />} />
          <Route path="master/plot-detail" element={<PlotDetail />} />
          <Route path="master/plot/list" element={<PlotList />} />
          <Route path="master/bank" element={<AddBank />} />
          <Route path="master/bank/list" element={<BankList />} />
          <Route path="master/set-charges" element={<SetCharges />} />
          <Route
            path="master/account-head"
            element={<Navigate to="/admin/master/bank" replace />}
          />
          <Route
            path="master/account-head/list"
            element={<Navigate to="/admin/master/bank/list" replace />}
          />

          {/* Permission Submodules */}
          <Route
            path="permissions"
            element={<Navigate to="/admin/permission/user-list" replace />}
          />
          <Route
            path="permission"
            element={<Navigate to="/admin/permission/user-list" replace />}
          />
          <Route path="permission/add-user" element={<AddUser />} />
          <Route path="permission/user-list" element={<UserList />} />
          <Route path="permission/set-permission" element={<SetPermission />} />

          {/* Team Submodules */}
          <Route
            path="team"
            element={<Navigate to="/admin/team/tree" replace />}
          />
          <Route path="team/tree" element={<TeamTree />} />
          <Route path="team/direct" element={<TeamDirect />} />

          {/* Associate Submodules */}
          <Route
            path="associate/level-registration"
            element={<LevelRegistration />}
          />
          <Route
            path="associate/level-list"
            element={<LevelAssociateList />}
          />
          <Route
            path="associate/direct-registration"
            element={<DirectRegistration />}
          />
          <Route
            path="associate/direct-list"
            element={<DirectAssociateList />}
          />
          <Route
            path="associate/monthly-payouts"
            element={<AdminMonthlyPayouts />}
          />
          <Route path="monthly-payouts" element={<AdminMonthlyPayouts />} />

          {/* Customer Submodules */}
          <Route
            path="customer/registration"
            element={<CustomerRegistration />}
          />
          <Route path="customer/list" element={<CustomerList />} />
          <Route
            path="customers"
            element={<Navigate to="/admin/customer/registration" replace />}
          />
          <Route
            path="customer"
            element={<Navigate to="/admin/customer/registration" replace />}
          />

          {/* Plot Booking & Approvals */}
          <Route path="plot/booking" element={<PlotBookingForm />} />
          <Route path="booking" element={<PlotBookingForm />} />
          <Route path="plot-booking" element={<PlotApprovalRequests />} />
          <Route path="plot-requests" element={<PlotApprovalRequests />} />

          {/* Plot Sub-module Routes */}
          <Route path="plot/list" element={<PlotListPage />} />
          <Route path="plot/pay-plot-amount" element={<PayPlotAmount />} />
          <Route path="plot/pay-emi" element={<PayEmi />} />
          <Route path="plot/cancel-plot" element={<CancelPlot />} />
          <Route path="plot/cancel-plot-list" element={<CancelPlotList />} />
          <Route path="plot/hold-plot" element={<HoldPlot />} />
          <Route path="plot/plot-hold-list" element={<PlotHoldList />} />
          <Route path="plot/plot-registry" element={<PlotRegistry />} />
          <Route path="plot/plot-registry-list" element={<PlotRegistryList />} />
          <Route path="plot/print-receipt" element={<PrintReceipt />} />
          <Route path="plot/plot-status" element={<PlotStatus />} />

          {/* Accounts Sub-module Routes */}
          <Route
            path="accounts"
            element={<Navigate to="/admin/accounts/approve-payment" replace />}
          />
          <Route path="accounts/approve-payment" element={<ApprovePayment />} />
          <Route path="accounts/pay-payout" element={<PayPayout />} />
          <Route path="accounts/trial-balance" element={<TrialBalance />} />
          <Route path="accounts/advance-payment" element={<AdvancePayment />} />
          <Route path="accounts/advance-payment-list" element={<AdvancePaymentList />} />
          <Route path="accounts/day-book" element={<DayBook />} />
          <Route path="accounts/expense-entry" element={<ExpenseEntry />} />
          <Route path="accounts/credit-other-income" element={<CreditOtherIncome />} />
          <Route path="accounts/balance-sheet" element={<BalanceSheet />} />

          {/* Admin Ledger Module Routes */}
          <Route path="ledger" element={<Ledger />} />
          <Route path="ledger/:tab" element={<Ledger />} />

          {/* Reports Module Routes */}
          <Route
            path="reports"
            element={<Navigate to="/admin/reports/payout-report" replace />}
          />
          <Route path="reports/:reportId" element={<ReportsPage />} />

          {/* HRMS Phase 1-3 Routes */}
          <Route path="hr-management" element={<Navigate to="/admin/hrms" replace />} />
          <Route path="hrms" element={<HrmsLayout />}>
            <Route index element={<HrmsOverview />} />
            <Route path="employees" element={<HrmsEmployees />} />
            <Route path="departments" element={<HrmsDepartments />} />
            <Route path="sites" element={<HrmsSites />} />
            <Route path="shifts" element={<HrmsShifts />} />
            <Route path="attendance" element={<HrmsAttendance />} />
            <Route path="leaves" element={<HrmsLeaves />} />
            <Route path="holidays" element={<HrmsHolidays />} />
            <Route path="overtime" element={<HrmsOvertime />} />
            <Route path="salary-structures" element={<HrmsSalaryStructures />} />
            <Route path="payroll" element={<HrmsPayroll />} />
            <Route path="advances" element={<HrmsEmployeeAdvances />} />
            <Route path="bonuses" element={<HrmsEmployeeBonuses />} />
            <Route path="payslips" element={<HrmsPayslips />} />
            <Route path="payroll-history" element={<HrmsPayrollHistory />} />
            <Route path="reports" element={<HrmsReports />} />
            <Route path="documents" element={<HrmsDocuments />} />
            <Route path="audit-logs" element={<HrmsAuditLogs />} />
          </Route>
        </Route>
      </Route>
      <Route
        path="/admin-dashboard"
        element={<Navigate to="/admin/dashboard" replace />}
      />

      {/* Wildcard 404 Route */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
