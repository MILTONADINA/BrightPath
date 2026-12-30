import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Patch,
  Delete,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ApiSyncReplayIdentity } from '../auth/sync-replay.decorator';
import { SyncHelperService, SyncableTable } from './sync-helper.service';
import { requireSyncRecordTenant } from './sync-record-scope.helper';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import {
  definedSyncPushPayload,
  SyncPushRecordDto,
} from './dto/sync-push-record.dto';
import { ApiSyncPushBody } from './sync-push-body.decorator';
import { SyncRowParamsDto, SyncTableParamsDto } from './dto/sync-params.dto';
import {
  ApiSyncOperationDisabled,
  assertSyncReplayAdmitted,
} from './sync-offline-admission.helper';
import { SyncConflictContentInterceptor } from './sync-conflict-content.interceptor';

/**
 * Legacy Flutter /sync/record writes. Profile-denied (features 28 and 27)
 * until Flutter uses intents; clinic_visits is never admitted (feature 07).
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@ApiSyncReplayIdentity()
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@UseInterceptors(SyncConflictContentInterceptor)
// Offline writes are staff-only (was @SkipRoles(): students/parents could forge).
@Roles(...SYNC_WRITE_ROLES)
export class SyncRecordController {
  constructor(
    private readonly helper: SyncHelperService,
    private readonly upsertService: SyncUpsertService,
    private readonly deleteAuthz: SyncDeleteAuthzService,
  ) {}

  // Flutter sync: POST /sync/record/:table (create)
  @Post('record/:table')
  @OfflineRecoveryOperationGate('sync.replay')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync record (Flutter create)' })
  @ApiResponse({ status: 201, description: 'Sync record pushed' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSyncOperationDisabled('push')
  @ApiSyncPushBody({ legacyRecord: true })
  async syncRecordCreate(
    @Request() req: AuthenticatedRequest,
    @Param() { table }: SyncTableParamsDto,
    // Aggregate DTO whitelist; the upsert applies the table's stricter DTO.
    @Body() data: SyncPushRecordDto,
  ) {
    return this.handleSyncPush(req, table, data);
  }

  // Flutter sync: PATCH /sync/record/:table/:id (update)
  @Patch('record/:table/:id')
  @OfflineRecoveryOperationGate('sync.replay')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync update (Flutter update)' })
  @ApiResponse({ status: 200, description: 'Sync record updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSyncOperationDisabled('push')
  @ApiSyncPushBody({ legacyRecord: true })
  async syncRecordUpdate(
    @Request() req: AuthenticatedRequest,
    @Param() { table, id }: SyncRowParamsDto,
    @Body() data: SyncPushRecordDto,
  ) {
    return this.handleSyncPush(req, table, { ...data, id });
  }

  // Flutter sync: DELETE /sync/record/:table/:id (delete)
  @Delete('record/:table/:id')
  @OfflineRecoveryOperationGate('sync.replay')
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Push offline sync delete (Flutter delete)' })
  @ApiResponse({ status: 200, description: 'Sync record deleted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSyncOperationDisabled()
  async syncRecordDelete(
    @Request() req: AuthenticatedRequest,
    @Param() { table, id }: SyncRowParamsDto,
  ) {
    assertSyncReplayAdmitted(table); // feature 27: admission before any read
    const tenantId = requireSyncRecordTenant(req, table);
    // The coarse @Roles(...SYNC_WRITE_ROLES) allowlist is NOT authorization for
    // THIS row: mirror the online REST DELETE per-table role gate + per-record
    // ownership (and tenant scope) before deleting (foreign-tenant id → 404).
    await this.deleteAuthz.assertCanDelete(
      table as SyncableTable,
      id,
      tenantId,
      req.user.sub,
      req.userRoles,
    );
    // Errors propagate to the global filter (real non-2xx; no swallow).
    await this.helper.softDeleteSafe(
      table as SyncableTable,
      id,
      tenantId,
      req.user.sub,
    );
    return { success: true };
  }

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: SyncPushRecordDto,
  ): Promise<SyncUpsertResult> {
    assertSyncReplayAdmitted(table); // feature 27: admission before any read
    const tenantId = requireSyncRecordTenant(req, table);
    // DomainException (409 / 400 missing-FK / validation) propagates to the
    // global filter, so the client gets the real status (never swallowed).
    return this.upsertService.upsert(
      table as SyncableTable,
      definedSyncPushPayload(data),
      req.user.sub,
      tenantId,
      req.userRoles,
    );
  }
}
