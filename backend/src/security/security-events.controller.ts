import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { auditReadOrganizationScope } from '../audit/audit-school-scope.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { LogSecurityEventDto } from './dto/security.dto';
import { clamp } from './clamp.util';
import { SecurityAuditLogPageQueryDto } from './dto/security-audit-log-query.dto';
import { SecurityAuditLogPageDto } from './dto/security-audit-log-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';

/**
 * Security audit events + audit logs. Split out of SecurityController to keep
 * each controller under the line limit. All reads are tenant-scoped to the
 * authenticated caller so a privileged user cannot read another tenant's
 * events by passing an arbitrary :userId.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityEventsController {
  constructor(private readonly securityService: SecurityService) {}

  @Get('events/:userId')
  @ApiOperation({ summary: 'Get security events for a user' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getSecurityEvents(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
    @Query('limit') limit?: number,
  ) {
    return this.securityService.fetchSecurityEvents(
      userId,
      requireTenantId(req.user?.tenant_id),
      clamp(limit, 50),
    );
  }

  @Post('events')
  @ApiOperation({ summary: 'Log a security event' })
  @SkipRoles()
  async logEvent(@Body() dto: LogSecurityEventDto, @Req() req: Request) {
    // This producer is available to every authenticated role, but is strictly
    // self-attributed: tenant/user identity always comes from the signed JWT.
    const caller = req.user as { sub?: string; tenant_id?: string };
    return this.securityService.logSecurityEvent({
      tenant_id: requireTenantId(caller?.tenant_id),
      user_id: requireActorId(caller?.sub),
      event_type: dto.event_type,
      severity: dto.severity ?? 'medium',
      description: dto.description,
      ip_address: req.ip,
    });
  }

  @Get('audit-logs')
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /security/audit-logs', scope: 'tenant' })
  @ApiOperation({ summary: 'Get recent audit logs' })
  @ApiOkResponse({ type: SecurityAuditLogPageDto })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getAuditLogs(
    @Req() req: Request,
    @Query() query: SecurityAuditLogPageQueryDto = {},
  ): Promise<SecurityAuditLogPageDto> {
    return this.securityService.fetchAuditLogs(
      requireTenantId(req.user?.tenant_id),
      query,
      auditReadOrganizationScope(req),
    );
  }
}
