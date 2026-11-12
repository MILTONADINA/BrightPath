import { Inject, Injectable, Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import type { TertiaryAttendanceCaptureCorrectionDto, TertiaryAttendanceCaptureRecordDto, TertiaryAttendanceCaptureRecordResultDto } from './dto/capture-record.dto';
import type { TertiaryAttendanceCaptureRemarkDto, TertiaryAttendanceCaptureRemarkResultDto } from './dto/capture-remark.dto';
import type { TertiaryAttendanceCaptureSignalDto, TertiaryAttendanceCaptureSignalResultDto } from './dto/capture-signal.dto';
import { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { evaluateRemark } from './tertiary-attendance-capture-time.helper';
import {
  CAPTURE_OPERATIONS, CAPTURE_VIEWER_MAY_READ_SENSITIVE, CLINICAL_REMARK_PURPOSE,
  captureScope, captureStoreExtension, captureTimeOrReject, hiddenResource,
  rejectCapture, toCaptureTimeView, toRecordResult, toRemarkView, unwrapWrite,
  versionConflict, type CaptureActor,
} from './tertiary-attendance-capture-flow.helper';
import { CAPTURE_METHOD_OPERATIONS } from './tertiary-attendance-method-gate.helper';
import { decisionFor, evaluateRecord, signalMayBecomeDecision } from './tertiary-attendance-signal-decision.helper';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';

/**
 * FR-006 / FR-007 / FR-010 / US-85.5 capture routes. Every method runs
 * admission -> (DTO already validated) -> pure helper -> store port, and every store
 * call carries tenantId AND the ADR-006 leaf organizationId AND the resource id.
 */
@Injectable()
export class TertiaryAttendanceCaptureService {
  private readonly logger = new Logger(TertiaryAttendanceCaptureService.name);

  constructor(
    private readonly admission: TertiaryAttendanceAdmissionService,
    @Inject(TertiaryAttendanceStore) private readonly store: TertiaryAttendanceStore,
  ) {}

  /** A signal is evidence only: it never writes or replaces the decision. */
  async submitSignal(actor: CaptureActor, sessionId: string, dto: TertiaryAttendanceCaptureSignalDto): Promise<TertiaryAttendanceCaptureSignalResultDto> {
    const { scope, roles } = captureScope(actor, dto.organization_id);
    this.admission.assertAdmitted(CAPTURE_OPERATIONS.signal, { method: dto.method, roles });
    // FR-010: each method is its own operation; approving one never enables another.
    this.admission.assertAdmitted(CAPTURE_METHOD_OPERATIONS[dto.method], { method: dto.method, roles });
    const signal = { method: dto.method, learnerId: dto.learner_id, sessionId };
    const decisionWritten = signalMayBecomeDecision(signal);
    const facts = await captureStoreExtension(this.store).captureSessionFacts(scope, sessionId, actor.actorId, dto.learner_id);
    if (!facts || !facts.actorMayCapture) hiddenResource(this.logger, CAPTURE_OPERATIONS.signal);
    const time = captureTimeOrReject({
      capturedAtIso: dto.captured_at, receivedAtIso: new Date().toISOString(),
      timezone: facts.timezone, calendarVersion: facts.calendarVersion, source: dto.method,
    });
    const rejectionReason = facts.learnerOnRoster ? null : 'roster_mismatch';
    const stored = await this.store.appendSignal(scope, sessionId, {
      intentId: dto.intent_id, method: dto.method, learnerId: dto.learner_id,
      outcome: rejectionReason ? 'rejected' : 'accepted_as_evidence',
      riskFlags: rejectionReason ? [rejectionReason] : [],
      claimedCapturedAtIso: time.capturedAtUtc, sourceId: null,
    });
    const aggregate = facts.learnerOnRoster ? await this.store.recordAggregate(scope, sessionId) : null;
    return {
      signal_id: stored.signalId, session_id: sessionId, learner_id: dto.learner_id,
      method: dto.method, outcome: rejectionReason ? 'REJECTED' : 'ACCEPTED_AS_EVIDENCE',
      rejection_reason: rejectionReason, decision_written: decisionWritten,
      learner_decision: aggregate ? decisionFor(aggregate, dto.learner_id) : null,
      capture_time: toCaptureTimeView(time),
    };
  }

  /** Deliberate decision against exact roster, policy, base and operation identity. */
  async commitRecord(actor: CaptureActor, sessionId: string, dto: TertiaryAttendanceCaptureRecordDto): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    const { scope, roles } = captureScope(actor, dto.organization_id);
    // FR-007: manual capture is the baseline and needs only course attendance.
    this.admission.assertAdmitted(CAPTURE_OPERATIONS.record, { method: 'manual', roles });
    const ext = captureStoreExtension(this.store);
    const facts = await ext.captureSessionFacts(scope, sessionId, actor.actorId, dto.learner_id);
    if (!facts || !facts.actorMayCapture) hiddenResource(this.logger, CAPTURE_OPERATIONS.record);
    const aggregate = await this.store.recordAggregate(scope, sessionId);
    if (!aggregate) hiddenResource(this.logger, CAPTURE_OPERATIONS.record);
    const receivedAtIso = new Date().toISOString();
    const verdict = evaluateRecord(aggregate, facts.learnerOnRoster ? [dto.learner_id] : [], {
      sessionId, intentId: dto.intent_id, rosterVersion: dto.roster_version,
      policyVersion: dto.policy_version, baseVersion: dto.base_version,
      learnerId: dto.learner_id, state: dto.state, clientCapturedAtIso: dto.captured_at,
      receivedAtIso: dto.received_at, // must be undefined; a client clock is rejected
    });
    if (!verdict.accepted) rejectCapture(verdict.code, verdict.reason);
    const time = captureTimeOrReject({
      capturedAtIso: dto.captured_at, receivedAtIso,
      timezone: facts.timezone, calendarVersion: facts.calendarVersion, source: 'manual',
    });
    const row = unwrapWrite(await ext.commitCaptureRecord(scope, sessionId, {
      expectedBaseVersion: aggregate.baseVersion, nextBaseVersion: verdict.next.baseVersion,
      learnerId: dto.learner_id, state: decisionFor(verdict.next, dto.learner_id),
      rosterVersion: dto.roster_version, policyVersion: dto.policy_version,
      intentId: dto.intent_id, idempotencyKey: actor.idempotencyKey, decidedBy: actor.actorId,
      captureTime: time,
      audit: { action: 'tertiary_attendance.record.committed', actorId: actor.actorId, resourceType: 'course_attendance' },
    }));
    return toRecordResult(row, CAPTURE_VIEWER_MAY_READ_SENSITIVE);
  }

  /** Correction appends a superseding version with a mandatory, attributable reason. */
  async correctRecord(actor: CaptureActor, recordId: string, dto: TertiaryAttendanceCaptureCorrectionDto): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    const { scope, roles } = captureScope(actor, dto.organization_id);
    this.admission.assertAdmitted(CAPTURE_OPERATIONS.correction, { roles });
    const reason = dto.reason.trim();
    if (reason === '') rejectCapture(ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED, 'reason_required');
    const ext = captureStoreExtension(this.store);
    const record = await ext.captureRecord(scope, recordId, actor.actorId);
    if (!record || !record.actorMayCorrect) hiddenResource(this.logger, CAPTURE_OPERATIONS.correction);
    if (record.version !== dto.base_version) versionConflict();
    const receivedAtIso = new Date().toISOString();
    const time = captureTimeOrReject({
      capturedAtIso: receivedAtIso, receivedAtIso,
      timezone: record.timezone, calendarVersion: record.calendarVersion, source: 'manual',
    });
    const row = unwrapWrite(await ext.appendCaptureCorrection(scope, recordId, {
      expectedVersion: record.version, state: dto.state, reason,
      intentId: dto.intent_id, idempotencyKey: actor.idempotencyKey,
      correctedBy: actor.actorId, captureTime: time,
      audit: { action: 'tertiary_attendance.record.corrected', actorId: actor.actorId, resourceType: 'course_attendance' },
    }));
    return toRecordResult(row, CAPTURE_VIEWER_MAY_READ_SENSITIVE);
  }

  /** Remark bound to an approved purpose, audience and retention; clinical refused. */
  async writeRemark(actor: CaptureActor, recordId: string, dto: TertiaryAttendanceCaptureRemarkDto): Promise<TertiaryAttendanceCaptureRemarkResultDto> {
    const { scope, roles } = captureScope(actor, dto.organization_id);
    this.admission.assertAdmitted(CAPTURE_OPERATIONS.remark, { roles });
    if (dto.purpose === CLINICAL_REMARK_PURPOSE && !CAPTURE_VIEWER_MAY_READ_SENSITIVE) {
      rejectCapture(ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW, 'clinical_requires_sensitive_field');
    }
    const record = await captureStoreExtension(this.store).captureRecord(scope, recordId, actor.actorId);
    if (!record || !record.actorMayWriteRemark) hiddenResource(this.logger, CAPTURE_OPERATIONS.remark);
    if ((record.remark?.version ?? null) !== dto.prior_version) versionConflict('remark_version_mismatch');
    const approval = await this.store.remarkApproval(scope, recordId);
    const verdict = evaluateRemark(approval, {
      purpose: dto.purpose, audience: dto.audience, authorId: actor.actorId,
      text: dto.text, priorVersion: dto.prior_version,
    });
    if (!verdict.allowed || verdict.retentionDays === null) {
      rejectCapture(ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW, verdict.reason ?? 'remark_not_approved');
    }
    const written = await this.store.writeRemark(scope, recordId, {
      purpose: dto.purpose, audience: dto.audience, authorId: actor.actorId,
      text: dto.text, priorVersion: dto.prior_version,
    });
    if (written.version !== verdict.version) versionConflict('remark_version_mismatch');
    const view = toRemarkView({
      purpose: dto.purpose, audience: dto.audience, text: dto.text,
      version: written.version, retentionDays: verdict.retentionDays, authorId: actor.actorId,
    }, CAPTURE_VIEWER_MAY_READ_SENSITIVE);
    return { record_id: recordId, visible: view !== null, remark: view };
  }
}
