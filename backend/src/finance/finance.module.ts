import { Module } from '@nestjs/common';
import { FeeStructuresService } from './fee-structures.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { FinanceController } from '../finance.controller';

import { ReconciliationService } from './reconciliation.service';

@Module({
  controllers: [FinanceController],
  providers: [
    FeeStructuresService,
    InvoicesService,
    PaymentsService,
    ReconciliationService,
  ],
  exports: [
    FeeStructuresService,
    InvoicesService,
    PaymentsService,
    ReconciliationService,
  ],
})
export class FinanceModule {}
