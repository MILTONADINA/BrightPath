import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from '../offline/offline-recovery.helper';
import { OfflineRecoveryReadThrottle } from '../offline/offline-recovery-throttle.helper';
import {
  SyncConflictParamsDto,
  SyncConflictResolutionDto,
} from './dto/sync-conflict-resolution.dto';
import { SyncConflictRowParamsDto } from './dto/sync-params.dto';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import {
  SyncConflictResolutionView,
  SyncConflictView,
} from './dto/sync-response.dto';
import { assertSyncWritePrincipal } from './sync-impersonation.helper';
import { SyncConflictContentInterceptor } from './sync-conflict-content.interceptor';

@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@Controller('sync/conflicts')
@UseGuards(SupabaseGuard, RolesGuard)
@UseInterceptors(SyncConflictContentInterceptor)
@Roles(...SYNC_WRITE_ROLES)
export class SyncConflictReadController {
  constructor(
    private readonly service: SyncConflictReadService,
    private readonly resolutions: SyncConflictResolutionService,
  ) {}

  @Get(':table/:id')
  @OfflineRecoveryOperationGate('sync.conflict_read')
  @OfflineRecoveryReadThrottle()
  @ApiOperation({
    summary: 'Read the authorized current row for offline conflict detection',
  })
  read(
    @Req() req: AuthenticatedRequest,
    @Param() { table, id }: SyncConflictRowParamsDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.service.read(table, id, tenantId, req.user.sub, req.userRoles);
  }

  @Get(':conflictId')
  @ApiOperation({
    summary: 'Read a conflict: authored and server versions side by side',
  })
  @ApiResponse({
    status: 200,
    type: SyncConflictView,
    description: 'Both retained versions (FR-021)',
  })
  @ApiResponse({
    status: 403,
    description: 'Authority for the underlying operation is no longer held',
  })
  @ApiResponse({
    status: 404,
    description: 'Missing or outside the actor school scope (identical)',
  })
  getConflict(
    @Req() req: AuthenticatedRequest,
    @Param() params: SyncConflictParamsDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return this.resolutions.get(params.conflictId, tenantId, req.user.sub);
  }

  @Post(':conflictId/resolution')
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary:
      'Append a versioned resolution under the resolver current authority',
  })
  @ApiResponse({
    status: 201,
    type: SyncConflictResolutionView,
    description: 'Resolution appended (FR-021)',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'Stale resolver authority' })
  @ApiResponse({ status: 404, description: 'Conflict not found' })
  @ApiResponse({
    status: 409,
    description:
      'Stale or concurrent resolution, or intent reused with a different request',
  })
  resolve(
    @Req() req: AuthenticatedRequest,
    @Param() params: SyncConflictParamsDto,
    @Body() dto: SyncConflictResolutionDto,
  ) {
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    assertSyncWritePrincipal(req); // a resolution may re-apply a domain write
    return this.resolutions.resolve(
      params.conflictId,
      dto,
      req.user.sub,
      tenantId,
      req.userRoles,
    );
  }
}
