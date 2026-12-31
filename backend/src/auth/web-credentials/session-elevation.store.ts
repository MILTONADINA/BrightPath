import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { isMissingRelationError } from '../applied-schema-fallback.helper';
import {
  revokeAllUserSessions,
  type KeptSession,
} from '../session-tracking.helper';
import {
  elevationExpiry,
  ELEVATION_WINDOW_MS,
  evaluateElevation,
  proofMethodCreatesElevation,
  releaseControlBindingRefusal,
  type ElevationDecision,
  type ElevationProofMethod,
  type ElevationPurpose,
  type ElevationRecord,
  type ElevationRequest,
  type ElevationScope,
  type ReleaseControlBinding,
} from './session-elevation.policy';

type Tx = Prisma.TransactionClient;

/**
 * Feature 42 FR-009 / US-42.4 persistence for purpose-bound elevation
 * (`session_elevations`). Every query carries tenant_id + user_id + session_id;
 * elevation is principal/session scoped, not school scoped.
 */
export class SessionElevationStore {
  constructor(
    private readonly prisma: Pick<
      PrismaService,
      '$transaction' | 'session_elevations'
    >,
  ) {}

  /**
   * Record an elevation after the caller has VERIFIED a fresh password + TOTP
   * ceremony for this exact scope and factor. Any other method is refused.
   * The previous active elevation for the same (session, purpose) is revoked
   * in the same transaction so at most one is active.
   * BFF step-up supplies its custody transaction (INV-SEC-217); do not nest
   * or commit purpose authority independently of the handle and assurance.
   *
   * ADR-007 Amendment 4 ruling R1: a PLATFORM_RELEASE_CONTROL elevation is
   * stored with the idempotency key and evidence digest of the one control
   * operation it authorizes; point 7 extends this to first-school lifecycle.
   * Other lifecycle operations and all other purposes are stored unbound.
   */
  async grant(
    scope: ElevationScope,
    purpose: ElevationPurpose,
    factor: { id: string; version: number },
    method: ElevationProofMethod,
    nowMs = Date.now(),
    binding: ReleaseControlBinding | null = null,
    transaction?: Tx,
  ): Promise<{ expiresAt: Date }> {
    if (!proofMethodCreatesElevation(method)) {
      throw new Error('Proof method cannot create server elevation');
    }
    if (releaseControlBindingRefusal(purpose, binding) !== null) {
      throw new Error('Release-control elevation binding refused');
    }
    const now = new Date(nowMs);
    const expiresAt = elevationExpiry(nowMs, purpose);
    const write = async (tx: Tx) => {
      await tx.session_elevations.updateMany({
        where: {
          tenant_id: scope.tenantId,
          user_id: scope.userId,
          session_id: scope.sessionId,
          purpose,
          revoked_at: null,
        },
        data: { revoked_at: now },
      });
      await tx.session_elevations.create({
        data: {
          tenant_id: scope.tenantId,
          user_id: scope.userId,
          session_id: scope.sessionId,
          session_generation: scope.sessionGeneration,
          purpose,
          factor_id: factor.id,
          factor_version: factor.version,
          method,
          granted_at: now,
          expires_at: expiresAt,
          bound_idempotency_key: binding?.idempotencyKey ?? null,
          bound_evidence_digest: binding?.evidenceDigest ?? null,
        },
      });
    };
    if (transaction) await write(transaction);
    else await this.prisma.$transaction(write);
    return { expiresAt };
  }

  /** Decide elevation for one purpose. A missing table is "no elevation". */
  async decide(
    request: ElevationRequest,
    nowMs = Date.now(),
    db: Pick<Tx, 'session_elevations'> = this.prisma,
  ): Promise<ElevationDecision> {
    let row: {
      tenant_id: string | null;
      user_id: string;
      session_id: string;
      session_generation: number;
      purpose: string;
      factor_id: string;
      factor_version: number;
      granted_at: Date;
      expires_at: Date;
      revoked_at: Date | null;
    } | null;
    try {
      row = await db.session_elevations.findFirst({
        where: {
          tenant_id: request.tenantId,
          user_id: request.userId,
          session_id: request.sessionId,
          purpose: request.purpose,
          // Operation-bound proofs satisfy no purpose-only lifecycle or role grant.
          ...(request.purpose === 'PLATFORM_TENANT_LIFECYCLE' ||
          request.purpose === 'PLATFORM_ROLE_GRANT'
            ? { bound_idempotency_key: null, bound_evidence_digest: null }
            : {}),
          // A consumed release-control elevation is always revoked too
          // (CHECK session_elevations_consumed_is_revoked), so it is never read.
          revoked_at: null,
        },
        orderBy: { granted_at: 'desc' },
      });
    } catch (error) {
      if (isMissingRelationError(error))
        return { elevated: false, reason: 'NONE' };
      throw error;
    }
    const record: ElevationRecord | null = row
      ? {
          tenantId: row.tenant_id,
          userId: row.user_id,
          sessionId: row.session_id,
          sessionGeneration: row.session_generation,
          purpose: row.purpose,
          factorId: row.factor_id,
          factorVersion: row.factor_version,
          grantedAt: row.granted_at,
          expiresAt: row.expires_at,
          revokedAt: row.revoked_at,
        }
      : null;
    return evaluateElevation(record, request, nowMs);
  }

  /** INV-SEC-268: atomic single-use invitation binding, before issuing effects. */
  async consumeInvitation(
    request: ElevationRequest,
    binding: ReleaseControlBinding,
    nowMs = Date.now(),
  ): Promise<boolean> {
    if (
      request.tenantId !== null ||
      request.purpose !== 'PLATFORM_ROLE_GRANT' ||
      !request.currentFactor ||
      releaseControlBindingRefusal(request.purpose, binding) !== null
    )
      return false;
    const now = new Date(nowMs);
    const { count } = await this.prisma.session_elevations.updateMany({
      where: {
        tenant_id: null,
        user_id: request.userId,
        session_id: request.sessionId,
        session_generation: request.sessionGeneration,
        purpose: request.purpose,
        factor_id: request.currentFactor.id,
        factor_version: request.currentFactor.version,
        bound_idempotency_key: binding.idempotencyKey,
        bound_evidence_digest: binding.evidenceDigest,
        revoked_at: null,
        consumed_at: null,
        granted_at: { lte: now, gt: new Date(nowMs - ELEVATION_WINDOW_MS) },
        expires_at: { gt: now },
      },
      data: { consumed_at: now, revoked_at: now },
    });
    return count === 1;
  }

  /** Session rotation ends every elevation of that exact session. */
  async endForSessionRotation(
    scope: Omit<ElevationScope, 'sessionGeneration'>,
    nowMs = Date.now(),
  ) {
    return this.prisma.session_elevations.updateMany({
      where: {
        tenant_id: scope.tenantId,
        user_id: scope.userId,
        session_id: scope.sessionId,
        revoked_at: null,
      },
      data: { revoked_at: new Date(nowMs) },
    });
  }

  /**
   * FR-010 / US-42.4: factor removal or replacement ends every elevation AND
   * every session (device and, through revokeAllUserSessions, BFF) of the
   * principal in one transaction.
   */
  async endAssuranceOnFactorChange(
    principal: { tenantId: string | null; userId: string },
    nowMs = Date.now(),
    keep: KeptSession | null = null,
  ): Promise<void> {
    const now = new Date(nowMs);
    await this.prisma.$transaction(async (tx: Tx) => {
      await tx.session_elevations.updateMany({
        where: {
          tenant_id: principal.tenantId,
          user_id: principal.userId,
          revoked_at: null,
        },
        data: { revoked_at: now },
      });
      await revokeAllUserSessions(tx, principal.userId, {
        tenantId: principal.tenantId ?? undefined,
        now,
        transactionClient: true,
        custodyActor: 'SERVER_POLICY',
        keep,
      });
    });
  }
}
