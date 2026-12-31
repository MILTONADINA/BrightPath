import { createHash } from 'crypto';
import {
  applyDecorators,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { holdsTertiaryAttendanceCapability } from '../common/capabilities/tertiary-attendance.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { TERTIARY_ATTENDANCE_OPERATION_KEY } from './tertiary-attendance-admission.service';
import {
  biometricActivationAllowed,
  type BiometricPrerequisite,
} from './tertiary-attendance-biometric.helper';
import type {
  NfcBatch,
  NfcBatchVerdict,
  NfcCard,
} from './tertiary-attendance-nfc.helper';
import type { QrChallenge, QrVerdict } from './tertiary-attendance-qr.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';
import type {
  TertiaryAttendanceQrChallengeViewDto,
  TertiaryAttendanceQrResponseViewDto,
} from './dto/evidence-qr.dto';
import type {
  TertiaryAttendanceNfcBatchSubmitDto,
  TertiaryAttendanceNfcBatchViewDto,
} from './dto/evidence-nfc.dto';

/**
 * FR-009 / FR-011 / FR-012 evidence wiring: operation ids, role entry lists,
 * Idempotency-Key and school-scope checks, throttle keys, the evidence-only
 * persistence extension and the response mappers. No rule lives here that the
 * pure helpers already own.
 */
export const EVIDENCE_OPS = {
  qrIssue: 'tertiary.attendance.qr.issue',
  qrRespond: 'tertiary.attendance.qr.respond',
  nfcBatch: 'tertiary.attendance.nfc.batch',
  /** Not in the capability vocabulary (open question): admission denies it as operation.unknown. */
  cardRevoke: 'tertiary.attendance.nfc.card.revoke',
  biometric: 'tertiary.attendance.biometric.manage',
} as const;

/** Declares card revocation, which has no capability yet; the shared decorator only takes known ones. */
export const TertiaryAttendanceCardRevokeOperation = () =>
  SetMetadata(TERTIARY_ATTENDANCE_OPERATION_KEY, {
    operation: EVIDENCE_OPS.cardRevoke,
    method: 'nfc',
  });

/** Route entry lists only; authority is the capability + admission decision, never the role. */
export const EVIDENCE_LECTURER_ROLES: AppRole[] = [
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
];
export const EVIDENCE_LEARNER_ROLES: AppRole[] = [APP_ROLES.STUDENT];
export const EVIDENCE_CARD_ADMIN_ROLES: AppRole[] = [
  APP_ROLES.REGISTRAR,
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
];

export interface EvidenceActor {
  readonly actorId: string;
  readonly tenantId: string;
  readonly roles: readonly string[];
  readonly roleScope: ActorOrganizationScope;
}

export function evidenceActor(req: RoleScopedRequest): EvidenceActor {
  return {
    actorId: requestActorId(req),
    tenantId: requestTenantId(req),
    roles: (req.authorizedRoleRows ?? []).map((row) => row.role),
    roleScope: requestRoleScope(req),
  };
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/** Every mutation carries Idempotency-Key (SECURITY_SPEC 1.5); the global interceptor replays it. */
export function requireEvidenceIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'Idempotency-Key header is required',
    );
  }
  return key;
}

export const evidenceNotFound = (): DomainException =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');

/** ADR-006 leaf scope; a school outside the caller's scope is opaque (404), never 403. */
export function evidenceScope(
  actor: EvidenceActor,
  organizationId: string,
): TertiaryAttendanceScope {
  if (!scopeCoversOrganization(actor.roleScope, organizationId))
    throw evidenceNotFound();
  return { tenantId: actor.tenantId, organizationId };
}

/** Shared tiers (short/medium/long) with the key narrowed by a route part. */
function tiersKeyedBy(
  part: (req: {
    params?: Record<string, unknown>;
    body?: Record<string, unknown>;
  }) => unknown,
) {
  const generateKey = (
    context: ExecutionContext,
    tracker: string,
    name: string,
  ): string => {
    const raw = part(context.switchToHttp().getRequest());
    const suffix = typeof raw === 'string' ? raw : '';
    return createHash('sha256')
      .update(
        `${context.getClass().name}-${context.getHandler().name}-${name}-${tracker}-${suffix}`,
      )
      .digest('hex');
  };
  return {
    short: { generateKey },
    medium: { generateKey },
    long: { generateKey },
  };
}
/** QR issuance: per lecturer (tracker) and session. */
export const PER_SESSION_THROTTLE = tiersKeyedBy((req) => req.params?.id);
/** NFC batches: per principal and reader. */
export const PER_READER_THROTTLE = tiersKeyedBy((req) => req.body?.reader_id);

export const EvidenceMutationDocs = (summary: string) =>
  applyDecorators(
    ApiHeader({ name: 'Idempotency-Key', required: true }),
    ApiOperation({ summary }),
    ApiBadRequestResponse({
      description:
        'VALIDATION.FIELD_REQUIRED (Idempotency-Key) or DTO validation',
    }),
    ApiNotFoundResponse({
      description:
        'RESOURCE.NOT_FOUND: outside the caller school scope or missing',
    }),
    ApiTooManyRequestsResponse({
      description: 'Shared throttler tier exceeded; Retry-After set',
    }),
  );

// ---- evidence-only persistence extension (no table in Release 1) ----

export interface QrIssueContext {
  readonly offeringId: string;
  /** Issuer holds a current staff assignment to the session's offering. */
  readonly issuerAssigned: boolean;
  readonly sessionActive: boolean;
  /** Approved profile lifetime; null while no profile value is approved. */
  readonly challengeTtlSeconds: number | null;
}

export interface QrResponseWrite {
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly learnerId: string;
  readonly challengeId: string;
  readonly responseNonce: string;
  readonly outcome: 'accepted_as_evidence' | 'rejected';
  readonly reason: string | null;
  readonly riskFlags: readonly string[];
  readonly correctionPreserved: boolean;
  readonly claimedCapturedAtIso: string;
}

export interface NfcReconciliationWrite {
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly submittedBy: string;
  readonly batch: NfcBatch;
  readonly verdict: NfcBatchVerdict;
}

export interface NfcCardRevocationWrite {
  readonly intentId: string;
  readonly idempotencyKey: string;
  readonly reason: 'lost' | 'shared';
  readonly revokedBy: string;
  readonly card: NfcCard;
}

/** Same contract as TertiaryAttendanceStore: tenant + leaf + resource predicates, audit in-transaction. */
export abstract class TertiaryAttendanceEvidenceStore {
  abstract qrIssueContext(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    issuerId: string,
  ): Promise<QrIssueContext | null>;
  abstract appendQrResponse(
    scope: TertiaryAttendanceScope,
    sessionId: string,
    write: QrResponseWrite,
  ): Promise<{ signalId: string; receivedAtIso: string }>;
  abstract appendNfcReconciliation(
    scope: TertiaryAttendanceScope,
    readerId: string,
    write: NfcReconciliationWrite,
  ): Promise<{ batchId: string }>;
  abstract nfcCard(
    scope: TertiaryAttendanceScope,
    cardId: string,
  ): Promise<NfcCard | null>;
  abstract revokeNfcCard(
    scope: TertiaryAttendanceScope,
    cardId: string,
    write: NfcCardRevocationWrite,
  ): Promise<NfcCard>;
}

const disabled = (): Promise<never> =>
  Promise.reject(
    new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      'Tertiary course attendance is not enabled',
    ),
  );

export class DisabledTertiaryAttendanceEvidenceStore extends TertiaryAttendanceEvidenceStore {
  qrIssueContext(): Promise<never> {
    return disabled();
  }
  appendQrResponse(): Promise<never> {
    return disabled();
  }
  appendNfcReconciliation(): Promise<never> {
    return disabled();
  }
  nfcCard(): Promise<never> {
    return disabled();
  }
  revokeNfcCard(): Promise<never> {
    return disabled();
  }
}

export const TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER = {
  provide: TertiaryAttendanceEvidenceStore,
  useClass: DisabledTertiaryAttendanceEvidenceStore,
};

// ---- QR ----

/** Same intent => same challenge id, so a replay after response loss cannot mint a second code. */
export function qrChallengeId(
  scope: TertiaryAttendanceScope,
  sessionId: string,
  issuerId: string,
  intentId: string,
): string {
  const h = createHash('sha256')
    .update(
      `qr|${scope.tenantId}|${scope.organizationId}|${sessionId}|${issuerId}|${intentId}`,
    )
    .digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function buildQrChallenge(
  scope: TertiaryAttendanceScope,
  sessionId: string,
  issuer: EvidenceActor,
  ctx: QrIssueContext,
  intentId: string,
  nowMs: number,
): QrChallenge {
  if (ctx.challengeTtlSeconds === null || !(ctx.challengeTtlSeconds > 0)) {
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      'No approved QR challenge lifetime',
      { missing: 'qr.challengeTtl' },
    );
  }
  const issuerAuthorised =
    ctx.issuerAssigned &&
    holdsTertiaryAttendanceCapability(issuer.roles, EVIDENCE_OPS.qrIssue);
  if (!issuerAuthorised)
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
      'Issuer is not authorised',
      { reason: 'issuer_unauthorised' },
    );
  if (!ctx.sessionActive)
    throw new DomainException(
      ErrorCode.TERTIARY_ATTENDANCE_QR_REJECTED,
      'Session is not active',
      { reason: 'session_inactive' },
    );
  return {
    challengeId: qrChallengeId(scope, sessionId, issuer.actorId, intentId),
    tenantId: scope.tenantId,
    schoolId: scope.organizationId,
    sessionId,
    offeringId: ctx.offeringId,
    issuerId: issuer.actorId,
    issuerAuthorised,
    expiresAtIso: new Date(
      nowMs + ctx.challengeTtlSeconds * 1000,
    ).toISOString(),
  };
}

export const qrChallengeView = (
  c: QrChallenge,
): TertiaryAttendanceQrChallengeViewDto => ({
  challenge_id: c.challengeId,
  session_id: c.sessionId,
  offering_id: c.offeringId,
  expires_at: c.expiresAtIso,
});

export function qrResponseView(
  stored: { signalId: string; receivedAtIso: string },
  v: QrVerdict,
): TertiaryAttendanceQrResponseViewDto {
  const base = {
    signal_id: stored.signalId,
    records_presence: false as const,
    received_at: stored.receivedAtIso,
  };
  if (v.outcome === 'review') {
    return {
      ...base,
      outcome: 'review',
      code: null,
      reason: null,
      correction_preserved: v.correctionPreserved,
      risk_flag: v.risk,
    };
  }
  return {
    ...base,
    outcome: 'rejected',
    code: v.code,
    reason: v.reason,
    correction_preserved: null,
    risk_flag: null,
  };
}

export function qrResponseWrite(
  dto: {
    intent_id: string;
    challenge_id: string;
    response_nonce: string;
    claimed_captured_at: string;
  },
  learnerId: string,
  idempotencyKey: string,
  v: QrVerdict,
): QrResponseWrite {
  const review = v.outcome === 'review';
  const riskFlags: string[] = [];
  if (v.outcome === 'review' && v.risk) riskFlags.push('risk');
  if (v.outcome === 'rejected') riskFlags.push(v.reason);
  return {
    intentId: dto.intent_id,
    idempotencyKey,
    learnerId,
    challengeId: dto.challenge_id,
    responseNonce: dto.response_nonce,
    outcome: review ? 'accepted_as_evidence' : 'rejected',
    reason: v.outcome === 'rejected' ? v.reason : null,
    riskFlags,
    correctionPreserved: v.outcome === 'review' ? v.correctionPreserved : false,
    claimedCapturedAtIso: dto.claimed_captured_at,
  };
}

// ---- NFC ----

export function toNfcBatch(
  scope: TertiaryAttendanceScope,
  dto: TertiaryAttendanceNfcBatchSubmitDto,
): NfcBatch {
  return {
    readerId: dto.reader_id,
    tenantId: scope.tenantId,
    schoolId: scope.organizationId,
    sessionId: dto.session_id,
    tamperEvident: dto.tamper_evident,
    signals: dto.signals.map((s) => ({
      sequence: s.sequence,
      cardUid: s.card_uid,
      claimedPrincipalId: s.claimed_principal_id,
      sessionId: s.session_id,
      challengeId: s.challenge_id,
    })),
  };
}

export const nfcBatchView = (
  batchId: string,
  batch: NfcBatch,
  v: NfcBatchVerdict,
): TertiaryAttendanceNfcBatchViewDto => ({
  batch_id: batchId,
  reader_id: batch.readerId,
  session_id: batch.sessionId,
  code: v.code,
  signals: v.signals.map((s) => ({
    sequence: s.sequence,
    outcome: s.outcome,
    reason: s.reason,
    commits_mark: false as const,
    evidence_retained: true as const,
  })),
});

// ---- biometric ----

/** No approval source exists for any FR-009 prerequisite, so every one is unapproved. */
export const BIOMETRIC_APPROVALS_NONE: Readonly<
  Partial<Record<BiometricPrerequisite, boolean>>
> = Object.freeze({});

export function assertBiometricActivation(
  prereqs = BIOMETRIC_APPROVALS_NONE,
): void {
  const verdict = biometricActivationAllowed(prereqs);
  if (!verdict.allowed) {
    throw new DomainException(
      verdict.code ??
        ErrorCode.TERTIARY_ATTENDANCE_BIOMETRIC_PREREQUISITE_MISSING,
      `Biometric attendance is disabled; unapproved: ${verdict.missing.join(', ')}`,
      { missing: verdict.missing },
    );
  }
}
