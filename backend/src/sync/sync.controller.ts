import {
  Controller,
  Post,
  Body,
  Param,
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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { ALLOWED_SYNC_TABLES, SyncableTable } from './sync-helper.service';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { definedSyncPushPayload } from './dto/sync-push-record.dto';
import { ApiReplaySyncPushRecordDto } from './dto/api-replay-sync-intent.dto';
import { ApiSyncPushBody } from './sync-push-body.decorator';
import {
  ApiSyncOperationDisabled,
  assertSyncReplayAdmitted,
} from './sync-offline-admission.helper';
import {
  ApiSyncPushReplay,
  syncReplayEffectClient,
} from './sync-push-replay-policy.helper';
import type { ApiReplayTx } from '../common/api-replay/api-replay-intent-transaction.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
  // Normalized roles attached by RolesGuard — threaded into the grade upsert so
  // the offline-sync grade write mirrors the online POST /grades object-level
  // authorization (a plain teacher may only grade classes they are assigned to).
  userRoles?: string[];
  // BPB-API-REPLAY: the intent transaction set by ApiReplayDispatchInterceptor.
  apiReplayTx?: ApiReplayTx;
}

/**
 * Sync Controller
 * Handles the legacy PWA offline sync route (POST /sync/:table) — the path the
 * portal's offline queue uses for ALL operations (sync-service.ts executeAction
 * `case 'create'`). It persists the offline-created/updated record through the
 * same tenant-scoped, FK-validated, idempotent, last-write-wins upsert the
 * Flutter record path uses, so a PWA offline create is actually written instead
 * of silently dropped (R7-10).
 *
 * Flutter record endpoints (POST/PATCH/DELETE /sync/record/:table[/:id])
 * live in SyncRecordController, sharing the @Controller('sync') prefix.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
// Legacy PWA offline write path — staff-only (was @SkipRoles()).
@Roles(...SYNC_WRITE_ROLES)
export class SyncController {
  constructor(private readonly upsertService: SyncUpsertService) {}

  /**
   * PWA sync: POST /sync/:table (legacy)
   */
  @Post(':table')
  @OfflineRecoveryOperationGate('sync.replay')
  @ApiOperation({ summary: 'Push offline sync data for a table (PWA)' })
  // Above ApiSyncPushBody so the combined 404 description is the one kept.
  @ApiSyncOperationDisabled('push')
  // BPB-API-REPLAY: per-table catalogue operation, semantic and client policy.
  @ApiSyncPushReplay()
  @ApiSyncPushBody({ replayEnvelope: true })
  @ApiResponse({ status: 201, description: 'Sync data pushed' })
  @ApiResponse({
    status: 400,
    description: 'Validation failed, or no admitted replay contract',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 409,
    description:
      'Sync conflict (server is newer), or an intent conflict, in-progress, ' +
      'stale or indeterminate outcome (reconcile before retrying)',
  })
  async syncTable(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    // The aggregate DTO powers the global whitelist; SyncUpsertService then
    // applies the selected table's stricter required-field DTO.
    @Body() data: ApiReplaySyncPushRecordDto,
  ): Promise<SyncUpsertResult> {
    // Feature 27 FR-003/FR-005: release admission before any tenant check or read.
    assertSyncReplayAdmitted(table);
    return this.handleSyncPush(req, table, data);
  }

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: ApiReplaySyncPushRecordDto,
  ): Promise<SyncUpsertResult> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    if (!ALLOWED_SYNC_TABLES.includes(table as SyncableTable)) {
      throw new BadRequestException(`Table '${table}' not allowed for sync`);
    }
    // R7-10: actually persist the offline record. Previously this only ran an
    // UPDATE …SET updated_at when data.id was present (and nothing otherwise),
    // so an offline-created attendance/grade was reported success:true but
    // never written — silent data loss. SyncUpsertService.upsert insert-or-
    // updates by the client UUID (tenant-scoped, FK-validated, idempotent, LWW)
    // and throws on read-only tables (students/classes ⇒ 400) and stale writes
    // (⇒ 409) so the portal queue branches on the real HTTP status (it treats a
    // non-2xx as a retryable failure, never silently dropping the write).
    // The effect commits inside the intent transaction (FR-004); refused when
    // the request did not come through the replay dispatch.
    const client = syncReplayEffectClient(req);
    return this.upsertService.upsert(
      table as SyncableTable,
      definedSyncPushPayload(data),
      req.user.sub,
      tenantId,
      req.userRoles,
      client,
    );
  }
}
