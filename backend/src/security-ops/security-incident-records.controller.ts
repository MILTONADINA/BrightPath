import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SecuritySchoolScoped } from './security-school-selection.guard';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import {
  SecurityOpsIncidentActorDto,
  SecurityOpsIncidentEvidenceDto,
} from './dto/security-operations.dto';
import {
  SecurityIncidentActorChangeView,
  SecurityIncidentEvidenceAppendView,
  SecurityIncidentEvidenceReadView,
} from './dto/security-operations-response.dto';

/**
 * Restricted incident evidence (US-33.3). The route capability only admits
 * the call; evidence itself is readable solely by the incident's CURRENT
 * actors, re-evaluated on every read (FR-005). No route here contacts police
 * or any authority (FR-004).
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/incidents')
@SecuritySchoolScoped(SecurityOperationsCapabilityGuard)
export class SecurityIncidentRecordsController {
  constructor(
    private readonly actors: SecurityActorService,
    private readonly evidence: SecurityIncidentEvidenceService,
    private readonly incidentActors: SecurityIncidentActorsService,
  ) {}

  @Get(':id')
  @RequireSecurityCapability(
    'security.incident.record',
    'security.incident.review',
  )
  @ApiOperation({ summary: 'Incident evidence for a current incident actor' })
  @ApiResponse({
    status: 200,
    type: SecurityIncidentEvidenceReadView,
    description: 'Evidence versions (audited read)',
  })
  @ApiResponse({
    status: 404,
    description: 'Not found, not an actor, or access ended',
  })
  async read(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: ExpressRequest,
  ) {
    return this.evidence.readEvidence(await this.actors.resolve(req.user), id);
  }

  @Post(':id/evidence-versions')
  @RequireSecurityCapability(
    'security.incident.record',
    'security.incident.review',
  )
  @ApiOperation({
    summary:
      'Append an evidence version (a correction never erases the original)',
  })
  @ApiResponse({
    status: 201,
    type: SecurityIncidentEvidenceAppendView,
    description: 'Version appended or replayed',
  })
  @ApiResponse({
    status: 404,
    description: 'Not found, not an actor, or access ended',
  })
  async append(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsIncidentEvidenceDto,
    @Request() req: ExpressRequest,
  ) {
    return this.evidence.appendEvidence(
      await this.actors.resolve(req.user),
      id,
      dto,
    );
  }

  @Post(':id/actors')
  @RequireSecurityCapability('security.incident.review')
  @ApiOperation({ summary: 'Add or end an incident actor in the same school' })
  @ApiResponse({
    status: 201,
    type: SecurityIncidentActorChangeView,
    description: 'Actor window changed or replayed',
  })
  @ApiResponse({
    status: 404,
    description: 'Incident or principal not in your school',
  })
  async changeActor(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SecurityOpsIncidentActorDto,
    @Request() req: ExpressRequest,
  ) {
    return this.incidentActors.change(
      await this.actors.resolve(req.user),
      id,
      dto,
    );
  }
}
