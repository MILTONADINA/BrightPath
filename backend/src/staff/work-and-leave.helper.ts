/**
 * Entry point of the staff work, time and leave operations (feature 43,
 * BPA-WORK-AND-LEAVE): employment terms, schedules, manual time entries,
 * capture settings, timesheets, assessments and payroll time inputs.
 *
 * This class owns no rule and no query. Each domain has its own helper, built
 * over one shared kernel (admission, the caller's leaf scope, replay by intent,
 * the audit fact, the HTTP translation of refusals):
 *
 *   employment-term-version.helper   terms and the notice bound to a version
 *   work-schedule.helper             planned work, never evidence
 *   capture-capability.helper        per-leaf channel settings, OFF by default
 *   time-observation.helper          manual entries and their corrections
 *   timesheet-approval.helper        proposals, human approval, new versions
 *   performance-assessment.helper    criteria, assessments, response, appeal
 *   payroll-time-input.helper        approved, current sources only
 *
 * The pure rules live in common/graph-work-and-leave-policy-helper.ts. Every
 * query predicates tenant_id and the leaf organization_id: Prisma connects as
 * service_role and bypasses RLS, so scope is never left to the database policy.
 * Out-of-scope records answer exactly like missing ones.
 */
import { Injectable } from '@nestjs/common';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { PrismaService } from '../prisma/prisma.service';
import { CaptureCapabilityHelper } from './capture-capability.helper';
import type {
  AssessmentAppealDto,
  AssessmentDto,
  AssessmentResponseDto,
  CapabilityDto,
  CriteriaDto,
  ManualEntryDto,
  NoticeAckDto,
  PayrollTimeInputDto,
  ScheduleDraftDto,
  SchedulePublishDto,
  TermVersionDto,
  TermVersionQueryDto,
  TimesheetCorrectionDto,
  TimesheetDecisionDto,
  TimesheetPrepareDto,
  WlActor,
} from './dto/work-and-leave.dto';
import { EmploymentTermVersionHelper } from './employment-term-version.helper';
import { PayrollTimeInputHelper } from './payroll-time-input.helper';
import { PerformanceAssessmentHelper } from './performance-assessment.helper';
import { TimeObservationHelper } from './time-observation.helper';
import { TimesheetApprovalHelper } from './timesheet-approval.helper';
import { WlKernel } from './work-and-leave-kernel.helper';
import { WorkScheduleHelper } from './work-schedule.helper';

@Injectable()
export class WorkAndLeaveHelper {
  /** The shared kernel; exposed so its replay and scope rules can be proved directly. */
  readonly kernel: WlKernel;
  private readonly terms: EmploymentTermVersionHelper;
  private readonly schedules: WorkScheduleHelper;
  private readonly capabilities: CaptureCapabilityHelper;
  private readonly observations: TimeObservationHelper;
  private readonly timesheets: TimesheetApprovalHelper;
  private readonly assessments: PerformanceAssessmentHelper;
  private readonly payroll: PayrollTimeInputHelper;

  constructor(prisma: PrismaService, flags: FeatureFlagsService) {
    this.kernel = new WlKernel(prisma, flags);
    this.terms = new EmploymentTermVersionHelper(prisma, this.kernel);
    this.schedules = new WorkScheduleHelper(prisma, this.kernel);
    this.capabilities = new CaptureCapabilityHelper(prisma, this.kernel);
    this.observations = new TimeObservationHelper(prisma, this.kernel);
    this.timesheets = new TimesheetApprovalHelper(prisma, this.kernel);
    this.assessments = new PerformanceAssessmentHelper(prisma, this.kernel);
    this.payroll = new PayrollTimeInputHelper(prisma, this.kernel);
  }

  /** Fail-closed admission of the whole family (404 while off, 503 if unknown). */
  admit(actor: WlActor): Promise<void> {
    return this.kernel.admit(actor);
  }

  // employment terms

  createTermVersion(actor: WlActor, staffId: string, dto: TermVersionDto) {
    return this.terms.createTermVersion(actor, staffId, dto);
  }

  listTermVersions(
    actor: WlActor,
    staffId: string,
    query: TermVersionQueryDto,
  ) {
    return this.terms.listTermVersions(actor, staffId, query);
  }

  acknowledgeNotice(
    actor: WlActor,
    staffId: string,
    version: number,
    dto: NoticeAckDto,
  ) {
    return this.terms.acknowledgeNotice(actor, staffId, version, dto);
  }

  // schedules

  draftSchedule(actor: WlActor, dto: ScheduleDraftDto) {
    return this.schedules.draftSchedule(actor, dto);
  }

  publishSchedule(actor: WlActor, scheduleId: string, dto: SchedulePublishDto) {
    return this.schedules.publishSchedule(actor, scheduleId, dto);
  }

  // capture settings and manual time

  putCapability(actor: WlActor, channel: string, dto: CapabilityDto) {
    return this.capabilities.putCapability(actor, channel, dto);
  }

  recordManualObservation(actor: WlActor, dto: ManualEntryDto) {
    return this.observations.recordManualObservation(actor, dto);
  }

  // timesheets

  prepareTimesheet(actor: WlActor, dto: TimesheetPrepareDto) {
    return this.timesheets.prepareTimesheet(actor, dto);
  }

  getTimesheet(actor: WlActor, timesheetId: string) {
    return this.timesheets.getTimesheet(actor, timesheetId);
  }

  decideTimesheet(
    actor: WlActor,
    timesheetId: string,
    kind: 'APPROVE' | 'CORRECT',
    dto: TimesheetDecisionDto | TimesheetCorrectionDto,
  ) {
    return this.timesheets.decideTimesheet(actor, timesheetId, kind, dto);
  }

  // performance

  publishCriteria(actor: WlActor, dto: CriteriaDto) {
    return this.assessments.publishCriteria(actor, dto);
  }

  recordAssessment(actor: WlActor, dto: AssessmentDto) {
    return this.assessments.recordAssessment(actor, dto);
  }

  getAssessment(actor: WlActor, assessmentId: string) {
    return this.assessments.getAssessment(actor, assessmentId);
  }

  respondToAssessment(
    actor: WlActor,
    assessmentId: string,
    kind: 'RESPONSE' | 'ACCOMMODATION' | 'APPEAL',
    dto: AssessmentResponseDto | AssessmentAppealDto,
  ) {
    return this.assessments.respondToAssessment(actor, assessmentId, kind, dto);
  }

  // payroll input

  admitPayrollTimeInput(actor: WlActor, dto: PayrollTimeInputDto) {
    return this.payroll.admitPayrollTimeInput(actor, dto);
  }
}
