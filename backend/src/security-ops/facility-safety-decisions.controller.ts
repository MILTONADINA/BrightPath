import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { auditRefusedAuthority } from '../audit/integrity/denied-authority-fact.helper';
import {
  RequireSecurityCapability,
  SecurityOperationsCapabilityGuard,
} from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import {
  SafetyDecisionCreateDto,
  SafetyDecisionPage,
  SafetyDecisionRecorded,
} from './dto/security-governed.dto';
import { safetyView } from './security-governed-views.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';

/**
 * Site-safety decisions (feature 33 FR-018, FR-024, FR-025). Recording needs
 * the school's safety appointment, which no facility capability stands in for.
 */
@ApiTags('SecurityOps')
@ApiBearerAuth('supabase-jwt')
@Controller('security-ops/work-orders/:id/safety-decisions')
@UseGuards(SupabaseGuard, SecurityOperationsCapabilityGuard)
export class FacilitySafetyDecisionsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actors: SecurityActorService,
    private readonly safety: FacilitySafetyDecisionService,
  ) {}

  @Post()
  @SkipIdempotency() // replayed by the service, after the live appointment read
  @ApiOperation({ summary: 'Record or correct a site-safety decision' })
  @ProjectedResponse(SafetyDecisionRecorded, { created: true })
  @ApiResponse({ status: 403, description: 'Not appointed, or own work' })
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  @ApiResponse({ status: 503, description: 'Appointment source not available' })
  async recordSafety(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SafetyDecisionCreateDto,
    @Request() req: ExpressRequest,
  ) {
    const actor = await this.actors.resolve(req.user);
    const result = await auditRefusedAuthority(
      this.prisma,
      actor,
      'facility.workorder.safety.record',
      () =>
        this.safety.record(actor, {
          id: dto.id,
          workOrderId: id,
          decision: dto.decision,
          supersedesId: dto.supersedes_id ?? null,
        }),
    );
    return {
      decision: safetyView(result.decision),
      replayed: result.replayed,
    };
  }

  @Get()
  @RequireSecurityCapability(
    'facility.workorder.manage',
    'facility.workorder.complete',
  )
  @ApiOperation({ summary: 'Safety decision history of one work order' })
  @ProjectedResponse(SafetyDecisionPage)
  @ApiResponse({ status: 404, description: 'Not found in your school' })
  async listSafety(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SecurityOpsCursorQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.safety.list(await this.actors.resolve(req.user), id, query);
  }
}
