import { Injectable, Logger } from '@nestjs/common';
import { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import {
  buildQrChallenge,
  EVIDENCE_OPS,
  evidenceNotFound,
  evidenceScope,
  qrChallengeView,
  requireEvidenceIdempotencyKey,
  TertiaryAttendanceEvidenceStore,
  type EvidenceActor,
} from './tertiary-attendance-evidence-flow.helper';
import {
  enrolBiometricEvidence,
  matchBiometricEvidence,
} from './tertiary-attendance-evidence-biometric.helper';
import {
  revokeNfcCardEvidence,
  submitNfcBatchEvidence,
  submitQrResponseEvidence,
} from './tertiary-attendance-evidence-write.helper';
import { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import type {
  TertiaryAttendanceQrChallengeIssueDto,
  TertiaryAttendanceQrChallengeViewDto,
  TertiaryAttendanceQrResponseSubmitDto,
  TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import type {
  TertiaryAttendanceNfcBatchSubmitDto,
  TertiaryAttendanceNfcBatchViewDto,
  TertiaryAttendanceNfcCardRevocationDto,
  TertiaryAttendanceNfcCardRevocationViewDto,
} from './dto/evidence-nfc.dto';
import type {
  TertiaryAttendanceBiometricEnrolmentDto,
  TertiaryAttendanceBiometricMatchDto,
  TertiaryAttendanceBiometricMatchViewDto,
} from './dto/evidence-biometric.dto';

/**
 * FR-009 / FR-011 / FR-012: QR, NFC and biometric evidence. Every operation runs
 * admission -> DTO (pipe) -> pure helper -> store port. Nothing here records
 * presence or commits a mark: QR and NFC produce typed evidence for review, and
 * biometric routes always deny until every prerequisite is approved.
 */
@Injectable()
export class TertiaryAttendanceEvidenceService {
  private readonly logger = new Logger(TertiaryAttendanceEvidenceService.name);

  constructor(
    private readonly admission: TertiaryAttendanceAdmissionService,
    private readonly store: TertiaryAttendanceStore,
    private readonly evidence: TertiaryAttendanceEvidenceStore,
  ) {}

  /** FR-011: short-lived, session- and offering-bound challenge from an authorised lecturer. */
  async issueQrChallenge(
    actor: EvidenceActor,
    sessionId: string,
    dto: TertiaryAttendanceQrChallengeIssueDto,
    key?: string,
  ): Promise<TertiaryAttendanceQrChallengeViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.qrIssue, {
      method: 'qr',
      roles: actor.roles,
    });
    // Replay is bound by the global IdempotencyInterceptor; the challenge id is intent-derived.
    requireEvidenceIdempotencyKey(key);
    const scope = evidenceScope(actor, dto.organization_id);
    const ctx = await this.evidence.qrIssueContext(
      scope,
      sessionId,
      actor.actorId,
    );
    if (!ctx) throw evidenceNotFound();
    const challenge = buildQrChallenge(
      scope,
      sessionId,
      actor,
      ctx,
      dto.intent_id,
      Date.now(),
    );
    const stored = await this.store.issueQrChallenge(
      scope,
      sessionId,
      challenge,
    );
    return qrChallengeView(stored);
  }

  /** FR-011: a one-use response from the authenticated learner becomes reviewed evidence at most. */
  async submitQrResponse(
    actor: EvidenceActor,
    sessionId: string,
    dto: TertiaryAttendanceQrResponseSubmitDto,
    key?: string,
  ): Promise<TertiaryAttendanceQrResponseViewDto> {
    return submitQrResponseEvidence(
      this.admission,
      this.store,
      this.evidence,
      this.logger,
      actor,
      sessionId,
      dto,
      key,
    );
  }

  /** FR-012: attested reader batch, reconciled by device sequence; no signal commits a mark. */
  async submitNfcBatch(
    actor: EvidenceActor,
    dto: TertiaryAttendanceNfcBatchSubmitDto,
    key?: string,
  ): Promise<TertiaryAttendanceNfcBatchViewDto> {
    return submitNfcBatchEvidence(
      this.admission,
      this.store,
      this.evidence,
      this.logger,
      actor,
      dto,
      key,
    );
  }

  /** FR-012: immediate revoke for a lost or shared card; prior evidence is retained. */
  async revokeNfcCard(
    actor: EvidenceActor,
    cardId: string,
    dto: TertiaryAttendanceNfcCardRevocationDto,
    key?: string,
  ): Promise<TertiaryAttendanceNfcCardRevocationViewDto> {
    return revokeNfcCardEvidence(
      this.admission,
      this.evidence,
      actor,
      cardId,
      dto,
      key,
    );
  }

  /** FR-009: always denied while any prerequisite is unapproved (today: all of them). */
  async enrolBiometric(
    actor: EvidenceActor,
    dto: TertiaryAttendanceBiometricEnrolmentDto,
    key?: string,
  ): Promise<never> {
    return enrolBiometricEvidence(this.admission, actor, dto, key);
  }

  /** FR-009: a match is separate evidence; it never commits attendance. */
  async matchBiometric(
    actor: EvidenceActor,
    dto: TertiaryAttendanceBiometricMatchDto,
    key?: string,
  ): Promise<TertiaryAttendanceBiometricMatchViewDto> {
    return matchBiometricEvidence(this.admission, this.store, actor, dto, key);
  }
}
