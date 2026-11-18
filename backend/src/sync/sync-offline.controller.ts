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
import {
  ApiSyncOperationDisabled,
  assertSyncOfflinePackAdmitted,
} from './sync-offline-admission.helper';
import { assembleOfflinePack } from './sync-offline-pack.helper';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import {
  OFFLINE_PACK_JOURNEY,
  OfflineEnvelopeAdmissionHelper,
} from '../offline/offline-envelope-admission.helper';
import { TypedOfflinePackResponseDto } from '../offline/dto/typed-offline-envelope.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
  userRoles?: AppRole[];
}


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
  constructor(
    private readonly helper: SyncHelperService,
    private readonly envelopes: OfflineEnvelopeAdmissionHelper,
    private readonly cursors: SyncPullCursorService,
  ) {}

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
  @ApiResponse({ status: 200, type: TypedOfflinePackResponseDto })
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

    // FR-001: deny before any domain read unless a complete envelope is admitted.
    const envelope = this.envelopes.requireAdmitted(
      OFFLINE_PACK_JOURNEY,
      req.user.sub,
      tenantId,
    );
    const pack = await assembleOfflinePack(
      this.helper,
      this.cursors,
      data,
      tenantId,
      req.user.sub,
      req.userRoles ?? [],
    );
    return { ...pack, envelope };
  }
}
