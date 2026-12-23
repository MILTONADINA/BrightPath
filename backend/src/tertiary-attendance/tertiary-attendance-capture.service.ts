import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  TertiaryAttendanceCaptureCorrectionDto,
  TertiaryAttendanceCaptureRecordDto,
  TertiaryAttendanceCaptureRecordResultDto,
} from './dto/capture-record.dto';
import type {
  TertiaryAttendanceCaptureRemarkDto,
  TertiaryAttendanceCaptureRemarkResultDto,
} from './dto/capture-remark.dto';
import type {
  TertiaryAttendanceCaptureSignalDto,
  TertiaryAttendanceCaptureSignalResultDto,
} from './dto/capture-signal.dto';
import { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import {
  CAPTURE_OPERATIONS,
  captureScope,
  captureStoreExtension,
  captureTimeOrReject,
  hiddenResource,
  toCaptureTimeView,
  type CaptureActor,
} from './tertiary-attendance-capture-flow.helper';
import {
  commitCaptureRecord,
  correctCaptureRecord,
  writeCaptureRemark,
} from './tertiary-attendance-capture-record.helper';
import { CAPTURE_METHOD_OPERATIONS } from './tertiary-attendance-method-gate.helper';
import {
  decisionFor,
  signalMayBecomeDecision,
} from './tertiary-attendance-signal-decision.helper';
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
    @Inject(TertiaryAttendanceStore)
    private readonly store: TertiaryAttendanceStore,
  ) {}

  /** A signal is evidence only: it never writes or replaces the decision. */
  async submitSignal(
    actor: CaptureActor,
    sessionId: string,
    dto: TertiaryAttendanceCaptureSignalDto,
  ): Promise<TertiaryAttendanceCaptureSignalResultDto> {
    const { scope, roles } = captureScope(actor, dto.organization_id);
    this.admission.assertAdmitted(CAPTURE_OPERATIONS.signal, {
      method: dto.method,
      roles,
    });
    // FR-010: each method is its own operation; approving one never enables another.
    this.admission.assertAdmitted(CAPTURE_METHOD_OPERATIONS[dto.method], {
      method: dto.method,
      roles,
    });
    const signal = { method: dto.method, learnerId: dto.learner_id, sessionId };
    const decisionWritten = signalMayBecomeDecision(signal);
    const facts = await captureStoreExtension(this.store).captureSessionFacts(
      scope,
      sessionId,
      actor.actorId,
      dto.learner_id,
    );
    if (!facts || !facts.actorMayCapture)
      hiddenResource(this.logger, CAPTURE_OPERATIONS.signal);
    const time = captureTimeOrReject({
      capturedAtIso: dto.captured_at,
      receivedAtIso: new Date().toISOString(),
      timezone: facts.timezone,
      calendarVersion: facts.calendarVersion,
      source: dto.method,
    });
    const rejectionReason = facts.learnerOnRoster ? null : 'roster_mismatch';
    const stored = await this.store.appendSignal(scope, sessionId, {
      intentId: dto.intent_id,
      idempotencyKey: actor.idempotencyKey,
      submittedBy: actor.actorId,
      method: dto.method,
      learnerId: dto.learner_id,
      outcome: rejectionReason ? 'rejected' : 'accepted_as_evidence',
      riskFlags: rejectionReason ? [rejectionReason] : [],
      claimedCapturedAtIso: time.capturedAtUtc,
      sourceId: null,
    });
    const aggregate = facts.learnerOnRoster
      ? await this.store.recordAggregate(scope, sessionId)
      : null;
    return {
      signal_id: stored.signalId,
      session_id: sessionId,
      learner_id: dto.learner_id,
      method: dto.method,
      outcome: rejectionReason ? 'REJECTED' : 'ACCEPTED_AS_EVIDENCE',
      rejection_reason: rejectionReason,
      decision_written: decisionWritten,
      learner_decision: aggregate
        ? decisionFor(aggregate, dto.learner_id)
        : null,
      capture_time: toCaptureTimeView(time),
    };
  }

  /** Deliberate decision against exact roster, policy, base and operation identity. */
  async commitRecord(
    actor: CaptureActor,
    sessionId: string,
    dto: TertiaryAttendanceCaptureRecordDto,
  ): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    return commitCaptureRecord(
      this.admission,
      this.store,
      this.logger,
      actor,
      sessionId,
      dto,
    );
  }

  /** Correction appends a superseding version with a mandatory, attributable reason. */
  async correctRecord(
    actor: CaptureActor,
    recordId: string,
    dto: TertiaryAttendanceCaptureCorrectionDto,
  ): Promise<TertiaryAttendanceCaptureRecordResultDto> {
    return correctCaptureRecord(
      this.admission,
      this.store,
      this.logger,
      actor,
      recordId,
      dto,
    );
  }

  /** Remark bound to an approved purpose, audience and retention; clinical refused. */
  async writeRemark(
    actor: CaptureActor,
    recordId: string,
    dto: TertiaryAttendanceCaptureRemarkDto,
  ): Promise<TertiaryAttendanceCaptureRemarkResultDto> {
    return writeCaptureRemark(
      this.admission,
      this.store,
      this.logger,
      actor,
      recordId,
      dto,
    );
  }
}
