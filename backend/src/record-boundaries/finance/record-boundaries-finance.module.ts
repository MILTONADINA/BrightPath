import { Module } from '@nestjs/common';
import { RecordBoundaryWriteoffController } from './finance-writeoff.controller';
import { RecordBoundaryWriteoffService } from './finance-writeoff.service';
import { RecordBoundaryStatementCohortController } from './statement-cohort.controller';
import { RecordBoundaryStatementCohortService } from './statement-cohort.service';
import { RecordBoundaryStatementReceiptController } from './statement-receipt.controller';
import { RecordBoundaryStatementReceiptService } from './statement-receipt.service';

/**
 * Feature 31 finance record boundaries (US-31.8): debt write-offs, the as-of
 * statement cohort view/export and statement receipts. Registered once in
 * AppModule by the integrator (see .git/p5-stage/finance-writeoff-statements/wiring.md).
 */
@Module({
  controllers: [
    RecordBoundaryWriteoffController,
    RecordBoundaryStatementCohortController,
    RecordBoundaryStatementReceiptController,
  ],
  providers: [
    RecordBoundaryWriteoffService,
    RecordBoundaryStatementCohortService,
    RecordBoundaryStatementReceiptService,
  ],
})
export class RecordBoundariesFinanceModule {}
