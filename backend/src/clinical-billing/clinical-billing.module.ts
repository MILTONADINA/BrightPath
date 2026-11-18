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

@Module({
  imports: [PrismaModule],
  controllers: [ClinicalBillingController],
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
