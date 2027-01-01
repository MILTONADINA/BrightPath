import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { AttendanceCorrectionDecisionService } from './attendance-correction-decision.service';
import { AttendanceCorrectionReadService } from './attendance-correction-read.service';
import {
  DeciderReplay,
  correctionActor,
} from './attendance-correction-replay.helper';
import {
  CorrectionPageQueryDto,
  CorrectionRequestViewDto,
  DecideCorrectionRequestDto,
} from './dto/attendance-correction-request.dto';

/** The second person's queue and decision (rule 19). */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/correction-requests')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceCorrectionApprovalController {
  constructor(
    private readonly reads: AttendanceCorrectionReadService,
    private readonly decisions: AttendanceCorrectionDecisionService,
  ) {}

  @Get()
  @SchoolCapability('BP-ATTENDANCE-POLICY-001')
  @ApiOperation({ summary: 'List corrections waiting for a second person' })
  @ApiOkResponse({ description: 'One keyset page of waiting requests' })
  pending(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Query() query: CorrectionPageQueryDto,
  ) {
    const actor = correctionActor(req);
    return this.reads.pending(
      actor.actorId,
      actor.tenantId,
      req.schoolCapabilityGrants ?? [],
      query.limit,
      query.cursor,
    );
  }

  @Post(':id/decision')
  @SchoolCapability('BP-ATTENDANCE-POLICY-001')
  @DeciderReplay()
  @ApiOperation({
    summary: 'Approve or reject one waiting correction (second factor)',
  })
  @ApiCreatedResponse({ type: CorrectionRequestViewDto })
  decide(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideCorrectionRequestDto,
  ) {
    return this.decisions.decide(
      correctionActor(req),
      req.schoolCapabilityGrants ?? [],
      id,
      dto,
    );
  }
}
