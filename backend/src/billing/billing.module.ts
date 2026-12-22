import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';

import { BillingCatalogController } from './billing-catalog.controller';
import { BillingCatalogService } from './billing-catalog.service';
import { BillingUpgradeRequestsController } from './billing-upgrade-requests.controller';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { BillingOwnerController } from './billing-owner.controller';
import { BillingUsageHistoryService } from './billing-usage-history.service';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { BillingPaymentMethodsController } from './billing-payment-methods.controller';
import { BillingPaymentMethodsService } from './billing-payment-methods.service';
import { BillingBankTransfersController } from './billing-bank-transfers.controller';
import { BillingBankTransfersService } from './billing-bank-transfers.service';
import { BillingCurrencyRatesController } from './billing-currency-rates.controller';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { BillingSubjectEnrollmentController } from './billing-subject-enrollment.controller';
import { BillingSubjectEnrollmentService } from './billing-subject-enrollment.service';
import { SubjectCatalogueController } from './subject-catalogue.controller';
import {
  NoSubjectCatalogueApprovers,
  SUBJECT_CATALOGUE_APPROVERS,
} from './subject-catalogue.ports';
import { SubjectCatalogueService } from './subject-catalogue.service';

/**
 * Billing subsystem: plan-builder catalogs, plan-upgrade requests, usage
 * history, customer organizations, payment methods, bank-transfer review +
 * payment-event audit, currency reference rates and core-subject auto-enrol.
 * Every write derives tenant_id from the caller JWT.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    BillingCatalogController,
    BillingUpgradeRequestsController,
    BillingOwnerController,
    BillingPaymentMethodsController,
    BillingBankTransfersController,
    BillingCurrencyRatesController,
    BillingSubjectEnrollmentController,
    SubjectCatalogueController,
  ],
  providers: [
    BillingCatalogService,
    BillingUpgradeRequestsService,
    BillingUsageHistoryService,
    BillingCustomerOrgsService,
    BillingPaymentMethodsService,
    BillingBankTransfersService,
    BillingCurrencyRatesService,
    BillingSubjectEnrollmentService,
    SubjectCatalogueService,
    // STRUCT-SUBJ-002: `subject_catalogue` is not a school-named approver
    // family yet, so nobody can publish until the grant owner adds it.
    {
      provide: SUBJECT_CATALOGUE_APPROVERS,
      useClass: NoSubjectCatalogueApprovers,
    },
  ],
})
export class BillingModule {}
