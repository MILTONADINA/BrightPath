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
import { conductReplayView } from './conduct-assignment.replay';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { conductAuthorityActor } from './conduct-authority-actor.helper';
import {
  AppointConductAuthorityDto,
  ConductAuthorityCeremonyDto,
  ConductAuthorityReceiptDto,
} from './conduct-authority.dto';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

const APPOINTERS = conductReplayView(
  'conduct.safety_appointments',
  'conduct.retention_appointments',
);

@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Authenticated principal required' })
@ApiResponse({
  status: 403,
  description: 'Exact school-named mandate required; self-appointment refused',
})
@ApiResponse({
  status: 404,
  description: 'Not available in this release, or resource not found',
})
@ApiResponse({
  status: 409,
  description: 'Stale version or intent reused with different content',
})
@Controller('disciplinary/conduct/safety-assignments')
@UseGuards(SupabaseGuard)
@Throttle(CONDUCT_MUTATION_THROTTLE)
@ProjectResponseOnto(ConductAuthorityReceiptDto)
export class ConductSafetyAssignmentController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assignments: ConductSafetyAssignmentService,
  ) {}

  @Post()
  @ReplayedThrough(APPOINTERS)
  @ApiOperation({
    summary:
      'Appoint a safety authority or separately authorized retention operator',
  })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async appoint(
    @Req() req: AuthenticatedRequest,
    @Body() dto: AppointConductAuthorityDto,
  ) {
    return this.assignments.appoint(
      await conductAuthorityActor(this.prisma, req),
      dto,
    );
  }

  @Post(':id/revocations')
  @ReplayedThrough(APPOINTERS)
  @ApiOperation({
    summary: 'Revoke an assignment with a versioned audited transition',
  })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async revoke(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductAuthorityCeremonyDto,
  ) {
    return this.assignments.revoke(
      await conductAuthorityActor(this.prisma, req),
      id,
      dto,
    );
  }

  @Post(':id/reinstatements')
  @ReplayedThrough(APPOINTERS)
  @ApiOperation({
    summary:
      'Reinstate under fresh appointing authority, never self-reinstatement',
  })
  @ApiParam({ name: 'id', format: 'uuid', type: 'string' })
  @ApiResponse({ status: 201, type: ConductAuthorityReceiptDto })
  async reinstate(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConductAuthorityCeremonyDto,
  ) {
    return this.assignments.reinstate(
      await conductAuthorityActor(this.prisma, req),
      id,
      dto,
    );
  }
}
