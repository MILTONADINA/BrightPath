import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { MfaBindingStore } from '../auth/web-ceremonies/mfa-binding.store';
import { consumeReleaseControlElevation } from '../auth/web-credentials/release-control-elevation.helper';
import {
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  evaluateElevation,
} from '../auth/web-credentials/session-elevation.policy';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
  type RoleGrantClient,
} from '../auth/role-grants/role-grant.resolver';
import type {
  ControlOperationBinding,
  OperatorSessionSource,
} from './release-authority-operator-session.adapter';

/**
 * ADR-007 Amendment 4 OD-RUNTIME-1/2 with ruling R1
 * (CTO-RELEASE-CONTROL-RUNTIME-002): the ONE operator-session source of the
 * release-control plane (D-CP-2).
 *
 * The reference is the server-side web (BFF) session id the BFF intake
 * attached to the principal it authenticated on this request
 * (release-authority-control.transport.helper.ts `operatorSession`); a bearer
 * principal has none. From it, and from server-side rows only, this source
 * answers a session when ALL hold, each re-read now:
 *   - the web session is ACTIVE, unexpired, of the principal's current epoch
 *     and tenant-less (a platform principal);
 *   - the principal holds a live platform-operator grant AND a live
 *     release-owner grant (grant store; never a role label);
 *   - the session holds an unconsumed, unrevoked PLATFORM_RELEASE_CONTROL
 *     elevation for its current generation and a current factor, inside the
 *     5-minute window.
 * The idempotency key and the evidence digest it reports are the ones the
 * operator bound in that step-up (the elevation row). NOTHING is read from
 * the control request: the control service compares them with the request.
 *
 * `csrf_verified` and `rate_limit_allowed` are true because a reference only
 * exists for a principal the BFF intake admitted on this request, after its
 * HTTP policy (origin and CSRF on unsafe methods) and the route throttle; the
 * HTTP proof covers both (release-control-runtime.http.spec.ts).
 */
type SourceDb = RoleGrantClient &
  Pick<
    PrismaService,
    | 'bff_sessions'
    | 'session_elevations'
    | 'mfa_factor_bindings'
    | '$transaction'
  >;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ReleaseControlOperatorSessionSource implements OperatorSessionSource {
  private readonly bindings: MfaBindingStore;

  constructor(
    private readonly db: SourceDb,
    private readonly now: () => number = Date.now,
  ) {
    this.bindings = new MfaBindingStore(db);
  }

  /** The live platform principal of this web session, or null. */
  private async principal(
    client: Pick<Prisma.TransactionClient, 'bff_sessions'>,
    reference: string,
    now: Date,
  ): Promise<{ userId: string; generation: number } | null> {
    if (typeof reference !== 'string' || !UUID.test(reference)) return null;
    const row = await client.bff_sessions.findUnique({
      where: { id: reference, tenant_id: null },
      select: {
        user_id: true,
        tenant_id: true,
        generation: true,
        state: true,
        principal_epoch: true,
        idle_expires_at: true,
        absolute_expires_at: true,
        principal: { select: { epoch: true } },
      },
    });
    if (
      !row ||
      row.state !== 'ACTIVE' ||
      row.tenant_id !== null ||
      !row.principal ||
      row.principal.epoch !== row.principal_epoch ||
      !(row.idle_expires_at > now) ||
      !(row.absolute_expires_at > now)
    )
      return null;
    return { userId: row.user_id, generation: row.generation };
  }

  private async releaseOwner(userId: string, now: Date): Promise<boolean> {
    const operator = await platformOperatorAuthorityRead(this.db, {
      principalId: userId,
      now,
    });
    if (!operator.complete || operator.rows.length === 0) return false;
    const owner = await liveReleaseOwnerGrantRead(this.db, {
      principalId: userId,
      now,
    });
    return owner.complete && owner.rows.length > 0;
  }

  async resolve(reference: string): Promise<unknown> {
    const nowMs = this.now();
    const now = new Date(nowMs);
    const session = await this.principal(this.db, reference, now);
    if (!session || !(await this.releaseOwner(session.userId, now)))
      return null;
    const row = await this.db.session_elevations.findFirst({
      where: {
        tenant_id: null,
        user_id: session.userId,
        session_id: reference,
        purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
        revoked_at: null,
        consumed_at: null,
      },
      orderBy: { granted_at: 'desc' },
    });
    if (!row || !row.bound_idempotency_key || !row.bound_evidence_digest)
      return null;
    const record = {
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
    };
    const factors = await this.bindings.active(session.userId);
    const elevated = factors.some(
      (factor) =>
        evaluateElevation(
          record,
          {
            tenantId: null,
            userId: session.userId,
            sessionId: reference,
            sessionGeneration: session.generation,
            purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
            currentFactor: {
              id: factor.providerFactorId,
              version: factor.factorVersion,
            },
          },
          nowMs,
        ).elevated,
    );
    if (!elevated) return null;
    return {
      principal: session.userId,
      owner: true,
      platform_operator: true,
      mfa_stepped_up: true,
      channel: 'BFF',
      csrf_verified: true,
      rate_limit_allowed: true,
      idempotency_key: row.bound_idempotency_key,
      evidence_digest: row.bound_evidence_digest,
    };
  }

  async consume(
    reference: string,
    binding: ControlOperationBinding,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const spend = async (client: Prisma.TransactionClient) => {
      const now = new Date(this.now());
      const session = await this.principal(client, reference, now);
      if (!session) return false;
      // The helper revalidates live grants, session generation and active
      // factor identity/version using this same spending transaction.
      return consumeReleaseControlElevation(
        client,
        {
          userId: session.userId,
          sessionId: reference,
          idempotencyKey: binding.idempotency_key,
          evidenceDigest: binding.evidence_digest,
        },
        now,
      );
    };
    return tx ? spend(tx) : this.db.$transaction(spend);
  }
}
