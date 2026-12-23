import { Module } from '@nestjs/common';
import { ApiReplayModule } from '../common/api-replay/api-replay.module';
import { FeeStructuresService } from './fee-structures.service';
import { InvoicesService } from './invoices.service';
import { InvoicesQueryService } from './invoices-query.service';
import { InvoicesAnalyticsService } from './invoices-analytics.service';
import { PaymentsService } from './payments.service';
import { PaymentsQueryService } from './payments-query.service';
import { PaymentsPlansService } from './payments-plans.service';
import { PaymentInstallmentsService } from './payment-installments.service';
import { PaymentsWriteService } from './payments-write.service';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { FinanceStudentsService } from './finance-students.service';
import { FinanceController } from '../finance.controller';
import { BillingController } from './billing.controller';
import { BillingRateLimitController } from './billing-rate-limit.controller';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';
import { FinanceInvoicesController } from './finance-invoices.controller';
import { FinancePaymentsController } from './finance-payments.controller';
import { FinanceStudentFinanceController } from './finance-student-finance.controller';
import { FinanceStudentUnpaidInvoicesController } from './finance-student-unpaid-invoices.controller';
import { FinancePaymentHistoryController } from './finance-payment-history.controller';
import { FinancePayerPaymentsController } from './finance-payer-payments.controller';
import { FinancePayerPaymentsService } from './finance-payer-payments.service';
import { FinanceParentReceiptsController } from './finance-parent-receipts.controller';
import { FinanceStudentsController } from './finance-students.controller';
import { FinancePaymentsExtraController } from './finance-payments-extra.controller';
import { FinanceReconciliationCandidatesController } from './finance-reconciliation-candidates.controller';
import { FinancePaymentsExtraService } from './finance-payments-extra.service';
import { LegacyPaymentEditDisposition } from './payment-edit-disposition.helper';
import { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import { FinanceSettlementsService } from '../finance-adjustments/finance-settlements.service';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import { FinanceAnalyticsController } from './finance-analytics.controller';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { FinanceHouseholdsController } from './finance-households.controller';
import { FinanceHouseholdsService } from './finance-households.service';
import { FinanceBankAccountsController } from './finance-bank-accounts.controller';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { FinanceMessageTemplatesController } from './finance-message-templates.controller';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import { FinanceFeeRemindersController } from './finance-fee-reminders.controller';
import { FinanceFeeRemindersService } from './finance-fee-reminders.service';
import { FinanceSubscriptionsController } from './finance-subscriptions.controller';
import { FinanceSubscriptionReadsController } from './finance-subscription-reads.controller';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { FinancePlatformInvoicesController } from './finance-platform-invoices.controller';
import { FinancePlatformInvoicesService } from './finance-platform-invoices.service';
import { FinancePlatformInvoiceActionsService } from './finance-platform-invoice-actions.service';
import { FinanceSubscriptionCatalogService } from './finance-subscription-catalog.service';
import { FinancePlatformCatalogController } from './finance-platform-catalog.controller';
import { FinanceDashboardController } from './finance-dashboard.controller';
import { FinanceStudentFeesController } from './finance-student-fees.controller';
import { FinanceDashboardService } from './finance-dashboard.service';
import { FinanceInvoiceOpsController } from './finance-invoice-ops.controller';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { FinancePlatformWritesController } from './finance-platform-writes.controller';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import { FinancePaymentReversalsController } from './finance-payment-reversals.controller';
import { PaymentReversalService } from './payment-reversal.service';
import { FinanceReportsController } from './finance-reports.controller';
import { FinanceReconciliationController } from './finance-reconciliation.controller';

import { ReconciliationService } from './reconciliation.service';
import { ReconciliationEngineService } from './reconciliation-engine.service';
import { ReconciliationMatchingService } from './reconciliation-matching.service';
import { ReconciliationCreditService } from './reconciliation-credit.service';
import { RefundsService } from './refunds.service';
import { RefundsQueryService } from './refunds-query.service';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { PaymentCleanupService } from './payment-cleanup.service';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PaymentCleanupCronController } from './payment-cleanup-cron.controller';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { FinanceGatewaySettingsController } from './finance-gateway-settings.controller';
import { FinanceGatewayConfigController } from './finance-gateway-config.controller';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceGatewaysService } from './finance-gateways.service';
import { FinanceGatewayPaymentsController } from './finance-gateway-payments.controller';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceMomoService } from './finance-momo.service';
import { BankTransferService } from './bank-transfer.service';
import { PaymentsGatewayController } from './payments-gateway.controller';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import { FinanceDocumentsController } from './finance-documents.controller';
import { FinancePdfService } from './finance-pdf.service';
import { FinanceEmailService } from './finance-email.service';
import { FinanceProcurementController } from './finance-procurement.controller';
import { FinanceProcurementService } from './finance-procurement.service';
import { FinanceGovernanceController } from './finance-governance.controller';
import { FinanceGovernanceService } from './finance-governance.service';
import { ProcurementGovernanceController } from './procurement-governance.controller';
import { ProcurementGovernanceService } from './procurement-governance.service';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PROCUREMENT_APPROVER_PORT } from './procurement-governance-contract.helper';
import { schoolNamedProcurementApprovers } from './procurement-approvers.helper';
import { FinanceOrgMgmtController } from './finance-org-mgmt.controller';
import { FinanceOrgMgmtService } from './finance-org-mgmt.service';
import { FinanceInvoiceActionsController } from './finance-invoice-actions.controller';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { FinanceIdempotencyController } from './finance-idempotency.controller';
import { FinanceIdempotencyService } from './finance-idempotency.service';
import { FinancePaymentGatewaysController } from './finance-payment-gateways.controller';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { FinanceFeeReminderTriggerController } from './finance-fee-reminder-trigger.controller';
import { FinanceFeeReminderTriggerService } from './finance-fee-reminder-trigger.service';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { FinanceProviderGate } from './finance-provider-decision-gate.helper';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { MobileMoneySettlementController } from './mobile-money-settlement.controller';
import { MobileMoneySettlementService } from './mobile-money-settlement.service';
import { StripeSettlementController } from './stripe-settlement.controller';
import { StripeSettlementService } from './stripe-settlement.service';
import { ServiceRoleBearerGuard } from '../common/guards/service-role-bearer.guard';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { FinanceStudentRecordGuard } from './finance-student-record.guard';
import { FinanceQuarantineService } from './finance-quarantine.service';
import { SubscriptionPaymentInitiationController } from './subscription-payment-initiation.controller';
import { SubscriptionStripePaymentService } from './subscription-stripe-payment.service';
import { SubscriptionMpesaPaymentService } from './subscription-mpesa-payment.service';
import { FinanceCollectionModule } from '../finance-collection/finance-collection.module';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import {
  LEGACY_REFUND_CAPABILITY,
  LegacyRefundDelegationService,
} from './legacy-refund-delegation.service';

import { RestrictedFundAllocationsController } from './restricted-fund-allocations.controller';
import { ALUMNI_OEC_PROVIDERS } from '../alumni/alumni-oec.providers';

@Module({
  // Feature 73 FR-016/FR-018: provider decisions gate new payment effects.
  imports: [
    PrismaModule,
    CommonModule,
    EntitlementsModule,
    FinanceCollectionModule,
    ApiReplayModule,
    IntegrationsModule,
    ApproverGrantsModule,
  ],
  controllers: [
    // MUST precede FinanceInvoices/FinancePayments controllers so its static
    // routes (payments/unreconciled, invoices/unreconciled, …) register ahead
    // of the :id param routes.
    FinancePaymentsExtraController,
    // Feature 48: static 'finance/fund-allocations' prefix, no param clash.
    RestrictedFundAllocationsController,
    FinanceReconciliationCandidatesController,
    FinanceInvoiceOpsController,
    // Static sub-routes (invoices/:id/cancel|void|send-reminder, receipts/:id/
    // verify) — registered ahead of FinanceInvoicesController's invoices/:id.
    FinanceInvoiceActionsController,
    FinanceIdempotencyController,
    FinanceController,
    BillingController,
    BillingRateLimitController,
    FinanceFeeStructuresController,
    FinanceFeePolicyController,
    FinanceInvoicesController,
    FinancePaymentsController,
    FinanceStudentFinanceController,
    FinanceStudentUnpaidInvoicesController,
    FinancePaymentHistoryController,
    FinancePayerPaymentsController,
    FinanceParentReceiptsController,
    FinanceStudentsController,
    FinanceAnalyticsController,
    FinanceHouseholdsController,
    FinanceBankAccountsController,
    FinanceMessageTemplatesController,
    FinanceFeeReminderTriggerController,
    FinanceFeeRemindersController,
    FinanceSubscriptionReadsController,
    FinanceSubscriptionsController,
    FinancePlatformInvoicesController,
    FinancePlatformCatalogController,
    FinanceDashboardController,
    FinanceStudentFeesController,
    FinancePlatformWritesController,
    FinancePaymentGatewaysController,
    FinanceGatewaySettingsController,
    FinanceGatewayConfigController,
    FinanceGatewayPaymentsController,
    PaymentsGatewayController,
    FinanceDocumentsController,
    FinanceProcurementController,
    // Feature 19 FR-031/FR-032/FR-035: catalogued DISABLED.
    FinanceGovernanceController,
    ProcurementGovernanceController,
    FinanceOrgMgmtController,
    FinanceRefundsController,
    FinanceRefundsWorkflowController,
    FinancePaymentReversalsController,
    FinanceReportsController,
    FinanceReconciliationController,
    PaymentCleanupCronController,
    MobileMoneySettlementController,
    StripeSettlementController,
    SubscriptionPaymentInitiationController,
  ],
  providers: [
    ...ALUMNI_OEC_PROVIDERS,
    FeeStructuresService,
    FeePolicyService,
    FeePolicyPublishService,
    InvoicesService,
    InvoicesQueryService,
    InvoicesAnalyticsService,
    PaymentsService,
    PaymentsQueryService,
    PaymentsPlansService,
    PaymentInstallmentsService,
    PaymentsWriteService,
    PaymentsExportQueryService,
    FinanceStudentsService,
    FinancePaymentsExtraService,
    FinanceAnalyticsService,
    FinanceHouseholdsService,
    FinanceBankAccountsService,
    FinanceMessageTemplatesService,
    FinanceFeeRemindersService,
    FinanceFeeReminderTriggerService,
    FinancePaymentGatewaysService,
    FinanceSubscriptionsService,
    FinancePlatformInvoicesService,
    FinancePlatformInvoiceActionsService,
    FinanceSubscriptionCatalogService,
    FinanceDashboardService,
    FinanceInvoiceOpsService,
    FinancePlatformWritesService,
    FinanceGatewaySettingsService,
    FinanceGatewaysService,
    FinanceGatewayPaymentsService,
    FinanceGatewayStripeService,
    FinanceMomoService,
    FinanceProviderGate,
    BankTransferService,
    PaymentsGatewayService,
    FinanceBankService,
    FinancePdfService,
    FinancePayerPaymentsService,
    FinanceEmailService,
    FinanceProcurementService,
    FinanceGovernanceService,
    ProcurementGovernanceService,
    // FR-031-AC-5: a published draft needs a person the school named.
    {
      provide: PROCUREMENT_APPROVER_PORT,
      useFactory: schoolNamedProcurementApprovers,
      inject: [NamedApproverService],
    },
    FinanceOrgMgmtService,
    FinanceInvoiceActionsService,
    FinanceIdempotencyService,
    ReconciliationService,
    ReconciliationEngineService,
    ReconciliationMatchingService,
    ReconciliationCreditService,
    RefundsService,
    RefundsQueryService,
    RefundsWorkflowService,
    PaymentReversalService,
    PaymentCleanupService,
    PaymentCleanupCoreService,
    PaymentCleanupResolverService,
    PaymentProviderQueryService,
    BillingRateLimitService,
    CronSecretGuard,
    MobileMoneyEntitlementGuard,
    MobileMoneySettlementService,
    StripeSettlementService,
    ServiceRoleBearerGuard,
    SubscriptionCacheService,
    FinanceStudentRecordGuard,
    FinanceQuarantineService,
    SubscriptionStripePaymentService,
    SubscriptionMpesaPaymentService,
    // FR-028 R2: the legacy PATCH /finance/payments/:id handler records a
    // status correction through the feature-18 corrections service in-process
    // (its own HTTP routes stay dark behind FinanceAdjustmentsAdmissionGuard),
    // so the service is provided here as well as in FinanceAdjustmentsModule.
    FinanceCorrectionsService,
    LegacyPaymentEditDisposition,
    // FR-028 R1: POST /finance/payments delegates to the feature-18 manual
    // settlement through the ledger service, in-process for the same reason.
    FinanceSettlementsService,
    LegacySettlementDelegationService,
    // FR-029 part B: the five delegated legacy refund routes reach the ledger
    // refund operation in-process (no circular module import).
    FinanceRefundsLedgerService,
    LegacyRefundDelegationService,
    {
      provide: LEGACY_REFUND_CAPABILITY,
      useExisting: FinanceCollectionCapabilityService,
    },
  ],
  exports: [
    FeeStructuresService,
    InvoicesService,
    PaymentsService,
    FinanceGatewaySettingsService,
    ReconciliationService,
    RefundsService,
    // Consumed by FinancialModule for POST /financial/payments (FR-028 R1).
    LegacySettlementDelegationService,
  ],
})
export class FinanceModule {}
