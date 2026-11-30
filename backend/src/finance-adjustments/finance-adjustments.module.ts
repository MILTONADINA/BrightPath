import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ReleaseAdmissionSetModule } from '../release-authority/release-admission-set.provider';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import { FinanceSettlementsController } from './finance-settlements.controller';
import { FinanceCorrectionsController } from './finance-corrections.controller';
import { FinanceLedgerReportsController } from './finance-ledger-reports.controller';
import { FinancePoliciesController } from './finance-policies.controller';
import { FinancePlanReferralsController } from './finance-plan-referrals.controller';
import { AidController } from './aid.controller';
import { AidSponsorCreditsController } from './aid-sponsor-credits.controller';
import { AidAwardSponsorshipsController } from './aid-award-sponsorships.controller';
import { FinanceSettlementsService } from './finance-settlements.service';
import { FinanceCorrectionsService } from './finance-corrections.service';
import { FinanceCorrectionsReadService } from './finance-corrections-read.service';
import { FinanceReportsService } from './finance-reports.service';
import { FinanceExportsService } from './finance-exports.service';
import { FinancePoliciesService } from './finance-policies.service';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';
import { FinancePlanReferralsService } from './finance-plan-referrals.service';
import { AidSponsorCreditsService } from './aid-sponsor-credits.service';
import { AidAwardSponsorshipsService } from './aid-award-sponsorships.service';
import { AidIntakeService } from './aid-intake.service';
import { AidAwardsService } from './aid-awards.service';
import { AidAppealsService } from './aid-appeals.service';
import { FinanceRefundsLedgerService } from './finance-refunds-ledger.service';

/**
 * Feature 18 finance adjustments. Every route is dark: the admission guard
 * answers 404 RELEASE.OPERATION.DISABLED until the signed staging profile
 * admits the operation's row and its cells clear (FR-005, INV-AUTHZ-045). The
 * admission set is resolved once at startup by ReleaseAdmissionSetModule.
 */
@Module({
  imports: [PrismaModule, ReleaseAdmissionSetModule],
  controllers: [
    FinanceSettlementsController,
    FinanceCorrectionsController,
    FinanceLedgerReportsController,
    FinancePoliciesController,
    FinancePlanReferralsController,
    AidController,
    AidSponsorCreditsController,
    AidAwardSponsorshipsController,
  ],
  providers: [
    FinanceAdjustmentsAdmissionGuard,
    FinanceSettlementsService,
    FinanceCorrectionsService,
    FinanceCorrectionsReadService,
    FinanceReportsService,
    FinanceExportsService,
    FinancePoliciesService,
    FinancePlanAgreementsService,
    FinancePlanReferralsService,
    AidSponsorCreditsService,
    AidAwardSponsorshipsService,
    AidIntakeService,
    AidAwardsService,
    AidAppealsService,
    FinanceRefundsLedgerService,
  ],
})
export class FinanceAdjustmentsModule {}
