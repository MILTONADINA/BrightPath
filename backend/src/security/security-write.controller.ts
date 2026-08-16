import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityWriteService } from './security-write.service';
import { SecurityService } from './security.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  ProcessGatePassDto,
  UpdateSecuritySettingsDto,
  DeleteSessionsDto,
  LogLoginAttemptDto,
  LogSensitiveActionDto,
} from './dto/security-write.dto';

const sub = (req: Request) => (req.user as { sub?: string })?.sub ?? '';
const session = (req: Request) =>
  (req.user as { sessionId?: string | null } | undefined)?.sessionId;
const ADMINS = [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER];
const Uuid = (p: string) => Param(p, ParseUUIDPipe);

/**
 * SecurityWriteController — write-side routes for the portal's security
 * console. Admin/leadership-gated mutations live here; self-service routes
 * (own device, own session activity, own sensitive-action log) use @SkipRoles.
 * Every handler derives tenant/user context from the JWT.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityWriteController {
  constructor(
    private readonly writes: SecurityWriteService,
    private readonly security: SecurityService,
  ) {}

  @Post('gate-passes/:passId/process')
  @HttpCode(200)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Approve or reject a gate pass' })
  processGatePass(
    @Req() req: Request,
    @Uuid('passId') passId: string,
    @Body() dto: ProcessGatePassDto,
  ) {
    return this.writes.processGatePass(
      sub(req),
      passId,
      dto.status,
      dto.security_notes,
    );
  }

  @Post('settings')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Update tenant security settings' })
  updateSettings(@Req() req: Request, @Body() dto: UpdateSecuritySettingsDto) {
    return this.writes.updateSettings(sub(req), { ...dto });
  }

  @Post('sessions/:userId/delete')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Terminate a specific set of a user’s sessions' })
  deleteSessions(
    @Req() req: Request,
    @Uuid('userId') userId: string,
    @Body() dto: DeleteSessionsDto,
  ) {
    return this.writes.deleteSessions(sub(req), userId, dto.sessionIds);
  }

  @Post('sessions/:userId/sign-out-all')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Terminate all of a user’s sessions' })
  signOutAll(@Req() req: Request, @Uuid('userId') userId: string) {
    return this.writes.signOutAll(sub(req), userId);
  }

  @Post('sessions/:userId/revoke-all')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Revoke all of a user’s sessions' })
  revokeAll(@Req() req: Request, @Uuid('userId') userId: string) {
    return this.writes.signOutAll(sub(req), userId);
  }

  @Post('sessions/:sessionId/activity')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Record activity on the caller’s own session' })
  touchSession(@Req() req: Request, @Uuid('sessionId') sessionId: string) {
    return this.writes.touchSession(sub(req), sessionId);
  }

  @Delete('devices/trusted/:deviceId')
  @SkipRoles()
  @ApiOperation({ summary: 'Remove one of the caller’s trusted devices' })
  removeTrustedDevice(@Req() req: Request, @Uuid('deviceId') deviceId: string) {
    return this.security.removeTrustedDevice(deviceId, sub(req));
  }

  @Post('login-attempts')
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Record a login attempt' })
  logLoginAttempt(@Req() req: Request, @Body() dto: LogLoginAttemptDto) {
    return this.writes.logLoginAttempt(sub(req), { ...dto });
  }

  @Delete('login-attempts/:userId')
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Clear a user’s login attempts' })
  clearLoginAttempts(@Req() req: Request, @Uuid('userId') userId: string) {
    return this.writes.clearLoginAttempts(sub(req), userId);
  }

  @Post('audit-events/:eventId/resolve')
  @HttpCode(200)
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Mark a security audit event resolved' })
  resolveAuditEvent(@Req() req: Request, @Uuid('eventId') eventId: string) {
    return this.writes.resolveAuditEvent(sub(req), eventId);
  }

  @Post('sensitive-action-log')
  @HttpCode(200)
  @SkipRoles()
  @ApiOperation({ summary: 'Log a sensitive action for the audit trail' })
  logSensitiveAction(@Req() req: Request, @Body() dto: LogSensitiveActionDto) {
    return this.writes.logSensitiveAction(sub(req), session(req), { ...dto });
  }
}
