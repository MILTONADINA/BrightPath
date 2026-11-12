import {
  Controller,
  Get,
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
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SecurityOnpremService } from './security-onprem.service';
import { SecuritySettingsService } from './security-settings.service';
import {
  ListVisitorsDto,
  ListGatePassesDto,
  ListIncidentsDto,
} from './dto/security-onprem.dto';
import { SecuritySettingsResponseDto } from './dto/security-settings-response.dto';
import { securityOrganizationScope } from './security-tenantwide-authority.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);
/** Supabase `session_id` claim — identifies the CALLER'S device session. */
const sid = (req: Request) =>
  (req.user as { sessionId?: string | null })?.sessionId ?? null;

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityOnpremController {
  constructor(
    private readonly onprem: SecurityOnpremService,
    private readonly settings: SecuritySettingsService,
  ) {}

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Security dashboard aggregate stats' })
  @ApiResponse({ status: 200, description: 'Stats' })
  getStats(@Req() req: Request) {
    return this.onprem.getStats(sub(req), securityOrganizationScope(req));
  }
  @Get('visitors')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'List visitor logs' })
  getVisitors(@Req() req: Request, @Query() q: ListVisitorsDto) {
    return this.onprem.listVisitors(sub(req), q.search, q.limit ?? 50);
  }
  @Get('visitors/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'List visitors currently on site' })
  getCurrentVisitors(@Req() req: Request) {
    return this.onprem.listCurrentVisitors(sub(req));
  }
  @Get('gate-passes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'List gate passes' })
  getGatePasses(@Req() req: Request, @Query() q: ListGatePassesDto) {
    return this.onprem.listGatePasses(
      sub(req),
      q.status,
      securityOrganizationScope(req),
    );
  }
  @Get('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'List security incidents' })
  getIncidents(@Req() req: Request, @Query() q: ListIncidentsDto) {
    return this.onprem.listIncidents(
      sub(req),
      q.limit ?? 30,
      securityOrganizationScope(req),
    );
  }

  @Get('settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Get tenant security settings' })
  @ApiOkResponse({ type: SecuritySettingsResponseDto })
  getSettings(@Req() req: Request) {
    return this.settings.getSettings(sub(req));
  }

  @Get('session/current')
  @SkipRoles()
  @ApiOperation({ summary: 'Get the current auth session for the caller' })
  getCurrentSession(@Req() req: Request) {
    return this.settings.getCurrentSession(sub(req), sid(req));
  }

  @Get('session-settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Get tenant session-policy settings' })
  @ApiResponse({ status: 200, description: 'Tenant session settings' })
  getSessionSettings(@Req() req: Request) {
    return this.settings.getSessionSettings(sub(req));
  }

  @Get('sessions/:userId/details')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: 'Get active sessions for a user with display details',
  })
  @ApiResponse({
    status: 200,
    description: 'Sessions with user/tenant details',
  })
  getSessionDetails(
    @Req() req: Request,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.settings.getSessionDetails(
      userId,
      requireTenantId(req.user?.tenant_id),
      undefined,
      securityOrganizationScope(req),
    );
  }
}
