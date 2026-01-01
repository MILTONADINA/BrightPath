import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

const FinanceDashboard = lazy(() => import("@/pages/finance/FinanceDashboard"));
const FeeProfiles = lazy(() => import("@/pages/finance/FeeProfiles"));
const FinanceInvoices = lazy(() => import("@/pages/finance/FinanceInvoices"));
const PaymentsReceipts = lazy(() => import("@/pages/finance/PaymentsReceipts"));
const Reconciliation = lazy(() => import("@/pages/finance/Reconciliation"));
const FinanceReports = lazy(() => import("@/pages/finance/FinanceReports"));
const BankAccounts = lazy(() => import("@/pages/finance/BankAccounts"));
const FeeReminders = lazy(() => import("@/pages/finance/FeeRemindersPage"));
const FeesManagement = lazy(() => import("@/pages/finance/FeesManagement"));
const InvoicesManagement = lazy(() => import("@/pages/finance/InvoicesManagement"));
const BankTransfers = lazy(() => import("@/pages/BankTransfers"));
const PaymentHistory = lazy(() => import("@/pages/PaymentHistory"));
const PaymentPlans = lazy(() => import("@/pages/PaymentPlans"));
const RiskDashboard = lazy(() => import("@/pages/analytics/RiskDashboard"));


export const financeRoutes = (
  <>
    <Route
      path="/finance/dashboard"
      element={
        <RBACRoute path="/finance/dashboard">
          <FinanceDashboard />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/fee-profiles"
      element={
        <RBACRoute path="/finance/fee-profiles">
          <FeeProfiles />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/invoices"
      element={
        <RBACRoute path="/finance/invoices">
          <FinanceInvoices />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/payments-receipts"
      element={
        <RBACRoute path="/finance/payments-receipts">
          <PaymentsReceipts />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/reconciliation"
      element={
        <RBACRoute path="/finance/reconciliation">
          <Reconciliation />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/reports"
      element={
        <RBACRoute path="/finance/reports">
          <FinanceReports />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/bank-accounts"
      element={
        <RBACRoute path="/finance/bank-accounts">
          <BankAccounts />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/reminders"
      element={
        <RBACRoute path="/finance/reminders">
          <FeeReminders />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/fees-management"
      element={
        <RBACRoute path="/finance/fees-management">
          <FeesManagement />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/invoices-management"
      element={
        <RBACRoute path="/finance/invoices-management">
          <InvoicesManagement />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/bank-transfers"
      element={
        <RBACRoute path="/finance/bank-transfers">
          <BankTransfers />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/payment-history"
      element={
        <RBACRoute path="/finance/payment-history">
          <PaymentHistory />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/payment-plans"
      element={
        <RBACRoute path="/finance/payment-plans">
          <PaymentPlans />
        </RBACRoute>
      }
    />
    <Route
      path="/finance/risk"
      element={
        <RBACRoute path="/finance/risk">
          <RiskDashboard />
        </RBACRoute>
      }
    />
  </>
);
