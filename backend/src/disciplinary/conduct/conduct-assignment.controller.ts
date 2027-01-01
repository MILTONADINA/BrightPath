import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { conductReplayView } from './conduct-assignment.replay';
import { ConductAssignmentService } from './conduct-assignment.service';
import {
  ConductAssignmentReceiptDto,
  DecideConductAssignmentDto,
  DraftConductAssignmentDto,
} from './conduct-assignment.dto';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

const EITHER = conductReplayView(
  'conduct.purpose_grants',
  'conduct.safety_appointments',
);

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 403, description: 'No current school-named mandate' })
@ApiResponse({ status: 409, description: 'Stale version or reused intent' })
@Controller('disciplinary/conduct/schools/:organizationId')
@UseGuards(SupabaseGuard)
@Throttle(CONDUCT_MUTATION_THROTTLE)
@ProjectResponseOnto(ConductAssignmentReceiptDto)
export class ConductAssignmentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assignments: ConductAssignmentService,
  ) {}

  @Post('assignment-drafts')
  @ReplayedThrough(EITHER)
  @ApiOperation({ summary: 'Draft a conduct assignment for a second person' })
  @ApiResponse({ status: 201, type: ConductAssignmentReceiptDto })
  async draft(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: DraftConductAssignmentDto,
  ) {
    return this.assignments.draft(
      await conductAuthorityActor(this.prisma, req),
      organizationId,
      dto,
    );
  }

  @Post('assignment-drafts/:id/approvals')
  @ReplayedThrough(EITHER)
  @ApiOperation({ summary: 'Approve another person’s draft as it was read' })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAssignmentReceiptDto })
  async approve(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideConductAssignmentDto,
  ) {
    return this.assignments.approve(
      await conductAuthorityActor(this.prisma, req),
      organizationId,
      id,
      dto,
    );
  }

  @Post('measure-responsibilities/:id/endings')
  @ReplayedThrough(conductReplayView('conduct.safety_appointments'))
  @ApiOperation({ summary: 'End a safety responsibility at once' })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAssignmentReceiptDto })
  async end(
    @Req() req: AuthenticatedRequest,
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideConductAssignmentDto,
  ) {
    return this.assignments.endResponsibility(
      await conductAuthorityActor(this.prisma, req),
      organizationId,
      id,
      dto,
    );
  }
}
