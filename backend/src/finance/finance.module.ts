import { Module } from '@nestjs/common';
import { FeeStructuresService } from './fee-structures.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { FinanceController } from '../finance.controller';
import { BillingController } from './billing.controller';

import { ReconciliationService } from './reconciliation.service';
import { RefundsService } from './refunds.service';
import { PaymentCleanupService } from './payment-cleanup.service';

@Module({
  controllers: [FinanceController, BillingController],
  providers: [
    FeeStructuresService,
    InvoicesService,
    PaymentsService,
    ReconciliationService,
    RefundsService,
    PaymentCleanupService,
  ],
  exports: [
    FeeStructuresService,
    InvoicesService,
    PaymentsService,
    ReconciliationService,
    RefundsService,
  ],
})
export class FinanceModule {}
