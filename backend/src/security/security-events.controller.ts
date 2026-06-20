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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { LogSecurityEventDto } from './dto/security.dto';
import { clamp } from './clamp.util';

/**
 * Security audit events + audit logs. Split out of SecurityController to keep
 * each controller under the line limit. All reads are tenant-scoped to the
 * authenticated caller so a privileged user cannot read another tenant's
 * events by passing an arbitrary :userId.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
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
      req.user?.tenant_id ?? '',
      clamp(limit, 50),
    );
  }

  @Post('events')
  @ApiOperation({ summary: 'Log a security event' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async logEvent(@Body() dto: LogSecurityEventDto, @Req() req: Request) {
    // tenant_id/user_id come from the authenticated caller, never the body.
    const caller = req.user as { sub?: string; tenant_id?: string };
    // The DTO documents user_id as "Must belong to the caller". When a caller
    // attributes the event to someone OTHER than themselves, enforce that
    // contract: the target must be a profile in the caller's tenant. Otherwise
    // a privileged user could plant an audit row spoofing an arbitrary UUID.
    if (dto.user_id && dto.user_id !== caller?.sub) {
      await this.securityService.assertUserInTenant(
        dto.user_id,
        caller?.tenant_id ?? '',
      );
    }
    return this.securityService.logSecurityEvent({
      tenant_id: caller?.tenant_id ?? '',
      user_id: dto.user_id ?? caller?.sub,
      event_type: dto.event_type,
      severity: dto.severity ?? 'medium',
      description: dto.description,
      ip_address: dto.ip_address,
    });
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get recent audit logs' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  async getAuditLogs(@Req() req: Request, @Query('limit') limit?: number) {
    return this.securityService.fetchAuditLogs(
      req.user?.tenant_id ?? '',
      clamp(limit, 5),
    );
  }
}
