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
  </>
);
