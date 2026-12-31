import type { Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  TertiaryAttendanceCaptureCorrectionDto,
  TertiaryAttendanceCaptureRecordDto,
  TertiaryAttendanceCaptureRecordResultDto,
} from './dto/capture-record.dto';
import type {
  TertiaryAttendanceCaptureRemarkDto,
  TertiaryAttendanceCaptureRemarkResultDto,
} from './dto/capture-remark.dto';
import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { evaluateRemark } from './tertiary-attendance-capture-time.helper';
import {
  CAPTURE_OPERATIONS,
  CAPTURE_VIEWER_MAY_READ_SENSITIVE,
  CLINICAL_REMARK_PURPOSE,
  captureScope,
  captureStoreExtension,
  captureTimeOrReject,
  hiddenResource,
  rejectCapture,
  toRecordResult,
  toRemarkView,
  unwrapWrite,
  versionConflict,
  type CaptureActor,
} from './tertiary-attendance-capture-flow.helper';
import {
  decisionFor,
  evaluateRecord,
} from './tertiary-attendance-signal-decision.helper';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';

/** Deliberate decision against exact roster, policy, base and operation identity (TertiaryAttendanceCaptureService). */
export async function commitCaptureRecord(
  admission: TertiaryAttendanceAdmissionService,
  store: TertiaryAttendanceStore,
  logger: Logger,
  actor: CaptureActor,
  sessionId: string,
  dto: TertiaryAttendanceCaptureRecordDto,
): Promise<TertiaryAttendanceCaptureRecordResultDto> {
  const { scope, roles } = captureScope(actor, dto.organization_id);
  // FR-007: manual capture is the baseline and needs only course attendance.
  admission.assertAdmitted(CAPTURE_OPERATIONS.record, {
    method: 'manual',
    roles,
  });
  const ext = captureStoreExtension(store);
  const facts = await ext.captureSessionFacts(
    scope,
    sessionId,
    actor.actorId,
    dto.learner_id,
  );
  if (!facts || !facts.actorMayCapture)
    hiddenResource(logger, CAPTURE_OPERATIONS.record);
  const aggregate = await store.recordAggregate(scope, sessionId);
  if (!aggregate) hiddenResource(logger, CAPTURE_OPERATIONS.record);
  const receivedAtIso = new Date().toISOString();
  const verdict = evaluateRecord(
    aggregate,
    facts.learnerOnRoster ? [dto.learner_id] : [],
    {
      sessionId,
      intentId: dto.intent_id,
      rosterVersion: dto.roster_version,
      policyVersion: dto.policy_version,
      baseVersion: dto.base_version,
      learnerId: dto.learner_id,
      state: dto.state,
      clientCapturedAtIso: dto.captured_at,
      receivedAtIso: dto.received_at, // must be undefined; a client clock is rejected
    },
  );
  if (!verdict.accepted) rejectCapture(verdict.code, verdict.reason);
  const time = captureTimeOrReject({
    capturedAtIso: dto.captured_at,
    receivedAtIso,
    timezone: facts.timezone,
    calendarVersion: facts.calendarVersion,
    source: 'manual',
  });
  const row = unwrapWrite(
    await ext.commitCaptureRecord(scope, sessionId, {
      expectedBaseVersion: aggregate.baseVersion,
      nextBaseVersion: verdict.next.baseVersion,
      learnerId: dto.learner_id,
      state: decisionFor(verdict.next, dto.learner_id),
      rosterVersion: dto.roster_version,
      policyVersion: dto.policy_version,
      intentId: dto.intent_id,
      idempotencyKey: actor.idempotencyKey,
      decidedBy: actor.actorId,
      captureTime: time,
      audit: {
        action: 'tertiary_attendance.record.committed',
        actorId: actor.actorId,
        resourceType: 'course_attendance',
      },
    }),
  );
  return toRecordResult(row, CAPTURE_VIEWER_MAY_READ_SENSITIVE);
}

/** Correction appends a superseding version with a mandatory, attributable reason (TertiaryAttendanceCaptureService). */
export async function correctCaptureRecord(
  admission: TertiaryAttendanceAdmissionService,
  store: TertiaryAttendanceStore,
  logger: Logger,
  actor: CaptureActor,
  recordId: string,
  dto: TertiaryAttendanceCaptureCorrectionDto,
): Promise<TertiaryAttendanceCaptureRecordResultDto> {
  const { scope, roles } = captureScope(actor, dto.organization_id);
  admission.assertAdmitted(CAPTURE_OPERATIONS.correction, { roles });
  const reason = dto.reason.trim();
  if (reason === '')
    rejectCapture(
      ErrorCode.TERTIARY_ATTENDANCE_SIGNAL_REJECTED,
      'reason_required',
    );
  const ext = captureStoreExtension(store);
  const record = await ext.captureRecord(scope, recordId, actor.actorId);
  if (!record || !record.actorMayCorrect)
    hiddenResource(logger, CAPTURE_OPERATIONS.correction);
  if (record.version !== dto.base_version) versionConflict();
  const receivedAtIso = new Date().toISOString();
  const time = captureTimeOrReject({
    capturedAtIso: receivedAtIso,
    receivedAtIso,
    timezone: record.timezone,
    calendarVersion: record.calendarVersion,
    source: 'manual',
  });
  const row = unwrapWrite(
    await ext.appendCaptureCorrection(scope, recordId, {
      expectedVersion: record.version,
      state: dto.state,
      reason,
      intentId: dto.intent_id,
      idempotencyKey: actor.idempotencyKey,
      correctedBy: actor.actorId,
      captureTime: time,
      audit: {
        action: 'tertiary_attendance.record.corrected',
        actorId: actor.actorId,
        resourceType: 'course_attendance',
      },
    }),
  );
  return toRecordResult(row, CAPTURE_VIEWER_MAY_READ_SENSITIVE);
}

/** Remark bound to an approved purpose, audience and retention; clinical refused (TertiaryAttendanceCaptureService). */
export async function writeCaptureRemark(
  admission: TertiaryAttendanceAdmissionService,
  store: TertiaryAttendanceStore,
  logger: Logger,
  actor: CaptureActor,
  recordId: string,
  dto: TertiaryAttendanceCaptureRemarkDto,
): Promise<TertiaryAttendanceCaptureRemarkResultDto> {
  const { scope, roles } = captureScope(actor, dto.organization_id);
  admission.assertAdmitted(CAPTURE_OPERATIONS.remark, { roles });
  if (
    dto.purpose === CLINICAL_REMARK_PURPOSE &&
    !CAPTURE_VIEWER_MAY_READ_SENSITIVE
  ) {
    rejectCapture(
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      'clinical_requires_sensitive_field',
    );
  }
  const record = await captureStoreExtension(store).captureRecord(
    scope,
    recordId,
    actor.actorId,
  );
  if (!record || !record.actorMayWriteRemark)
    hiddenResource(logger, CAPTURE_OPERATIONS.remark);
  // A replayed intent carries the version it saw then; the store answers it.
  if (
    !record.remarkIntentIds?.includes(dto.intent_id) &&
    (record.remark?.version ?? null) !== dto.prior_version
  )
    versionConflict('remark_version_mismatch');
  const approval = await store.remarkApproval(scope, recordId);
  const verdict = evaluateRemark(approval, {
    purpose: dto.purpose,
    audience: dto.audience,
    authorId: actor.actorId,
    text: dto.text,
    priorVersion: dto.prior_version,
  });
  if (!verdict.allowed || verdict.retentionDays === null) {
    rejectCapture(
      ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
      verdict.reason ?? 'remark_not_approved',
    );
  }
  const written = await store.writeRemark(scope, recordId, {
    purpose: dto.purpose,
    audience: dto.audience,
    authorId: actor.actorId,
    text: dto.text,
    priorVersion: dto.prior_version,
    intentId: dto.intent_id,
    correctionReason:
      dto.prior_version === null ? null : (dto.correction_reason ?? null),
  });
  if (written.version !== verdict.version)
    versionConflict('remark_version_mismatch');
  const view = toRemarkView(
    {
      purpose: dto.purpose,
      audience: dto.audience,
      text: dto.text,
      version: written.version,
      retentionDays: verdict.retentionDays,
      authorId: actor.actorId,
    },
    CAPTURE_VIEWER_MAY_READ_SENSITIVE,
  );
  return { record_id: recordId, visible: view !== null, remark: view };
}
