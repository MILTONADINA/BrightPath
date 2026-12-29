import type { Logger } from '@nestjs/common';
import type { TertiaryAttendanceAdmissionService } from './tertiary-attendance-admission.service';
import {
  EVIDENCE_OPS,
  evidenceNotFound,
  evidenceScope,
  nfcBatchView,
  qrResponseView,
  qrResponseWrite,
  requireEvidenceIdempotencyKey,
  toNfcBatch,
  type EvidenceActor,
  type TertiaryAttendanceEvidenceStore,
} from './tertiary-attendance-evidence-flow.helper';
import { assertSessionLecturer } from './tertiary-attendance-lecturer.helper';
import {
  nfcSignalAdmissible,
  revokeCard,
} from './tertiary-attendance-nfc.helper';
import {
  qrResponseAdmissible,
  type QrLearnerContext,
} from './tertiary-attendance-qr.helper';
import type { TertiaryAttendanceStore } from './tertiary-attendance-store.port';
import type {
  TertiaryAttendanceQrResponseSubmitDto,
  TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import type {
  TertiaryAttendanceNfcBatchSubmitDto,
  TertiaryAttendanceNfcBatchViewDto,
  TertiaryAttendanceNfcCardRevocationDto,
  TertiaryAttendanceNfcCardRevocationViewDto,
} from './dto/evidence-nfc.dto';

/** No context means nobody is enrolled and nothing was used: the response is rejected, never admitted. */
const EMPTY_QR_CONTEXT: QrLearnerContext = Object.freeze({
  enrolledLearnerIds: [],
  usedNonces: [],
  answeredLearnerIds: [],
  correctedLearnerIds: [],
  riskFlag: true,
});

/** FR-011: a one-use response from the authenticated learner becomes reviewed evidence at most (TertiaryAttendanceEvidenceService). */
export async function submitQrResponseEvidence(
  admission: TertiaryAttendanceAdmissionService,
  store: TertiaryAttendanceStore,
  evidence: TertiaryAttendanceEvidenceStore,
  logger: Logger,
  actor: EvidenceActor,
  sessionId: string,
  dto: TertiaryAttendanceQrResponseSubmitDto,
  key?: string,
): Promise<TertiaryAttendanceQrResponseViewDto> {
  admission.assertAdmitted(EVIDENCE_OPS.qrRespond, {
    method: 'qr',
    roles: actor.roles,
  });
  const idempotencyKey = requireEvidenceIdempotencyKey(key);
  const scope = evidenceScope(actor, dto.organization_id);
  const challenge = await store.qrChallenge(scope, dto.challenge_id);
  const ctx = challenge
    ? ((await store.qrLearnerContext(scope, dto.challenge_id)) ??
      EMPTY_QR_CONTEXT)
    : EMPTY_QR_CONTEXT;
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
  const stored = await evidence.appendQrResponse(
    scope,
    sessionId,
    qrResponseWrite(dto, actor.actorId, idempotencyKey, verdict),
  );
  if (verdict.outcome === 'rejected')
    logger.warn(`tertiary qr response rejected: reason=${verdict.reason}`);
  return qrResponseView(stored, verdict);
}

/** FR-012: attested reader batch, reconciled by device sequence; no signal commits a mark (TertiaryAttendanceEvidenceService). */
export async function submitNfcBatchEvidence(
  admission: TertiaryAttendanceAdmissionService,
  store: TertiaryAttendanceStore,
  evidence: TertiaryAttendanceEvidenceStore,
  logger: Logger,
  actor: EvidenceActor,
  dto: TertiaryAttendanceNfcBatchSubmitDto,
  key?: string,
): Promise<TertiaryAttendanceNfcBatchViewDto> {
  admission.assertAdmitted(EVIDENCE_OPS.nfcBatch, {
    method: 'nfc',
    roles: actor.roles,
  });
  const idempotencyKey = requireEvidenceIdempotencyKey(key);
  const scope = evidenceScope(actor, dto.organization_id);
  await assertSessionLecturer(store, scope, dto.session_id, actor.actorId);
  const ctx = await store.nfcContext(
    scope,
    dto.session_id,
    dto.signals.map((s) => s.card_uid),
  );
  if (!ctx) throw evidenceNotFound();
  const reader = await store.nfcReader(scope, dto.reader_id);
  const batch = toNfcBatch(scope, dto);
  const verdict = nfcSignalAdmissible(batch, reader, ctx);
  const { batchId } = await evidence.appendNfcReconciliation(
    scope,
    dto.reader_id,
    {
      intentId: dto.intent_id,
      idempotencyKey,
      submittedBy: actor.actorId,
      batch,
      verdict,
    },
  );
  if (verdict.code) {
    const held = verdict.signals.filter((s) => s.outcome !== 'review').length;
    logger.warn(
      `tertiary nfc batch held: signals=${held}/${verdict.signals.length}`,
    );
  }
  return nfcBatchView(batchId, batch, verdict);
}

/** FR-012: immediate revoke for a lost or shared card; prior evidence is retained (TertiaryAttendanceEvidenceService). */
export async function revokeNfcCardEvidence(
  admission: TertiaryAttendanceAdmissionService,
  evidence: TertiaryAttendanceEvidenceStore,
  actor: EvidenceActor,
  cardId: string,
  dto: TertiaryAttendanceNfcCardRevocationDto,
  key?: string,
): Promise<TertiaryAttendanceNfcCardRevocationViewDto> {
  admission.assertAdmitted(EVIDENCE_OPS.cardRevoke, {
    method: 'nfc',
    roles: actor.roles,
  });
  const idempotencyKey = requireEvidenceIdempotencyKey(key);
  const scope = evidenceScope(actor, dto.organization_id);
  const card = await evidence.nfcCard(scope, cardId);
  if (!card) throw evidenceNotFound();
  const saved = await evidence.revokeNfcCard(scope, cardId, {
    intentId: dto.intent_id,
    idempotencyKey,
    reason: dto.reason,
    revokedBy: actor.actorId,
    sessionId: dto.session_id ?? null,
    card: revokeCard(card, dto.reason),
  });
  return {
    card_id: cardId,
    revoked: true,
    shared: saved.shared,
    reason: dto.reason,
    evidence_retained: true,
  };
}
