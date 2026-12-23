/**
 * Finance and billing route definitions.
 * Includes all /finance/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Finance lazy imports
const FinanceDashboard = lazyWithRetry(() => import("@/pages/finance/FinanceDashboard"), "FinanceDashboard");
const FeeProfiles = lazyWithRetry(() => import("@/pages/finance/FeeProfiles"), "FeeProfiles");
const InvoicesPage = lazyWithRetry(() => import("@/pages/finance/FinanceInvoices"), "InvoicesPage");
const PaymentsReceipts = lazyWithRetry(() => import("@/pages/finance/PaymentsReceipts"), "PaymentsReceipts");
const Reconciliation = lazyWithRetry(() => import("@/pages/finance/Reconciliation"), "Reconciliation");
const FinanceReports = lazyWithRetry(() => import("@/pages/finance/FinanceReports"), "FinanceReports");
const Analytics = lazyWithRetry(() => import("@/pages/Analytics"), "Analytics");
const PaymentAnalytics = lazyWithRetry(() => import("@/pages/finance/PaymentAnalytics"), "PaymentAnalytics");
const FeeStructureManagement = lazyWithRetry(() => import("@/pages/finance/FeeStructureManagement"), "FeeStructureManagement");
const StudentFinancialSummary = lazyWithRetry(() => import("@/pages/finance/StudentFinancialSummary"), "StudentFinancialSummary");
const BillingDashboard = lazyWithRetry(() => import("@/pages/finance/BillingDashboard"), "BillingDashboard");
const BankAccountsPage = lazyWithRetry(() => import("@/pages/finance/BankAccountsPage"), "BankAccountsPage");
const FeeStructuresPage = lazyWithRetry(() => import("@/pages/finance/FeeStructuresPage"), "FeeStructuresPage");
const SubscriptionBillingPage = lazyWithRetry(() => import("@/pages/finance/SubscriptionBillingPage"), "SubscriptionBillingPage");
const AirtelMoneyPayments = lazyWithRetry(() => import("@/pages/finance/AirtelMoneyPayments"), "AirtelMoneyPayments");
const MpesaPayments = lazyWithRetry(() => import("@/pages/finance/MpesaPayments"), "MpesaPayments");
const PDFGenerator = lazyWithRetry(() => import("@/pages/finance/PDFGenerator"), "PDFGenerator");
const HouseholdsManager = lazyWithRetry(() => import("@/pages/finance/HouseholdsManager"), "HouseholdsManager");
const MTNMobileMoneyPayments = lazyWithRetry(() => import("@/pages/finance/MTNMobileMoneyPayments"), "MTNMobileMoneyPayments");
const StripePaymentsManager = lazyWithRetry(() => import("@/pages/finance/StripePaymentsManager"), "StripePaymentsManager");
const SubscriptionAnalyticsDashboard = lazyWithRetry(() => import("@/pages/finance/SubscriptionAnalyticsDashboard"), "SubscriptionAnalyticsDashboard");
const BillingContactPage = lazyWithRetry(() => import("@/pages/finance/BillingContactPage"), "BillingContactPage");
const AirtelPaymentsPage = lazyWithRetry(() => import("@/pages/finance/AirtelPaymentsPage"), "AirtelPaymentsPage");
const PaymentGatewaySettingsPage = lazyWithRetry(() => import("@/pages/finance/PaymentGatewaySettingsPage"), "PaymentGatewaySettingsPage");
const FeeReminders = lazyWithRetry(() => import("@/pages/finance/FeeRemindersPage"), "FeeReminders");
const InvoiceDetail = lazyWithRetry(() => import("@/pages/InvoiceDetail"), "InvoiceDetail");
const StaffPaymentStatusPage = lazyWithRetry(() => import("@/pages/finance/StaffPaymentStatusPage"), "StaffPaymentStatusPage");
const InvoiceReportPage = lazyWithRetry(() => import("@/pages/finance/InvoiceReportPage"), "InvoiceReportPage");
const FinanceRecordsPage = lazyWithRetry(() => import("@/pages/finance/records/FinanceRecordsPage"), "FinanceRecordsPage");
const LearnerFinanceRecordsPage = lazyWithRetry(() => import("@/pages/finance/records/LearnerFinanceRecordsPage"), "LearnerFinanceRecordsPage");
const PaymentHistoryPage = lazyWithRetry(() => import("@/pages/PaymentHistory"), "PaymentHistoryPage");
const RefundsPage = lazyWithRetry(() => import("@/pages/finance/RefundsPage"), "RefundsPage");
const BankTransfersPage = lazyWithRetry(() => import("@/pages/BankTransfers"), "BankTransfersPage");
// Feature 18 finance adjustments (FR-007). Presentation-only route guard: the
// backend admission guard and capabilities decide every operation (FR-005).
const RecordSettlementPage = lazyWithRetry(() => import("@/pages/finance/adjustments/RecordSettlementPage"), "RecordSettlementPage");
const CorrectionsPage = lazyWithRetry(() => import("@/pages/finance/adjustments/CorrectionsPage"), "CorrectionsPage");
const CorrectionApprovalsPage = lazyWithRetry(() => import("@/pages/finance/adjustments/CorrectionApprovalsPage"), "CorrectionApprovalsPage");
const LedgerReportsPage = lazyWithRetry(() => import("@/pages/finance/adjustments/LedgerReportsPage"), "LedgerReportsPage");
const ExportsPage = lazyWithRetry(() => import("@/pages/finance/adjustments/ExportsPage"), "ExportsPage");
const AidDisabledPage = lazyWithRetry(() => import("@/pages/finance/adjustments/AidDisabledPage"), "AidDisabledPage");
const PaymentPlansDisabledPage = lazyWithRetry(() => import("@/pages/finance/adjustments/PaymentPlansDisabledPage"), "PaymentPlansDisabledPage");
const CollectionDisabledPage = lazyWithRetry(() => import("@/pages/finance/adjustments/CollectionDisabledPage"), "CollectionDisabledPage");
// feature-19 collection screens: presentation only; every operation stays refused by the server until its row is admitted (FR-005, FR-008). No navigation entry until a release profile lists it.
const FeeDraftsPage = lazyWithRetry(() => import("@/pages/finance/collection/FeeDraftsPage"), "FeeDraftsPage");
const ObligationIssuePage = lazyWithRetry(() => import("@/pages/finance/collection/ObligationIssuePage"), "ObligationIssuePage");
const SettlementAllocationPage = lazyWithRetry(() => import("@/pages/finance/collection/SettlementAllocationPage"), "SettlementAllocationPage");
const ProviderOperationsPage = lazyWithRetry(() => import("@/pages/finance/collection/ProviderOperationsPage"), "ProviderOperationsPage");
const ReversalsPage = lazyWithRetry(() => import("@/pages/finance/collection/ReversalsPage"), "ReversalsPage");
// FR-014 (BP-FEE-ITEM-001): fee items, created and superseded through GET/POST /finance/fee-items.
const FeeItemsPage = lazyWithRetry(() => import("@/pages/finance/collection/FeeItemsPage"), "FeeItemsPage");
// Feature 75: read-only provider payment operations (all operations disabled in release 1).
const PaymentOperationsPage = lazyWithRetry(() => import("@/pages/finance/payment-operations/PaymentOperationsPage"), "PaymentOperationsPage");

export const financeRoutes: RouteObject[] = [
  rbacRoute("/finance/dashboard", FinanceDashboard),
  rbacRoute("/finance/fee-profiles", FeeProfiles),
  rbacRoute("/finance/invoices", InvoicesPage),
  rbacRoute("/finance/invoices/:invoiceId/report", InvoiceReportPage),
  rbacRoute("/finance/records", FinanceRecordsPage),
  rbacRoute("/finance/records/:studentId", LearnerFinanceRecordsPage),
  rbacRoute("/finance/payments-receipts", PaymentsReceipts),
  rbacRoute("/finance/payments", PaymentsReceipts),
  rbacRoute("/finance/payments/:paymentId", StaffPaymentStatusPage),
  rbacRoute("/finance/reconciliation", Reconciliation),
  rbacRoute("/finance/reports", FinanceReports),
  rbacRoute("/finance/analytics", Analytics),
  rbacRoute("/finance/reminders", FeeReminders),
  rbacRoute("/finance/payment-analytics", PaymentAnalytics),
  rbacRoute("/finance/fee-structure", FeeStructureManagement),
  rbacRoute("/finance/student-summary", StudentFinancialSummary),
  rbacRoute("/finance/billing-dashboard", BillingDashboard),
  rbacRoute("/finance/bank-accounts", BankAccountsPage),
  rbacRoute("/finance/fee-structures", FeeStructuresPage),
  rbacRoute("/finance/subscription-billing", SubscriptionBillingPage),
  rbacRoute("/finance/airtel-money", AirtelMoneyPayments),
  rbacRoute("/finance/mpesa", MpesaPayments),
  rbacRoute("/finance/pdf-generator", PDFGenerator),
  rbacRoute("/finance/households", HouseholdsManager),
  rbacRoute("/finance/mtn-payments", MTNMobileMoneyPayments),
  // FR-028: POST /finance/payment-plans and the installment-mark route are
  // legacy writers disposed as DISABLED, so the plans surface is the read-only
  // disabled notice and the portal keeps no create/mark caller.
  rbacRoute("/finance/payment-plans", PaymentPlansDisabledPage),
  rbacRoute("/finance/stripe", StripePaymentsManager),
  rbacRoute("/finance/subscription-analytics", SubscriptionAnalyticsDashboard),
  rbacRoute("/finance/billing-contact", BillingContactPage),
  rbacRoute("/finance/airtel", AirtelPaymentsPage),
  rbacRoute("/finance/payment-gateway-settings", PaymentGatewaySettingsPage),
  rbacRoute("/finance/payment-history", PaymentHistoryPage),
  rbacRoute("/finance/refunds", RefundsPage),
  rbacRoute("/finance/bank-transfers", BankTransfersPage),
  rbacRoute("/finance/adjustments/settlements/new", RecordSettlementPage),
  rbacRoute("/finance/adjustments/corrections", CorrectionsPage),
  rbacRoute("/finance/adjustments/corrections/approvals", CorrectionApprovalsPage),
  rbacRoute("/finance/adjustments/reports", LedgerReportsPage),
  rbacRoute("/finance/adjustments/exports", ExportsPage),
  rbacRoute("/finance/adjustments/aid", AidDisabledPage),
  rbacRoute("/finance/adjustments/plans", PaymentPlansDisabledPage),
  rbacRoute("/finance/adjustments/collection", CollectionDisabledPage),
  rbacRoute("/finance/payment-operations", PaymentOperationsPage),
  rbacRoute("/invoice/:id", InvoiceDetail),
  rbacRoute("/finance/collection/fee-drafts", FeeDraftsPage),
  rbacRoute("/finance/collection/issue", ObligationIssuePage),
  rbacRoute("/finance/collection/settlements/:settlementId", SettlementAllocationPage),
  rbacRoute("/finance/collection/provider-operations", ProviderOperationsPage),
  rbacRoute("/finance/collection/reversals", ReversalsPage),
  rbacRoute("/finance/collection/fee-items", FeeItemsPage),
];
