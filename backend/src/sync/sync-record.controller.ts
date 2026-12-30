import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  Patch,
  Delete,
  Query,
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
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncPushRecordDto } from './dto/sync-push-record.dto';
import { ApiSyncPushBody } from './sync-push-body.decorator';
import {
  SyncRecordDeleteQueryDto,
  SyncRowParamsDto,
  SyncTableParamsDto,
} from './dto/sync-params.dto';
import { ApiSyncOperationDisabled } from './sync-offline-admission.helper';
import { pushSyncRecord, removeSyncRecord } from './sync-record-write.helper';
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
  @ApiResponse({
    status: 409,
    description:
      'SYNC.CONFLICT: _base_updated_at is missing or older than the record',
  })
  @ApiSyncOperationDisabled()
  async syncRecordDelete(
    @Request() req: AuthenticatedRequest,
    @Param() { table, id }: SyncRowParamsDto,
    @Query() query?: SyncRecordDeleteQueryDto,
  ) {
    return removeSyncRecord(
      this.helper,
      this.deleteAuthz,
      req,
      table,
      id,
      query?._base_updated_at,
    );
  }

  private async handleSyncPush(
    req: AuthenticatedRequest,
    table: string,
    data: SyncPushRecordDto,
  ): Promise<SyncUpsertResult> {
    return pushSyncRecord(this.helper, this.upsertService, req, table, data);
  }
}
