import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  UseGuards,
  Request,
  BadRequestException,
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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ApiSyncReplayIdentity } from '../auth/sync-replay.decorator';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncOperationBatchDto } from './dto/sync-operation-batch.dto';
import { SyncIntentStatusParamsDto } from './dto/sync-intent-status-params.dto';
import {
  SyncIntentStatusResult,
  SyncOperationStatusService,
} from './sync-operation-status.service';
import {
  ApiSyncBatchCreated,
  ApiSyncCreated,
  ApiSyncIntentStatusOk,
  ApiSyncPushBody,
} from './sync-push-body.decorator';
import { ApiSyncIntentReplay } from './sync-intent-replay-policy.helper';
import { SyncIntentAdmissionGate } from './sync-intent-admission.guard';
import {
  assertSyncWritePrincipal,
  impersonatedSyncWriteRefusal,
} from './sync-impersonation.helper';
import {
  SyncOperationResult,
  SyncOperationService,
} from './sync-operation.service';
import {
  SyncBatchItemResult,
  SyncOperationBatchService,
} from './sync-operation-batch.service';
import { SyncConflictContentInterceptor } from './sync-conflict-content.interceptor';

/**
 * POST /sync/intents: the only offline write path (feature 57 FR-008). Accepts
 * one generated, allowlisted operation record; table names and action
 * envelopes are refused by SyncController and never reach a write here.
 * POST /sync/intents/batch returns a typed result per item (FR-012) and
 * GET /sync/intents/:intentId/status is the authenticated INDETERMINATE
 * recovery read.
 *
 * Every route answers its admission gate first (sync-intent-admission.guard:
 * the online operation's rule; in a release-restricted runtime `sync.replay`,
 * RELEASE.OPERATION.DISABLED while unlisted). The effectful routes carry the
 * feature 56 replay declaration keyed by `operation_id`
 * (sync-intent-replay-policy.helper.ts), served by the global replay dispatch.
 * (POST /sync/operations belongs to the feature 39 typed-operation intake.)
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@ApiSyncReplayIdentity()
@Controller('sync')
@UseGuards(SupabaseGuard, RolesGuard)
@UseInterceptors(SyncConflictContentInterceptor)
// Offline writes (attendance/grades/students/classes) are staff-only.
@Roles(...SYNC_WRITE_ROLES)
export class SyncOperationController {
  constructor(
    private readonly operations: SyncOperationService,
    private readonly batch: SyncOperationBatchService,
    private readonly statuses: SyncOperationStatusService,
  ) {}

  @Post('intents')
  @SyncIntentAdmissionGate()
  @ApiSyncIntentReplay()
  @Throttle({ long: { limit: 120, ttl: 60000 } }) // 120 sync writes/min/client
  @ApiOperation({ summary: 'Submit one generated offline operation record' })
  @ApiSyncCreated()
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 409,
    description:
      'SYNC.AUTHORITY.CHANGED: captured authority no longer holds (FR-013)',
  })
  @ApiSyncPushBody()
  async submit(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SyncOperationRecordDto,
  ): Promise<SyncOperationResult> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    assertSyncWritePrincipal(req); // the principal acts only as itself
    return this.operations.submit(dto, req.user.sub, tenantId, req.userRoles);
  }

  @Post('intents/batch')
  @SyncIntentAdmissionGate()
  @ApiSyncIntentReplay()
  @Throttle({ long: { limit: 30, ttl: 60000 } }) // 30 batches/min/client
  @ApiOperation({
    summary: 'Submit up to 100 generated operations; typed result per item',
  })
  @ApiSyncBatchCreated()
  async submitBatch(
    @Request() req: AuthenticatedRequest,
    @Body() dto: SyncOperationBatchDto,
  ): Promise<SyncBatchItemResult[]> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.batch.submitBatch(
      dto.items,
      req.user.sub,
      tenantId,
      req.userRoles,
      () => impersonatedSyncWriteRefusal(req),
    );
  }

  @Get('intents/:intentId/status')
  @SyncIntentAdmissionGate()
  @ApiOperation({
    summary:
      'Authenticated status of one intent (FR-012, INDETERMINATE recovery)',
  })
  @ApiSyncIntentStatusOk()
  status(
    @Request() req: AuthenticatedRequest,
    @Param() params: SyncIntentStatusParamsDto,
  ): Promise<SyncIntentStatusResult> {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    assertSyncWritePrincipal(req); // no support session reads another's intent
    return this.statuses.status(params.intentId, tenantId, req.user.sub);
  }
}
