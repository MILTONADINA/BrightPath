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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { type AppRole } from '../auth/app-roles';
import { SyncHelperService } from './sync-helper.service';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import { assembleOfflinePack } from './sync-offline-pack.helper';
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
  ) {}

  @Post('offline-pack')
  // SECURITY: explicit @Roles() union of every role that may legitimately pull
  // AT LEAST ONE allowed table — this makes RolesGuard run (validating tenant
  // and attaching req.userRoles) instead of short-circuiting on @SkipRoles().
  // STUDENT/PARENT are included so they can still pull classes/subjects; the
  // per-table gate below strips the students/staff roster from their pack.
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
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: no admitted offline envelope (feature 39 FR-001)',
  })
  async getOfflinePack(
    @Request() req: AuthenticatedRequest,
    @Body() data: OfflinePackRequestDto,
  ) {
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
      data.tables,
      tenantId,
      data.since,
      req.userRoles ?? [],
    );
    return { ...pack, envelope };
  }
}
