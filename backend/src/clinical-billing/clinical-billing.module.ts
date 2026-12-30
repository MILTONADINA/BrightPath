import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ClinicalBillingController } from './clinical-billing.controller';
import { ClinicalBillingService } from './clinical-billing.service';
import {
  CLINICAL_BILLING_CATALOG_PORT,
  CLINICAL_BILLING_DISPATCH_PORT,
  CLINICAL_BILLING_PAYER_PORT,
  UnconfiguredBillingCatalog,
  UnconfiguredBillingDispatch,
  UnconfiguredBillingPayers,
} from './clinical-billing.ports';
import { familyControllersInBuild } from '../common/department-family-release.helper';

/**
 * Feature 13 FR-003 (LB-06-F15): the health family (BP-DEPT-HEALTH-001) is
 * absent from FIRST_SCHOOL_PORTAL_V1, so a release-restricted runtime
 * registers none of these controllers (router 404, no OpenAPI path).
 */
export const CLINICAL_BILLING_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-HEALTH-001',
  [ClinicalBillingController],
);

@Module({
  imports: [PrismaModule],
  controllers: [...CLINICAL_BILLING_CONTROLLERS],
  providers: [
    ClinicalBillingService,
    {
      provide: CLINICAL_BILLING_CATALOG_PORT,
      useClass: UnconfiguredBillingCatalog,
    },
    {
      provide: CLINICAL_BILLING_PAYER_PORT,
      useClass: UnconfiguredBillingPayers,
    },
    {
      provide: CLINICAL_BILLING_DISPATCH_PORT,
      useClass: UnconfiguredBillingDispatch,
    },
  ],
  exports: [ClinicalBillingService],
})
export class ClinicalBillingModule {}
