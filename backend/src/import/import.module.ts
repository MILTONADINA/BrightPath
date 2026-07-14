import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ImportIdempotencyController } from './import-idempotency.controller';
import { ImportIdempotencyService } from './import-idempotency.service';
import { ImportDedupController } from './import-dedup.controller';
import { ImportDedupService } from './import-dedup.service';
import { ImportRateLimitController } from './import-rate-limit.controller';
import { ImportRateLimitService } from './import-rate-limit.service';

/**
 * Bulk-import support endpoints (base path `import`): natural-key existence
 * checks (idempotency), deterministic deduplication, and plan-based invite
 * rate limiting. Consumed by the portal's import wizard.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    ImportIdempotencyController,
    ImportDedupController,
    ImportRateLimitController,
  ],
  providers: [
    ImportIdempotencyService,
    ImportDedupService,
    ImportRateLimitService,
  ],
})
export class ImportModule {}
