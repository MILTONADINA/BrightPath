import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { Roles, UserRole } from './roles.decorator';
import { ImpersonationService } from './impersonation.service';
import { ImpersonationAuditService } from './impersonation-audit.service';
import {
  StartImpersonationDto,
  LogImpersonationActionDto,
  ImpersonationLogsQueryDto,
  ImpersonationStatsQueryDto,
} from './dto/auth.dto';
import { EndImpersonationDto } from './dto/impersonation-end.dto';
import { SupportElevationIdempotentMutation } from './security-principal-threat.helper';
import type { RoleScopedRequest } from './roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

const actorId = (req: RoleScopedRequest) =>
  requireActorId(req.user.actorSub ?? req.user.sub);
const isGlobalPlatformAdmin = (req: RoleScopedRequest) =>
  !req.user.tenant_id &&
  req.authorizedRoles?.includes(UserRole.PLATFORM_ADMIN) === true;
// A global platform administrator legitimately carries no tenant; the service
// derives the target tenant. Every other caller must present a tenant.
const impersonationTenant = (req: RoleScopedRequest) =>
  isGlobalPlatformAdmin(req) ? undefined : requireTenantId(req.user.tenant_id);

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthImpersonationController {
  constructor(
    private readonly impersonation: ImpersonationService,
    private readonly impersonationAudit: ImpersonationAuditService,
  ) {}

  @Get('impersonation/logs')
  @ApiOperation({ summary: 'List impersonation audit logs for the tenant' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async getImpersonationLogs(
    @Request() req: RoleScopedRequest,
    @Query() query: ImpersonationLogsQueryDto,
  ) {
    return this.impersonationAudit.fetchLogs(
      requireTenantId(req.user.tenant_id),
      query,
      req.organizationScope,
    );
  }

  @Get('impersonation/stats')
  @ApiOperation({ summary: 'Aggregate impersonation stats for the tenant' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async getImpersonationStats(
    @Request() req: RoleScopedRequest,
    @Query() query: ImpersonationStatsQueryDto,
  ) {
    return this.impersonationAudit.fetchStats(
      requireTenantId(req.user.tenant_id),
      query.periodDays,
      req.organizationScope,
    );
  }

  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @Post('impersonation/start')
  @ApiOperation({ summary: 'Start impersonation session' })
  @SupportElevationIdempotentMutation('Time-bound support elevation started')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  async startImpersonation(
    @Request() req: RoleScopedRequest,
    @Body() data: StartImpersonationDto,
  ) {
    return this.impersonation.startImpersonation(
      actorId(req),
      impersonationTenant(req),
      data,
      isGlobalPlatformAdmin(req),
    );
  }

  @Post('impersonation/:sessionId/end')
  @ApiOperation({ summary: 'End impersonation session' })
  @SupportElevationIdempotentMutation('Support elevation ended')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  async endImpersonation(
    @Request() req: RoleScopedRequest,
    @Param('sessionId') sessionId: string,
    @Body() _data: EndImpersonationDto,
  ) {
    return this.impersonation.endImpersonation(
      sessionId,
      actorId(req),
      impersonationTenant(req),
      req.organizationScope,
      isGlobalPlatformAdmin(req),
    );
  }

  @Post('impersonation/:sessionId/log-action')
  @ApiOperation({ summary: 'Log an action during impersonation' })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async logImpersonationAction(
    @Request() req: RoleScopedRequest,
    @Param('sessionId') sessionId: string,
    @Body() data: LogImpersonationActionDto,
  ) {
    return this.impersonation.logImpersonationAction(
      sessionId,
      actorId(req),
      requireTenantId(req.user.tenant_id),
      data,
    );
  }
}
