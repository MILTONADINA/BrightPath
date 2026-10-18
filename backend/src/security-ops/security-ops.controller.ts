import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateSecurityRoundDto,
  RoundQueryDto,
  CreateIncidentDto,
  IncidentQueryDto,
} from './dto/security-ops.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';

/**
 * Security operations — the security officer's patrol rounds + incident log
 * (native app primary workflow). tenant_id + officer_id/reported_by come from
 * the JWT. Static routes (rounds/today) are declared before any ':id' route so
 * they aren't shadowed.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityOpsController {
  constructor(
    private readonly roundsService: SecurityRoundsService,
    private readonly incidentsService: SecurityIncidentsService,
  ) {}

  @Get('rounds/today')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Today's patrol rounds" })
  async roundsToday(@Request() req: RoleScopedRequest) {
    const result = await this.roundsService.today(
      req.user.sub,
      req.organizationScope,
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('rounds')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List patrol rounds (paginated)' })
  async listRounds(
    @Query() query: RoundQueryDto,
    @Request() req: RoleScopedRequest,
  ) {
    // F-043 envelope hoist: bare array + envelope-level meta so the global
    // ResponseInterceptor doesn't double-nest {data,meta}; the native security
    // app's single-level _parseList unwrap else yields an empty patrol history.
    const result = await this.roundsService.list(
      req.user.sub,
      query,
      req.organizationScope,
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Post('rounds')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Log a patrol round (offline-capable)' })
  createRound(
    @Body() data: CreateSecurityRoundDto,
    @Request() req: RoleScopedRequest,
  ) {
    // Object-level authz: forward the caller's tenant-scoped roles (attached by
    // RolesGuard) so an idempotent replay of an EXISTING round id can only be
    // applied by that round's own officer — admin/principal excepted. Without
    // this, the coarse @Roles gate let any officer re-own another's patrol.
    return this.roundsService.create(
      data,
      req.user.sub,
      req.userRoles,
      req.organizationScope,
    );
  }

  @Get('incidents')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List incidents (paginated)' })
  async listIncidents(
    @Query() query: IncidentQueryDto,
    @Request() req: RoleScopedRequest,
  ) {
    // F-043 envelope hoist (see listRounds): avoids {data:{data,meta}} double
    // nesting so the native security incident log isn't always empty.
    const result = await this.incidentsService.list(
      req.user.sub,
      query,
      req.organizationScope,
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Post('incidents')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Report a security incident (offline-capable)' })
  createIncident(
    @Body() data: CreateIncidentDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.incidentsService.create(
      data,
      req.user.sub,
      req.organizationScope,
    );
  }
}
