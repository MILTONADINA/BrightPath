import { Injectable, Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import { evaluateBiometricMatch } from './tertiary-attendance-biometric.helper';
import {
  assertBiometricActivation,
  buildQrChallenge,
  EVIDENCE_OPS,
  evidenceNotFound,
  evidenceScope,
  nfcBatchView,
  qrChallengeView,
  qrResponseView,
  qrResponseWrite,
  requireEvidenceIdempotencyKey,
  TertiaryAttendanceEvidenceStore,
  toNfcBatch,
  type EvidenceActor,
} from './tertiary-attendance-evidence-flow.helper';
import { nfcSignalAdmissible, revokeCard } from './tertiary-attendance-nfc.helper';
import { qrResponseAdmissible, type QrLearnerContext } from './tertiary-attendance-qr.helper';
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

/** No context means nobody is enrolled and nothing was used: the response is rejected, never admitted. */
const EMPTY_QR_CONTEXT: QrLearnerContext = Object.freeze({
  enrolledLearnerIds: [], usedNonces: [], answeredLearnerIds: [], correctedLearnerIds: [], riskFlag: true,
});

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
    actor: EvidenceActor, sessionId: string, dto: TertiaryAttendanceQrChallengeIssueDto, key?: string,
  ): Promise<TertiaryAttendanceQrChallengeViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.qrIssue, { method: 'qr', roles: actor.roles });
    // Replay is bound by the global IdempotencyInterceptor; the challenge id is intent-derived.
    requireEvidenceIdempotencyKey(key);
    const scope = evidenceScope(actor, dto.organization_id);
    const ctx = await this.evidence.qrIssueContext(scope, sessionId, actor.actorId);
    if (!ctx) throw evidenceNotFound();
    const challenge = buildQrChallenge(scope, sessionId, actor, ctx, dto.intent_id, Date.now());
    const stored = await this.store.issueQrChallenge(scope, sessionId, challenge);
    return qrChallengeView(stored);
  }

  /** FR-011: a one-use response from the authenticated learner becomes reviewed evidence at most. */
  async submitQrResponse(
    actor: EvidenceActor, sessionId: string, dto: TertiaryAttendanceQrResponseSubmitDto, key?: string,
  ): Promise<TertiaryAttendanceQrResponseViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.qrRespond, { method: 'qr', roles: actor.roles });
    const idempotencyKey = requireEvidenceIdempotencyKey(key);
    const scope = evidenceScope(actor, dto.organization_id);
    const challenge = await this.store.qrChallenge(scope, dto.challenge_id);
    const ctx = challenge ? ((await this.store.qrLearnerContext(scope, dto.challenge_id)) ?? EMPTY_QR_CONTEXT) : EMPTY_QR_CONTEXT;
    const verdict = qrResponseAdmissible(
      challenge,
      {
        challengeId: dto.challenge_id,
        tenantId: scope.tenantId,
        schoolId: scope.organizationId,
        sessionId,
        offeringId: dto.offering_id,
        // The learner is the authenticated principal; no learner id is read from the payload.
        learnerId: actor.actorId,
        authenticatedPrincipalId: actor.actorId,
        responseNonce: dto.response_nonce,
        receivedAtIso: new Date().toISOString(),
      },
      ctx,
    );
    const stored = await this.evidence.appendQrResponse(
      scope, sessionId, qrResponseWrite(dto, actor.actorId, idempotencyKey, verdict),
    );
    if (verdict.outcome === 'rejected') this.logger.warn(`tertiary qr response rejected: reason=${verdict.reason}`);
    return qrResponseView(stored, verdict);
  }

  /** FR-012: attested reader batch, reconciled by device sequence; no signal commits a mark. */
  async submitNfcBatch(
    actor: EvidenceActor, dto: TertiaryAttendanceNfcBatchSubmitDto, key?: string,
  ): Promise<TertiaryAttendanceNfcBatchViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.nfcBatch, { method: 'nfc', roles: actor.roles });
    const idempotencyKey = requireEvidenceIdempotencyKey(key);
    const scope = evidenceScope(actor, dto.organization_id);
    const ctx = await this.store.nfcContext(scope, dto.session_id);
    if (!ctx) throw evidenceNotFound();
    const reader = await this.store.nfcReader(scope, dto.reader_id);
    const batch = toNfcBatch(scope, dto);
    const verdict = nfcSignalAdmissible(batch, reader, ctx);
    const { batchId } = await this.evidence.appendNfcReconciliation(scope, dto.reader_id, {
      intentId: dto.intent_id, idempotencyKey, submittedBy: actor.actorId, batch, verdict,
    });
    if (verdict.code) {
      const held = verdict.signals.filter((s) => s.outcome !== 'review').length;
      this.logger.warn(`tertiary nfc batch held: signals=${held}/${verdict.signals.length}`);
    }
    return nfcBatchView(batchId, batch, verdict);
  }

  /** FR-012: immediate revoke for a lost or shared card; prior evidence is retained. */
  async revokeNfcCard(
    actor: EvidenceActor, cardId: string, dto: TertiaryAttendanceNfcCardRevocationDto, key?: string,
  ): Promise<TertiaryAttendanceNfcCardRevocationViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.cardRevoke, { method: 'nfc', roles: actor.roles });
    const idempotencyKey = requireEvidenceIdempotencyKey(key);
    const scope = evidenceScope(actor, dto.organization_id);
    const card = await this.evidence.nfcCard(scope, cardId);
    if (!card) throw evidenceNotFound();
    const saved = await this.evidence.revokeNfcCard(scope, cardId, {
      intentId: dto.intent_id, idempotencyKey, reason: dto.reason, revokedBy: actor.actorId,
      card: revokeCard(card, dto.reason),
    });
    return { card_id: cardId, revoked: true, shared: saved.shared, reason: dto.reason, evidence_retained: true };
  }

  /** FR-009: always denied while any prerequisite is unapproved (today: all of them). */
  async enrolBiometric(
    actor: EvidenceActor, dto: TertiaryAttendanceBiometricEnrolmentDto, key?: string,
  ): Promise<never> {
    this.admission.assertAdmitted(EVIDENCE_OPS.biometric, { method: 'biometric', roles: actor.roles });
    requireEvidenceIdempotencyKey(key);
    void dto; // never logged or forwarded: the DTO has no template field and nothing is stored
    assertBiometricActivation();
    // Reached only after every prerequisite is approved; no template-custody adapter exists.
    throw new DomainException(ErrorCode.TERTIARY_ATTENDANCE_DISABLED, 'Biometric enrolment has no approved custody adapter');
  }

  /** FR-009: a match is separate evidence; it never commits attendance. */
  async matchBiometric(
    actor: EvidenceActor, dto: TertiaryAttendanceBiometricMatchDto, key?: string,
  ): Promise<TertiaryAttendanceBiometricMatchViewDto> {
    this.admission.assertAdmitted(EVIDENCE_OPS.biometric, { method: 'biometric', roles: actor.roles });
    requireEvidenceIdempotencyKey(key);
    assertBiometricActivation();
    // Fail closed: no enrolment, session or scope source is approved, so none is current.
    const outcome = evaluateBiometricMatch({
      matched: dto.matched, enrolmentActive: false, sessionActive: false, scopeCurrent: false,
      payload: { ...dto },
    });
    return {
      commits_attendance: outcome.commitsAttendance,
      retain_evidence: outcome.retainEvidence,
      reject: outcome.reject,
      reason: outcome.reason,
    };
  }
}
