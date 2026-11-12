import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from '../offline/offline-recovery.helper';
import { OfflineRecoveryExportThrottle } from '../offline/offline-recovery-throttle.helper';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { type AppRole } from '../auth/app-roles';
import { SyncHelperService } from './sync-helper.service';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import { canReadOfflineTable } from './sync-offline-authz';
import {
  ApiSyncOperationDisabled,
  assertSyncOfflinePackAdmitted,
} from './sync-offline-admission.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
  userRoles?: AppRole[];
}

const ALLOWED_READ_TABLES = ['students', 'classes', 'subjects', 'staff'] as const;
type AllowedReadTable = (typeof ALLOWED_READ_TABLES)[number];

/**
 * Sync Offline Pack Controller
 * Handles the offline data pack endpoint for PWA and Flutter.
 *
 * IMPORTANT: offline-pack MUST be registered BEFORE :table to avoid route shadowing.
 * Both SyncController and SyncOfflineController use @Controller('sync') — NestJS
 * merges routes. Because SyncOfflineController is listed first in the module,
 * POST /sync/offline-pack is registered before POST /sync/:table.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
export class SyncOfflineController {
  constructor(private readonly helper: SyncHelperService) {}

  @Post('offline-pack')
  @OfflineRecoveryOperationGate('sync.offline_pack')
  @OfflineRecoveryExportThrottle()
  // SECURITY: explicit @Roles() union of every role that may pull at least one
  // allowed table, so RolesGuard runs (tenant + req.userRoles). STUDENT/PARENT
  // pull classes/subjects; the per-table gate strips the students/staff roster.
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.FINANCE,
    UserRole.NURSE,
    UserRole.COUNSELOR,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  @ApiOperation({ summary: 'Get offline data pack for PWA/Flutter' })
  @ApiResponse({ status: 200, description: 'Offline data returned' })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or missing tenant',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSyncOperationDisabled()
  async getOfflinePack(
    @Request() req: AuthenticatedRequest,
    @Body() data: OfflinePackRequestDto,
  ) {
    assertSyncOfflinePackAdmitted(); // feature 27 FR-010: admission before any read
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');

    const result: Record<string, unknown[]> = {};
    const deletes: Record<string, string[]> = {};
    const failedTables: string[] = [];
    const since = data.since ? new Date(data.since) : null;
    const userRoles = req.userRoles ?? [];
    // Capture the next sync cursor BEFORE the reads, rewound by an overlap
    // margin. updated_at is stamped at statement time but a row becomes visible
    // only at COMMIT, so a write that started before this pull but commits during
    // the read assembly is not returned yet has updated_at < now — a strict
    // `updated_at > lastSync=now` (captured after the reads) would skip it
    // forever. Rewinding the cursor re-delivers recently-changed rows on the next
    // pull (idempotent upsert on the device), guaranteeing eventual delivery.
    const SYNC_OVERLAP_MS = 60_000;
    const nextCursor = new Date(Date.now() - SYNC_OVERLAP_MS).toISOString();

    for (const table of data.tables) {
      if (!ALLOWED_READ_TABLES.includes(table as AllowedReadTable)) {
        continue;
      }
      // SECURITY (sync-push-authz): gate roster tables (students/staff) to the
      // same roles the online list endpoints allow. A caller without the role
      // gets the table omitted (no roster, no directory) rather than a dump.
      if (!canReadOfflineTable(table, userRoles)) {
        continue;
      }
      try {
        result[table] = await this.helper.queryTableSafe(
          table,
          tenantId,
          since,
        );
        // Incremental pulls also need soft-deletions (tombstones): a row deleted
        // after the device's lastSync is excluded by the live-only predicate, so
        // without this the device keeps withdrawn students / deactivated classes
        // forever. Full pulls (since=null) rebuild fresh, so no tombstones needed.
        if (since) {
          const gone = await this.helper.queryTombstonesSafe(
            table,
            tenantId,
            since,
          );
          if (gone.length) deletes[table] = gone;
        }
      } catch {
        // R6-23: a transient DB error while assembling the pack must NOT be
        // masked as an empty table. Returning [] would be indistinguishable
        // from "tenant genuinely has no rows" and would let the client
        // overwrite its cache with nothing. Leave the failed table absent from
        // `data` and record it so the client can retry just that table.
        failedTables.push(table);
      }
    }

    // R6-23: only advance the sync cursor (`lastSync`) when EVERY requested
    // table succeeded. On a partial failure we surface `partial`/`failedTables`
    // and withhold `lastSync` so the client does not mark the pack as current
    // and silently lose the data it failed to fetch.
    if (failedTables.length > 0) {
      return { data: result, partial: true, failedTables };
    }

    return { data: result, deletes, lastSync: nextCursor };
  }
}
