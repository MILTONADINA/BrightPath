import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ImportIdempotencyController } from './import-idempotency.controller';
import { ImportIdempotencyService } from './import-idempotency.service';
import { ImportDedupController } from './import-dedup.controller';
import { ImportDedupService } from './import-dedup.service';
import { ImportRateLimitController } from './import-rate-limit.controller';
import { ImportRateLimitService } from './import-rate-limit.service';
import { StudentsModule } from '../students/students.module';
import { StaffModule } from '../staff/staff.module';
import { BulkImportController } from './bulk-import.controller';
import { BulkImportJobService } from './bulk-import-job.service';
import { BulkImportJobStore } from './bulk-import-job.store';
import { BulkImportProcessorService } from './bulk-import-processor.service';
import { BulkImportRowExecutor } from './bulk-import-row.executor';

/**
 * Bulk-import support endpoints (base path `import`): natural-key existence
 * checks (idempotency), deterministic deduplication, and plan-based invite
 * rate limiting. Consumed by the portal's import wizard.
 */
@Module({
  imports: [PrismaModule, StudentsModule, StaffModule],
  controllers: [
    ImportIdempotencyController,
    ImportDedupController,
    ImportRateLimitController,
    BulkImportController,
  ],
  providers: [
    ImportIdempotencyService,
    ImportDedupService,
    ImportRateLimitService,
    BulkImportJobService,
    BulkImportJobStore,
    BulkImportProcessorService,
    BulkImportRowExecutor,
  ],
  exports: [BulkImportProcessorService],
})
export class ImportModule {}
