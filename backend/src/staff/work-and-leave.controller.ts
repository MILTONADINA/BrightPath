import { Body, Controller, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { WorkAndLeaveHelper } from './work-and-leave.helper';
import { Id, Op, Wl, type WlActor } from './dto/work-and-leave.dto';
import * as D from './dto/work-and-leave.dto';
import { Version } from './dto/positive-version.pipe';

/**
 * Staff work, time and leave operations (feature 43). Every handler is behind
 * the server-evaluated `staff.hr.enabled` admission and answers 404 when it is
 * off. The caller is the verified principal; no staff id is taken on trust.
 * QR, card, location and biometric capture have no route here (O-43-1).
 */
@ApiTags('Staff Work and Leave')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class WorkAndLeaveController {
  constructor(private readonly wl: WorkAndLeaveHelper) {}

  @Op('POST staff/:id/employment-terms', 'New effective term version', 'HR')
  terms(@Id() id: string, @Body() dto: D.TermVersionDto, @Wl() a: WlActor) {
    return this.wl.createTermVersion(a, id, dto);
  }

  @Op('GET staff/:id/employment-terms', 'Term version history (self or HR)')
  history(
    @Id() id: string,
    @Query() q: D.TermVersionQueryDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.listTermVersions(a, id, q);
  }

  @Op(
    'POST staff/:id/employment-terms/:version/notice-acknowledgements',
    'Bind notice or acceptance to a version',
  )
  notice(
    @Id() id: string,
    @Version() version: number,
    @Body() dto: D.NoticeAckDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.acknowledgeNotice(a, id, version, dto);
  }

  @Op('POST staff/schedules', 'Draft a schedule version', 'MANAGER')
  draft(@Body() dto: D.ScheduleDraftDto, @Wl() a: WlActor) {
    return this.wl.draftSchedule(a, dto);
  }

  @Op(
    'POST staff/schedules/:id/publish',
    'Publish a schedule version',
    'MANAGER',
  )
  publish(
    @Id() id: string,
    @Body() dto: D.SchedulePublishDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.publishSchedule(a, id, dto);
  }

  @Op(
    'POST staff/time-observations/manual',
    'Manual time entry (self or manager)',
  )
  manual(@Body() dto: D.ManualEntryDto, @Wl() a: WlActor) {
    return this.wl.recordManualObservation(a, dto);
  }

  @Op(
    'PUT staff/capture-capabilities/:channel',
    'Set a capture channel for a leaf',
    'HR',
  )
  capability(
    @Param('channel') channel: string,
    @Body() dto: D.CapabilityDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.putCapability(a, channel, dto);
  }

  @Op('POST staff/assessments/criteria', 'Publish assessment criteria', 'HR')
  criteria(@Body() dto: D.CriteriaDto, @Wl() a: WlActor) {
    return this.wl.publishCriteria(a, dto);
  }

  @Op('POST staff/assessments', 'Record or correct an assessment', 'MANAGER')
  assess(@Body() dto: D.AssessmentDto, @Wl() a: WlActor) {
    return this.wl.recordAssessment(a, dto);
  }

  @Op('GET staff/assessments/:id', 'Read an assessment (employee or assessor)')
  assessment(@Id() id: string, @Wl() a: WlActor) {
    return this.wl.getAssessment(a, id);
  }

  @Op('POST staff/assessments/:id/responses', 'Respond to an assessment')
  respond(
    @Id() id: string,
    @Body() dto: D.AssessmentResponseDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.respondToAssessment(a, id, dto.kind, dto);
  }

  @Op('POST staff/assessments/:id/appeals', 'Appeal an assessment')
  appeal(
    @Id() id: string,
    @Body() dto: D.AssessmentAppealDto,
    @Wl() a: WlActor,
  ) {
    return this.wl.respondToAssessment(a, id, 'APPEAL', dto);
  }

  @Op(
    'POST payroll/time-inputs',
    'Admit an approved input to a payroll cohort',
    'PAYROLL',
  )
  payroll(@Body() dto: D.PayrollTimeInputDto, @Wl() a: WlActor) {
    return this.wl.admitPayrollTimeInput(a, dto);
  }
}
