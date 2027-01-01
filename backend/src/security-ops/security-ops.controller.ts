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
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';

import { refuseSchoolScopedRoundRead } from './security-round-read.helper';

/**
 * Security operations — the security officer's patrol rounds + incident log
 * (native app primary workflow). tenant_id + officer_id/reported_by come from
 * the JWT. Static routes (rounds/today) are declared before any ':id' route so
 * they aren't shadowed.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops')
@UseGuards(SupabaseGuard, RolesGuard, SecurityOperationsCapabilityGuard)
export class SecurityOpsController {
  constructor(
    private readonly roundsService: SecurityRoundsService,
    private readonly incidentsService: SecurityIncidentsService,
    private readonly actors: SecurityActorService,
    private readonly incidentRecords: SecurityIncidentEvidenceService,
  ) {}

  @Get('rounds/today')
  @RequireSecurityCapability('security.round.record')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Today's patrol rounds" })
  async roundsToday(@Request() req: RoleScopedRequest) {
    refuseSchoolScopedRoundRead(req.organizationScope);
    const result = await this.roundsService.today(
      req.user.sub,
      req.organizationScope,
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get('rounds')
  @RequireSecurityCapability('security.round.record')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List patrol rounds (paginated)' })
  async listRounds(
    @Query() query: RoundQueryDto,
    @Request() req: RoleScopedRequest,
  ) {
    // F-043 envelope hoist: bare array + envelope-level meta so the global
    // ResponseInterceptor doesn't double-nest {data,meta}; the native security
    // app's single-level _parseList unwrap else yields an empty patrol history.
    refuseSchoolScopedRoundRead(req.organizationScope);
    const result = await this.roundsService.list(
      req.user.sub,
      query,
      req.organizationScope,
    );
    return { success: true, data: result.data, meta: result.meta };
  }

  @Post('rounds')
  @RequireSecurityCapability('security.round.record')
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
  @RequireSecurityCapability('security.incident.review')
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
    // FR-005/FR-007: the list carries the allegation summary only; evidence
    // (descriptions, persons, witnesses) is read per incident by its actors.
    const data = (result.data as Array<Record<string, unknown>>).map((row) => ({
      id: row.id,
      incident_type: row.incident_type,
      severity: row.severity,
      title: row.title,
      location: row.location,
      occurred_at: row.occurred_at,
      status: row.status,
    }));
    return { success: true, data, meta: result.meta };
  }

  @Post('incidents')
  @RequireSecurityCapability('security.incident.record')
  @Roles(UserRole.SECURITY, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Record a security incident as a restricted allegation',
  })
  async createIncident(
    @Body() data: CreateIncidentDto,
    @Request() req: RoleScopedRequest,
  ) {
    // FR-004..FR-006: summary row + evidence version 1 + reporter actor; no
    // inference and no external effect.
    return this.incidentRecords.record(
      await this.actors.resolve(req.user),
      data,
    );
  }
}
