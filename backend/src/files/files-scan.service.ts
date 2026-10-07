import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  FILE_SCAN_MAX_ATTEMPTS,
  FILE_SCAN_STALE_MS,
  FILE_SCAN_SWEEP_BATCH,
  FileIngestState,
} from './file-ingest-state';
import { runFileScan, ScanDeps, ScanFetch } from './file-scan.helper';
import { withAppliedFileSchema } from './file-schema-gate.helper';

/** Injection token for the byte reader; defaults to the platform fetch. */
export const FILE_SCAN_FETCH = 'FILE_SCAN_FETCH';

const STORAGE_BUCKET = 'uploads';

const SCAN_SELECT = {
  id: true,
  tenant_id: true,
  path: true,
  mime_type: true,
  size_bytes: true,
  object_etag: true,
  ingest_state: true,
  scan_attempts: true,
  scan_started_at: true,
} as const;

/**
 * FilesScanService — the separately executed inspection operation of
 * INV-STORAGE-004. It is the only writer of USABLE. It runs (a) as a bounded
 * cron sweep and (b) as a bounded reconcile when an authorized read finds a
 * row still awaiting a conclusive outcome. Neither path is confirmation and
 * neither attaches the object.
 */
@Injectable()
export class FilesScanService {
  private readonly logger = new Logger(FilesScanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
    @Optional() @Inject(FILE_SCAN_FETCH) private readonly fetchImpl?: ScanFetch,
  ) {}

  private deps(): ScanDeps {
    return {
      prisma: this.prisma,
      client: this.supabase.getClient(),
      bucket: STORAGE_BUCKET,
      logger: this.logger,
      fetchImpl: this.fetchImpl ?? ((url, init) => fetch(url, init)),
    };
  }

  /**
   * Run at most one inspection attempt for one row the caller already proved
   * a relationship to. Returns the row's state afterwards; an inconclusive
   * attempt leaves it QUARANTINED for the sweep.
   */
  async reconcileFile(
    fileId: string,
    tenantId: string,
  ): Promise<FileIngestState> {
    return withAppliedFileSchema('File inspection', async () => {
      const record = await this.prisma.file_records.findFirst({
        where: { id: fileId, tenant_id: tenantId, deleted_at: null },
        select: SCAN_SELECT,
      });
      if (!record) return FileIngestState.REJECTED;
      return runFileScan(this.deps(), record);
    });
  }

  /** Bounded sweep over rows awaiting inspection (cron entry point). */
  async sweep(batchSize = FILE_SCAN_SWEEP_BATCH): Promise<{
    scanned: number;
    usable: number;
    rejected: number;
    inconclusive: number;
  }> {
    return withAppliedFileSchema('File inspection sweep', async () => {
      const stale = new Date(Date.now() - FILE_SCAN_STALE_MS);
      const rows = await this.prisma.file_records.findMany({
        where: {
          deleted_at: null,
          scan_attempts: { lt: FILE_SCAN_MAX_ATTEMPTS },
          OR: [
            { ingest_state: FileIngestState.QUARANTINED },
            {
              ingest_state: FileIngestState.SCAN_PENDING,
              OR: [
                { scan_started_at: null },
                { scan_started_at: { lt: stale } },
              ],
            },
          ],
        },
        select: SCAN_SELECT,
        orderBy: { created_at: 'asc' },
        take: batchSize,
      });
      const totals = { scanned: 0, usable: 0, rejected: 0, inconclusive: 0 };
      for (const row of rows) {
        totals.scanned++;
        const state = await runFileScan(this.deps(), row);
        if (state === FileIngestState.USABLE) totals.usable++;
        else if (state === FileIngestState.REJECTED) totals.rejected++;
        else totals.inconclusive++;
      }
      if (totals.scanned > 0) {
        this.logger.log(
          `File scan sweep: scanned=${totals.scanned} usable=${totals.usable} rejected=${totals.rejected} inconclusive=${totals.inconclusive}`,
        );
      }
      return totals;
    });
  }
}
