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
import { AttendanceCorrectionPickerService } from './attendance-correction-picker.service';
import { AttendanceCorrectionReadService } from './attendance-correction-read.service';
import { AttendanceCorrectionRequestService } from './attendance-correction-request.service';
import {
  CorrectorReplay,
  correctionActor,
} from './attendance-correction-replay.helper';
import {
  CorrectionPageQueryDto,
  CorrectionRequestViewDto,
} from './dto/attendance-correction-request.dto';
import { CorrectRegisterMarkDto } from './dto/attendance-register-correction.dto';

type Request = AuthenticatedRequest & SchoolCapabilityRequest;

/** The correction screen's pickers (rule 20) and the request for approval. */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceCorrectionScreenController {
  constructor(
    private readonly pickers: AttendanceCorrectionPickerService,
    private readonly reads: AttendanceCorrectionReadService,
    private readonly requests: AttendanceCorrectionRequestService,
  ) {}

  @Get('correctable-classes')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({ summary: 'List the classes the caller may correct' })
  @ApiOkResponse({ description: 'One keyset page of classes' })
  classes(@Req() req: Request, @Query() query: CorrectionPageQueryDto) {
    const actor = correctionActor(req);
    return this.pickers.classes(
      actor.actorId,
      actor.tenantId,
      req.schoolCapabilityGrants ?? [],
      query.limit,
      query.cursor,
    );
  }

  @Get('correctable-classes/:id/registers')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({ summary: 'List the submitted registers of one class' })
  @ApiOkResponse({ description: 'One keyset page of registers, newest first' })
  registers(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CorrectionPageQueryDto,
  ) {
    const actor = correctionActor(req);
    return this.pickers.registers(
      actor.actorId,
      actor.tenantId,
      req.schoolCapabilityGrants ?? [],
      id,
      query.limit,
      query.cursor,
    );
  }

  @Get('records/:id/correction-sheet')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({
    summary: 'Read the marks of one register with their earlier versions',
  })
  @ApiOkResponse({ description: 'The register and one keyset page of marks' })
  sheet(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CorrectionPageQueryDto,
  ) {
    const actor = correctionActor(req);
    return this.reads.sheet(
      actor.actorId,
      actor.tenantId,
      req.schoolCapabilityGrants ?? [],
      id,
      query.limit,
      query.cursor,
    );
  }

  @Post('records/:id/correction-requests')
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @CorrectorReplay('attendance_correction_requests')
  @ApiOperation({
    summary: 'Send one correction to a second person (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: CorrectionRequestViewDto })
  propose(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectRegisterMarkDto,
  ) {
    return this.requests.propose(
      correctionActor(req),
      req.schoolCapabilityGrants ?? [],
      id,
      dto,
    );
  }
}
