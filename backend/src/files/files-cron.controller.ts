import { Controller, Get, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { STORAGE_BUCKET } from './files-storage.service';
import {
  purgeExpiredFileObjects,
  StorageRemoveClient,
} from './files-storage-gc.helper';

/**
 * Internal scheduled-task endpoint: destroy the storage objects of files that
 * were soft-deleted longer ago than the retention window.
 *
 * GET /api/v1/internal/cron/file-purge — invoked by Vercel Cron
 * (CronSecretGuard / CRON_SECRET bearer), mirroring
 * subscription-cron.controller: an in-process @Cron does not fire on
 * request-scoped serverless functions.
 *
 * This is the job the delete path's comment used to promise and never had —
 * without it, deleted PII bytes stay retrievable from the bucket forever.
 * Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class FilesCronController {
  private readonly logger = new Logger(FilesCronController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  @Get('file-purge')
  async run(): Promise<{
    ok: true;
    scanned: number;
    purged: number;
    failed: number;
  }> {
    const result = await purgeExpiredFileObjects({
      prisma: this.prisma,
      client: this.supabase.getClient() as unknown as StorageRemoveClient,
      logger: this.logger,
      bucket: STORAGE_BUCKET,
    });
    return { ok: true, ...result };
  }
}
