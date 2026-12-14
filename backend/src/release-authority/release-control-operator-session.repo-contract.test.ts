/**
 * ADR-007 Amendment 4 with rulings R1 and R2 (CTO-RELEASE-CONTROL-RUNTIME-002)
 * against PostgreSQL (PGlite) holding the repository's own migrations for
 * session_elevations, the release-owner role and the platform-grant
 * revocation guard (identity tables are modelled:
 * testing/release-control-runtime.pglite.sql).
 *
 * R1 / D3: the operator-session source answers only for the server-side web
 * session of a live platform operator holding a live release-owner grant and
 * an unspent PLATFORM_RELEASE_CONTROL step-up; it reports the key and digest
 * bound in the step-up; the step-up is spent once.
 * R2: a different live release owner revokes; revocation is permanent;
 * reissuing the operator grant never revives ownership; self and last-owner
 * revocations are refused (application and database).
 */
import { randomUUID } from 'node:crypto';
import { bootstrapFirstPlatformOperator } from '../auth/role-grants/platform-operator-bootstrap.helper';
import {
  issueReleaseOwnerGrant,
  releaseOwnerActBinding,
  releaseOwnerGrantData,
  revokeReleaseOwnerGrant,
  type ReleaseControlStepUpSpend,
} from '../auth/role-grants/release-owner-grant.helper';
import { liveReleaseOwnerGrantRead } from '../auth/role-grants/role-grant.resolver';
import { consumeReleaseControlElevation } from '../auth/web-credentials/release-control-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import type { ElevationPurpose } from '../auth/web-credentials/session-elevation.policy';
import { ReleaseControlOperatorSessionSource } from './release-authority-operator-session.source';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './testing/release-authority-pglite.fixtures';

jest.setTimeout(60_000);

const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;
const HOUR = 3_600_000;

describe('release-control operator session and release ownership (PGlite)', () => {
  let db: ReleaseAuthorityDb;
  let now = Date.UTC(2026, 11, 8, 18);
  const clock = () => now;

  beforeAll(async () => {
    db = await startReleaseAuthorityDb('release-control');
  });
  afterAll(async () => {
    await db?.stop();
  });

  const p = () => db.prisma;

  async function person(): Promise<string> {
    const id = randomUUID();
    await p().$executeRawUnsafe(
      `INSERT INTO auth.users (id) VALUES ('${id}');
       INSERT INTO public.profiles (id, status, email) VALUES ('${id}', 'active', '${id}@example.test');
       INSERT INTO public.bff_session_principals (user_id, epoch) VALUES ('${id}', 0);`,
    );
    await p().mfa_factor_bindings.create({
      data: {
        user_id: id,
        provider_factor_id: `pf-${id}`,
        status: 'ACTIVE',
        factor_version: 1,
        enrolment_session_id: randomUUID(),
        enrolment_generation: 0,
        enrolment_handle_digest: 'd',
        pending_expires_at: new Date(now + HOUR),
        activated_at: new Date(now - HOUR),
      },
    });
    return id;
  }

  async function webSession(
    userId: string,
    over: { tenant_id?: string | null; state?: string } = {},
  ): Promise<string> {
    const id = randomUUID();
    await p().bff_sessions.create({
      data: {
        id,
        user_id: userId,
        scope: 'identity',
        tenant_id: over.tenant_id ?? null,
        principal_epoch: 0,
        handle_hash: `h-${id}`,
        generation: 3,
        state: over.state ?? 'ACTIVE',
        idle_expires_at: new Date(now + HOUR),
        absolute_expires_at: new Date(now + 8 * HOUR),
      },
    });
    return id;
  }

  async function operatorGrant(userId: string, from: number): Promise<string> {
    const row = await p().access_grants.create({
      data: {
        tenant_id: null,
        scope_kind: 'PLATFORM',
        organization_id: null,
        principal_id: userId,
        role: 'platform_operator',
        operations: ['platform.tenant.provision'],
        mfa_condition: 'REQUIRED',
        effective_from: new Date(from),
        status: 'ACTIVE',
        granted_by: '00000000-0000-0000-0000-000000000000',
        intent_id: randomUUID(),
        request_digest: 'x'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
      select: { id: true },
    });
    return row.id;
  }

  async function stepUp(
    userId: string,
    sessionId: string,
    binding = { idempotencyKey: KEY, evidenceDigest: DIGEST },
    purpose: ElevationPurpose = 'PLATFORM_RELEASE_CONTROL',
    generation = 3,
  ) {
    await new SessionElevationStore(p()).grant(
      { tenantId: null, userId, sessionId, sessionGeneration: generation },
      purpose,
      { id: `pf-${userId}`, version: 1 },
      'PASSWORD_TOTP',
      now,
      purpose === 'PLATFORM_RELEASE_CONTROL' ? binding : null,
    );
  }

  let bootstrapped = false;
  /**
   * The first owner comes from the real first-operator bootstrap (operator +
   * release owner in one transaction). The bootstrap is one-shot, so later
   * scenarios write the same two rows (releaseOwnerGrantData) directly.
   */
  async function bootstrapOwner(): Promise<string> {
    const id = await person();
    if (!bootstrapped) {
      bootstrapped = true;
      const out = await bootstrapFirstPlatformOperator(p(), {
        principalId: id,
        reason: 'first operator',
        now: new Date(now - HOUR),
      });
      expect(out.ok).toBe(true);
      return id;
    }
    await operatorGrant(id, now - HOUR);
    await p().access_grants.create({
      data: releaseOwnerGrantData({
        principalId: id,
        grantedBy: '00000000-0000-0000-0000-000000000000',
        intentId: randomUUID(),
        digest: 'o'.repeat(64),
        now: new Date(now - HOUR),
      }),
    });
    return id;
  }

  const source = () => new ReleaseControlOperatorSessionSource(p(), clock);

  it('boots the release-control schema with refresh-family defaults usable by Prisma', async () => {
    const userId = await person();
    const sid = await webSession(userId);
    const session = await p().bff_sessions.findUniqueOrThrow({
      where: { id: sid },
    });
    expect(session.user_id).toBe(userId);
    expect(session.state).toBe('ACTIVE');
    expect(session.consumed_refresh_hashes).toEqual([]);
    expect(session.consumed_refresh_count).toBe(0);
  });

  describe('D3 / R1: the operator-session source', () => {
    it.each([
      'owner-expiry',
      'operator-expiry',
      'generation',
      'factor-version',
      'factor-identity',
      'factor-replaced',
    ])(
      'refuses spending after %s in the spending transaction',
      async (change) => {
        const owner = await bootstrapOwner();
        const sid = await webSession(owner);
        await stepUp(owner, sid);
        const s = source();
        await expect(s.resolve(sid)).resolves.not.toBeNull();
        await p().$transaction(async (tx) => {
          if (change === 'owner-expiry' || change === 'operator-expiry')
            await tx.access_grants.updateMany({
              where: {
                principal_id: owner,
                role:
                  change === 'owner-expiry'
                    ? 'platform_release_owner'
                    : 'platform_operator',
              },
              data: { effective_to: new Date(now) },
            });
          if (change === 'generation')
            await tx.bff_sessions.update({
              where: { id: sid },
              data: { generation: 4 },
            });
          if (change.startsWith('factor-'))
            await tx.mfa_factor_bindings.updateMany({
              where: { user_id: owner },
              data:
                change === 'factor-version'
                  ? { factor_version: 2 }
                  : change === 'factor-identity'
                    ? { provider_factor_id: `replacement-${owner}` }
                    : { status: 'REPLACED' },
            });
          await expect(
            s.consume(
              sid,
              { idempotency_key: KEY, evidence_digest: DIGEST },
              tx,
            ),
          ).resolves.toBe(false);
          const elevation = await tx.session_elevations.findFirstOrThrow({
            where: { session_id: sid },
          });
          expect(elevation.consumed_at).toBeNull();
          expect(elevation.revoked_at).toBeNull();
        });
        await expect(s.resolve(sid)).resolves.toBeNull();
        await expect(
          s.consume(sid, { idempotency_key: KEY, evidence_digest: DIGEST }),
        ).resolves.toBe(false);
      },
    );

    it('answers the bound key and digest for a live operator + release owner with an unspent step-up', async () => {
      const owner = await bootstrapOwner();
      const sid = await webSession(owner);
      await stepUp(owner, sid);
      await expect(source().resolve(sid)).resolves.toEqual({
        principal: owner,
        owner: true,
        platform_operator: true,
        mfa_stepped_up: true,
        channel: 'BFF',
        csrf_verified: true,
        rate_limit_allowed: true,
        idempotency_key: KEY,
        evidence_digest: DIGEST,
      });
    });

    it.each([
      ['a tenant web session', 'tenant'],
      ['a revoked web session', 'revoked'],
      ['a stale principal epoch', 'epoch'],
      ['no step-up', 'none'],
      ['a PLATFORM_ROLE_GRANT step-up (wrong purpose)', 'purpose'],
      ['an expired step-up (5 minutes)', 'expired'],
      ['a rotated session generation', 'generation'],
      ['a replaced factor', 'factor'],
      ['an unknown or non-uuid reference', 'reference'],
    ])('answers nothing for %s', async (_label, kind) => {
      const owner = await bootstrapOwner();
      const tenant = randomUUID();
      const sid = await webSession(owner, {
        tenant_id: kind === 'tenant' ? tenant : null,
        state: kind === 'revoked' ? 'REVOKED' : 'ACTIVE',
      });
      if (kind === 'purpose')
        await stepUp(owner, sid, undefined, 'PLATFORM_ROLE_GRANT');
      else if (kind === 'generation')
        await stepUp(owner, sid, undefined, undefined, 2);
      else if (kind !== 'none' && kind !== 'tenant') await stepUp(owner, sid);
      if (kind === 'epoch')
        await p().bff_session_principals.update({
          where: { user_id: owner },
          data: { epoch: 1 },
        });
      if (kind === 'factor')
        await p().mfa_factor_bindings.updateMany({
          where: { user_id: owner },
          data: { factor_version: 2 },
        });
      const at = kind === 'expired' ? now + 5 * 60_000 : now;
      const s = new ReleaseControlOperatorSessionSource(p(), () => at);
      await expect(
        s.resolve(kind === 'reference' ? 'not-a-session' : sid),
      ).resolves.toBeNull();
      if (kind === 'reference')
        await expect(s.resolve(randomUUID())).resolves.toBeNull();
    });

    it('answers nothing for an operator without a release-owner grant', async () => {
      await bootstrapOwner();
      const operator = await person();
      await operatorGrant(operator, now - HOUR);
      const sid = await webSession(operator);
      // The step-up ceremony refuses a non-owner; a row written anyway is ignored.
      await stepUp(operator, sid);
      await expect(source().resolve(sid)).resolves.toBeNull();
    });

    it('spends the step-up once, only for the bound operation, in the caller transaction', async () => {
      const owner = await bootstrapOwner();
      const sid = await webSession(owner);
      await stepUp(owner, sid);
      const s = source();
      const other = {
        idempotency_key: `sha256:${'c'.repeat(64)}`,
        evidence_digest: DIGEST,
      };
      await expect(s.consume(sid, other)).resolves.toBe(false);
      await expect(
        s.consume(sid, {
          idempotency_key: KEY,
          evidence_digest: `sha256:${'d'.repeat(64)}`,
        }),
      ).resolves.toBe(false);
      // A rolled-back operation leaves the step-up unspent.
      await expect(
        p().$transaction(async (tx) => {
          expect(
            await s.consume(
              sid,
              { idempotency_key: KEY, evidence_digest: DIGEST },
              tx,
            ),
          ).toBe(true);
          throw new Error('operation failed after the spend');
        }),
      ).rejects.toThrow('operation failed');
      await expect(s.resolve(sid)).resolves.not.toBeNull();
      await expect(
        p().$transaction((tx) =>
          s.consume(sid, { idempotency_key: KEY, evidence_digest: DIGEST }, tx),
        ),
      ).resolves.toBe(true);
      // Replay: the consumed elevation is never found again.
      await expect(
        s.consume(sid, { idempotency_key: KEY, evidence_digest: DIGEST }),
      ).resolves.toBe(false);
      await expect(s.resolve(sid)).resolves.toBeNull();
      const row = await p().session_elevations.findFirst({
        where: { session_id: sid },
      });
      expect(row?.consumed_at).not.toBeNull();
      expect(row?.revoked_at).not.toBeNull();
    });

    it('two concurrent operations on one step-up: exactly one spends it', async () => {
      const owner = await bootstrapOwner();
      const sid = await webSession(owner);
      await stepUp(owner, sid);
      const s = source();
      const results = await Promise.all(
        [1, 2].map(() =>
          p().$transaction((tx) =>
            s.consume(
              sid,
              { idempotency_key: KEY, evidence_digest: DIGEST },
              tx,
            ),
          ),
        ),
      );
      expect(results.filter(Boolean)).toHaveLength(1);
    });
    // The database rules (immutable binding, final spend, purpose/binding
    // CHECK, revocation guard) are proved on PGlite directly in
    // supabase/migrations/tests/adr007_amendment4_release_control_storage.test.mjs.
  });

  describe('R2: release ownership is revocable and is never revived by accident', () => {
    /** The revoker's step-up bound to exactly this act, spent like the real ceremony's. */
    function spendFor(userId: string, sid: string): ReleaseControlStepUpSpend {
      return (tx, binding) =>
        consumeReleaseControlElevation(
          tx,
          { userId, sessionId: sid, ...binding },
          new Date(now),
        );
    }
    async function ownerWithSession(issuer?: { id: string; sid: string }) {
      if (!issuer) {
        const id = await bootstrapOwner();
        return { id, sid: await webSession(id) };
      }
      const id = await person();
      await operatorGrant(id, now - HOUR);
      const intentId = randomUUID();
      await stepUp(
        issuer.id,
        issuer.sid,
        releaseOwnerActBinding('issue', {
          actorId: issuer.id,
          subject: id,
          reason: 'second owner',
          intentId,
        }),
      );
      const issued = await issueReleaseOwnerGrant(
        p(),
        {
          issuerId: issuer.id,
          principalId: id,
          reason: 'second owner',
          intentId,
          now: new Date(now - 1),
        },
        spendFor(issuer.id, issuer.sid),
      );
      expect(issued.ok).toBe(true);
      return { id, sid: await webSession(id) };
    }
    async function ownerGrantOf(id: string): Promise<string> {
      const g = await p().access_grants.findFirstOrThrow({
        where: { principal_id: id, role: 'platform_release_owner' },
      });
      return g.id;
    }
    async function revoke(
      revoker: { id: string; sid: string },
      grantId: string,
      bind = true,
    ) {
      const intentId = randomUUID();
      if (bind)
        await stepUp(
          revoker.id,
          revoker.sid,
          releaseOwnerActBinding('revoke', {
            actorId: revoker.id,
            subject: grantId,
            reason: 'compromised',
            intentId,
          }),
        );
      return revokeReleaseOwnerGrant(
        p(),
        {
          revokerId: revoker.id,
          grantId,
          reason: 'compromised',
          intentId,
          now: new Date(now),
        },
        spendFor(revoker.id, revoker.sid),
      );
    }
    const isOwner = async (id: string) =>
      (
        await liveReleaseOwnerGrantRead(p(), {
          principalId: id,
          now: new Date(now),
        })
      ).rows.length > 0;

    it('a different live release owner revokes; the revocation is audited and permanent', async () => {
      const a = await ownerWithSession();
      const b = await ownerWithSession(a);
      expect(await isOwner(b.id)).toBe(true);
      const out = await revoke(a, await ownerGrantOf(b.id));
      expect(out).toMatchObject({ ok: true, replayed: false });
      expect(await isOwner(b.id)).toBe(false);
      const audit = await p().control_plane_audit_facts.findFirst({
        where: { action: 'access.release_owner_grant.revoked', actor_id: a.id },
      });
      expect(audit?.outcome_code).toBe('REVOKED');
      // Reissuing B's operator grant never revives the revoked ownership.
      await operatorGrant(b.id, now + 1);
      now += 2;
      expect(await isOwner(b.id)).toBe(false);
      // The revoked owner is refused as a revoker.
      await expect(revoke(b, await ownerGrantOf(a.id))).resolves.toEqual({
        ok: false,
        reason: 'STEP_UP_REQUIRED',
      });
      expect(await isOwner(a.id)).toBe(true);
    });

    it('revoking the operator grant ends ownership; a reissued operator grant does not restore it', async () => {
      const a = await ownerWithSession();
      const b = await ownerWithSession(a);
      const anchor = await p().access_grants.findFirstOrThrow({
        where: { principal_id: b.id, role: 'platform_operator' },
      });
      await p().platform_grant_revocations.create({
        data: {
          grant_id: anchor.id,
          revoked_by: a.id,
          revoked_at: new Date(now),
          intent_id: randomUUID(),
          request_digest: 'r'.repeat(64),
        },
      });
      expect(await isOwner(b.id)).toBe(false);
      await operatorGrant(b.id, now + 1);
      now += 2;
      expect(await isOwner(b.id)).toBe(false);
      await expect(source().resolve(b.sid)).resolves.toBeNull();
    });

    it('self-revocation and the last-owner revocation are refused (the database guard: storage test)', async () => {
      const a = await ownerWithSession();
      const grant = await ownerGrantOf(a.id);
      await expect(revoke(a, grant)).resolves.toEqual({
        ok: false,
        reason: 'SELF_REVOCATION_REFUSED',
      });
      const op = await person();
      await operatorGrant(op, now - HOUR);
      const opSession = { id: op, sid: await webSession(op) };
      await expect(revoke(opSession, grant)).resolves.toEqual({
        ok: false,
        reason: 'STEP_UP_REQUIRED',
      });
      expect(await isOwner(a.id)).toBe(true);
    });

    it('no step-up bound to this revocation: refused and nothing written', async () => {
      const a = await ownerWithSession();
      const b = await ownerWithSession(a);
      const before = await p().platform_grant_revocations.count();
      await expect(revoke(a, await ownerGrantOf(b.id), false)).resolves.toEqual(
        {
          ok: false,
          reason: 'STEP_UP_REQUIRED',
        },
      );
      expect(await p().platform_grant_revocations.count()).toBe(before);
      expect(await isOwner(b.id)).toBe(true);
    });

    it('two owners revoking each other: exactly one succeeds and one owner remains', async () => {
      const a = await ownerWithSession();
      const b = await ownerWithSession(a);
      const [ga, gb] = [await ownerGrantOf(a.id), await ownerGrantOf(b.id)];
      const results = await Promise.all([revoke(a, gb), revoke(b, ga)]);
      expect(results.filter((r) => r.ok)).toHaveLength(1);
      expect((await isOwner(a.id)) !== (await isOwner(b.id))).toBe(true);
    });
  });
});
