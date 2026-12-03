import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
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
import { requireTenantId } from '../common/require-tenant-id';
import {
  impersonationActorId as actorId,
  impersonationTenant,
  isGlobalPlatformAdmin,
} from './auth-impersonation-request.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import * as R from './dto/auth-impersonation-response.dto';
import { ApiDtoErrorsSuccessResponseDto as SuccessDto } from './dto/auth-common-response.dto';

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
  @ProjectedResponse(R.ApiDtoErrorsImpersonationLogPageResponseDto)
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
  @ProjectedResponse(R.ApiDtoErrorsImpersonationStatsResponseDto)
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
  @ProjectedResponse(R.ApiDtoErrorsImpersonationStartResponseDto, {
    created: true,
  })
  @SupportElevationIdempotentMutation('Time-bound support elevation started')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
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
  @ProjectedResponse(SuccessDto, { created: true })
  @SupportElevationIdempotentMutation('Support elevation ended')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async endImpersonation(
    @Request() req: RoleScopedRequest,
    // auth-13: a malformed id is a 400, not a Postgres uuid error (500).
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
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
  @ProjectedResponse(SuccessDto, { created: true })
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  async logImpersonationAction(
    @Request() req: RoleScopedRequest,
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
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
