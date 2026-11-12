import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Patch,
  Delete,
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
import {
  ApiSyncOperationDisabled,
  assertSyncReplayAdmitted,
} from './sync-offline-admission.helper';

/**
 * Flutter native POST/PATCH/DELETE /sync/record/:table[/:id] endpoints. Shares
 * the sync prefix with the legacy PWA and offline-pack controllers.
 * Uses parameterized Prisma queries — no raw SQL to prevent injection.
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@ApiSyncReplayIdentity()
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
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
  @ApiSyncPushBody()
  async syncRecordCreate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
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
  @ApiSyncPushBody()
  async syncRecordUpdate(
    @Request() req: AuthenticatedRequest,
    @Param('table') table: string,
    @Param('id') id: string,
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
    @Param('table') table: string,
    @Param('id') id: string,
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
    // Errors propagate to the global filter so the client gets a real non-2xx
    // status and the queue can retry (no {success:false} swallow).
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
    // Persist the offline record. DomainException (409 conflict / 400 missing-FK
    // / validation) propagates to the global exception filter so the client
    // receives the correct status (the Flutter queue handles 409 specially) —
    // no more swallowing failures into a {success:false} envelope that the
    // client treated as success and so silently dropped the record.
    return this.upsertService.upsert(
      table as SyncableTable,
      definedSyncPushPayload(data),
      req.user.sub,
      tenantId,
      req.userRoles,
    );
  }
}
