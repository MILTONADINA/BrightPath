import {
  Controller,
  Get,
  Post,
  Delete,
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
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SecurityOnpremService } from './security-onprem.service';
import { SecurityApiKeysService } from './security-apikeys.service';
import { SecuritySettingsService } from './security-settings.service';
import {
  ListVisitorsDto,
  ListGatePassesDto,
  ListIncidentsDto,
  CreateApiKeyDto,
} from './dto/security-onprem.dto';

const sub = (req: Request) => (req.user as { sub?: string })?.sub ?? '';
/** Supabase `session_id` claim — identifies the CALLER'S device session. */
const sid = (req: Request) =>
  (req.user as { sessionId?: string | null })?.sessionId ?? null;

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityOnpremController {
  constructor(
    private readonly onprem: SecurityOnpremService,
    private readonly apiKeys: SecurityApiKeysService,
    private readonly settings: SecuritySettingsService,
  ) {}

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Security dashboard aggregate stats' })
  @ApiResponse({ status: 200, description: 'Stats' })
  getStats(@Req() req: Request) {
    return this.onprem.getStats(sub(req));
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
    return this.onprem.listGatePasses(sub(req), q.status);
  }

  @Get('incidents')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'List security incidents' })
  getIncidents(@Req() req: Request, @Query() q: ListIncidentsDto) {
    return this.onprem.listIncidents(sub(req), q.limit ?? 30);
  }

  @Get('api-keys')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'List tenant API keys' })
  getApiKeys(@Req() req: Request) {
    return this.apiKeys.listKeys(sub(req));
  }

  @Post('api-keys')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Create a tenant API key' })
  @ApiResponse({ status: 201, description: 'Key created (secret shown once)' })
  createApiKey(@Req() req: Request, @Body() dto: CreateApiKeyDto) {
    return this.apiKeys.createKey(sub(req), {
      name: dto.name,
      permissions: dto.permissions,
      rate_limit: dto.rate_limit,
      expires_at: dto.expires_at,
    });
  }

  @Delete('api-keys/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Revoke a tenant API key' })
  revokeApiKey(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.apiKeys.revokeKey(sub(req), id);
  }

  @Get('settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.SECURITY)
  @ApiOperation({ summary: 'Get tenant security settings' })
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
    return this.settings.getSessionDetails(userId, req.user?.tenant_id ?? '');
  }
}
