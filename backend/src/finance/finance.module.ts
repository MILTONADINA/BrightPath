import { Module } from '@nestjs/common';
import { FeeStructuresService } from './fee-structures.service';
import { InvoicesService } from './invoices.service';
import { PaymentsService } from './payments.service';
import { FinanceController } from '../finance.controller';

@Module({
  controllers: [FinanceController],
  providers: [FeeStructuresService, InvoicesService, PaymentsService],
  exports: [FeeStructuresService, InvoicesService, PaymentsService],
})
export class FinanceModule {}
