import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { attachSnapshot } from './authorization-snapshot.helper';
import {
  MemoryCeremonyStore,
  SandboxProvider,
  SECRET_CANARY,
} from './auth-ceremonies.fixtures.spec-helper';
import { MfaCeremonyService } from './mfa-ceremony.service';
import { elevationSessionOf } from './mfa-elevation.helper';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';

// FR-004 (BP-IDENTITY-MFA-001, BP-BLUEPRINT-0148/0150): a provider-verified
// TOTP challenge elevates exactly the caller's current provider session, in
// the same transaction as its audit event; replay and stale sessions are
// denied; factor removal/replacement and bff_revoke_all drop aal2; no
// BrightPath factor secret (user_mfa) or legacy device_info proof is read.
// Written for the integrator; not run in this delivery.

const USER = '00000000-0000-4000-8000-0000000000a4';
const OTHER = '00000000-0000-4000-8000-0000000000b4';

type Sql = { sql?: string; strings?: string[]; values?: unknown[] };
interface Row {
  subject: string;
  session: string;
  factor: string;
  epoch: number;
  at: number;
  revoked: boolean;
}

/** In-memory twin of auth_mfa_elevations + bff_session_principals with the SQL CAS semantics. */
class ElevationDb {
  epochs = new Map<string, number>();
  rows: Row[] = [];
  queries: string[] = [];
  tick = 1_000;

  private epochOf(user: string): number {
    if (!this.epochs.has(user)) this.epochs.set(user, 0);
    return this.epochs.get(user) as number;
  }

  $queryRaw = async (q: Sql): Promise<unknown[]> => {
    const text = q.sql ?? (q.strings ?? []).join('?');
    const v = (q.values ?? []) as string[];
    this.queries.push(text);
    if (text.includes('auth_mfa_elevate(')) {
      const [user, session, factor] = v;
      const epoch = this.epochOf(user);
      for (const r of this.rows) {
        if (
          r.subject === user &&
          r.session === session &&
          !r.revoked &&
          r.epoch !== epoch
        )
          r.revoked = true;
      }
      if (
        this.rows.some(
          (r) => r.subject === user && r.session === session && !r.revoked,
        )
      )
        return [{ ok: false }];
      this.rows.push({
        subject: user,
        session,
        factor,
        epoch,
        at: (this.tick += 1),
        revoked: false,
      });
      return [{ ok: true }];
    }
    if (text.includes('auth_mfa_drop_elevations(')) {
      let n = 0;
      for (const r of this.rows)
        if (r.subject === v[0] && !r.revoked) {
          r.revoked = true;
          n += 1;
        }
      return [{ dropped: n }];
    }
    if (text.includes('bff_revoke_all(')) {
      const next = this.epochOf(v[0]) + 1;
      this.epochs.set(v[0], next);
      return [{ epoch: next }];
    }
    if (text.includes('FROM public.auth_mfa_elevations')) {
      const [user, session] = v;
      const live = this.rows
        .filter(
          (r) =>
            r.subject === user &&
            r.session === session &&
            !r.revoked &&
            r.epoch === this.epochOf(user),
        )
        .sort((a, b) => b.at - a.at);
      return live
        .slice(0, 1)
        .map((r) => ({
          factor_id: r.factor,
          elevated_at: new Date(r.at),
          principal_epoch: r.epoch,
        }));
    }
    return [];
  };

  /** Rolls the twin back when the callback throws, like a real transaction. */
  $transaction = async <T>(fn: (tx: ElevationDb) => Promise<T>): Promise<T> => {
    const saved = {
      rows: this.rows.map((r) => ({ ...r })),
      epochs: new Map(this.epochs),
    };
    try {
      return await fn(this);
    } catch (error) {
      this.rows = saved.rows;
      this.epochs = saved.epochs;
      throw error;
    }
  };

  /** Any access to a legacy BrightPath factor store fails the test. */
  get user_mfa(): never {
    throw new Error('user_mfa must never be read');
  }
}

function setup() {
  const db = new ElevationDb();
  const store = new MemoryCeremonyStore();
  const provider = new SandboxProvider();
  const svc = new MfaCeremonyService(
    db as unknown as PrismaService,
    store.asStore(),
    provider,
  );
  const aal = (session: string | null, user = USER) =>
    loadSessionElevation(db as unknown as PrismaService, user, session);
  return { db, store, provider, svc, aal };
}

async function enrolVerified(
  t: ReturnType<typeof setup>,
  name: string,
  code: string,
  session: string,
) {
  const { factor_id } = await t.svc.enrol(USER, 'totp', name);
  await t.svc.challenge(USER, factor_id, code, session);
  return factor_id;
}

function requestWith(snapshot: Partial<RequestAuthorizationSnapshot> | null) {
  const req = { user: { sub: USER } };
  if (snapshot) {
    attachSnapshot(req, {
      kind: 'request',
      subjectId: USER,
      sessionId: 'sess-A',
      profile: {
        found: true,
        status: 'active',
        tenantId: null,
        organizationId: null,
        mustChangePassword: false,
        updatedAtMs: null,
      },
      tenantState: null,
      sessionRevoked: false,
      ...snapshot,
    } as unknown as RequestAuthorizationSnapshot);
  }
  return req;
}

describe('FR-004 provider challenge elevates exactly one session', () => {
  it('elevates the caller session only, bound to subject, session and factor, with one audit event', async () => {
    const t = setup();
    const factor = await enrolVerified(t, 'phone', '123456', 'sess-A');
    await expect(t.aal('sess-A')).resolves.toMatchObject({ factorId: factor });
    await expect(t.aal('sess-B')).resolves.toBeNull();
    await expect(t.aal('sess-A', OTHER)).resolves.toBeNull();
    expect(t.db.rows.filter((r) => !r.revoked)).toHaveLength(1);
    expect(
      t.store.events.filter((e) => e.kind === 'mfa.verified'),
    ).toHaveLength(1);
  });

  it('a racing duplicate verification creates no second elevation and never extends the first', async () => {
    const t = setup();
    const a = await t.svc.enrol(USER, 'totp', 'a');
    await Promise.all([
      t.svc.challenge(USER, a.factor_id, '111111', 'sess-A'),
      t.svc.challenge(USER, a.factor_id, '222222', 'sess-A'),
    ]);
    const live = t.db.rows.filter((r) => !r.revoked);
    expect(live).toHaveLength(1);
    expect(t.store.events.map((e) => e.kind).sort()).toEqual([
      'mfa.enrol_started',
      'mfa.verified',
      'mfa.verified.session_already_elevated',
    ]);
  });

  it('a replayed (provider-rejected) code is refused and elevates nothing', async () => {
    const t = setup();
    const a = await t.svc.enrol(USER, 'totp', 'a');
    t.provider.verifyOutcome = 'rejected';
    await expect(
      t.svc.challenge(USER, a.factor_id, '123456', 'sess-A'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_REFUSED },
    });
    expect(t.db.rows).toHaveLength(0);
    await expect(t.aal('sess-A')).resolves.toBeNull();
  });

  it.each([null, undefined, ''])(
    'a request without a live session (%p) is denied before the provider is called',
    async (sid) => {
      const t = setup();
      const a = await t.svc.enrol(USER, 'totp', 'a');
      const verify = jest.spyOn(t.provider, 'verifyTotp');
      await expect(
        t.svc.challenge(USER, a.factor_id, '123456', sid as string | null),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.AUTH_SESSION_EXPIRED },
      });
      expect(verify).not.toHaveBeenCalled();
      expect(t.db.rows).toHaveLength(0);
    },
  );

  it('an audit failure rolls the elevation back (no assurance without audit)', async () => {
    const t = setup();
    const a = await t.svc.enrol(USER, 'totp', 'a');
    t.store.event = async () => {
      throw new Error('audit down');
    };
    await expect(
      t.svc.challenge(USER, a.factor_id, '123456', 'sess-A'),
    ).rejects.toThrow();
    expect(t.db.rows).toHaveLength(0);
  });
});

describe('FR-004 stale or foreign sessions never reach the provider', () => {
  it('returns the live provider session id of the request snapshot', () => {
    expect(elevationSessionOf(requestWith({}), USER)).toBe('sess-A');
  });

  it.each([
    ['revoked session', { sessionRevoked: true }],
    ['no session id', { sessionId: null }],
    ['another subject', { subjectId: OTHER }],
    [
      'disabled principal',
      {
        profile: {
          found: true,
          status: 'suspended',
          tenantId: null,
          organizationId: null,
          mustChangePassword: false,
          updatedAtMs: null,
        },
      },
    ],
    ['malformed session id', { sessionId: 'x'.repeat(200) }],
  ])('denies a %s with AUTH.SESSION.EXPIRED', (_label, over) => {
    expect(() =>
      elevationSessionOf(
        requestWith(over as Partial<RequestAuthorizationSnapshot>),
        USER,
      ),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: ErrorCode.AUTH_SESSION_EXPIRED,
        }),
      }),
    );
  });

  it('fails closed (unavailable) when the request has no snapshot', () => {
    expect(() => elevationSessionOf(requestWith(null), USER)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
        }),
      }),
    );
  });
});

describe('FR-004 removal, replacement and revoke-all drop aal2', () => {
  it('removing a factor revokes every elevation of the subject in the revoke-all transaction', async () => {
    const t = setup();
    const a = await enrolVerified(t, 'a', '111111', 'sess-A');
    await enrolVerified(t, 'b', '222222', 'sess-B');
    await expect(t.aal('sess-A')).resolves.not.toBeNull();
    await t.svc.remove(USER, a);
    await expect(t.aal('sess-A')).resolves.toBeNull();
    await expect(t.aal('sess-B')).resolves.toBeNull();
    const order = t.db.queries.filter((q) =>
      /bff_revoke_all|auth_mfa_drop_elevations/.test(q),
    );
    expect(order).toHaveLength(2);
  });

  it('replacing a factor drops aal2 on every session', async () => {
    const t = setup();
    const a = await enrolVerified(t, 'a', '111111', 'sess-A');
    const b = await enrolVerified(t, 'b', '222222', 'sess-A');
    await t.svc.replace(USER, a, b);
    await expect(t.aal('sess-A')).resolves.toBeNull();
  });

  it('bff_revoke_all alone (recovery, operator reset) drops aal2 through the epoch binding', async () => {
    const t = setup();
    await enrolVerified(t, 'a', '111111', 'sess-A');
    await t.db.$queryRaw({
      sql: 'SELECT public.bff_revoke_all($1::uuid) AS epoch',
      values: [USER],
    });
    await expect(t.aal('sess-A')).resolves.toBeNull();
    // A fresh challenge after re-sign-in elevates again under the new epoch.
    const b = await t.svc.enrol(USER, 'totp', 'b');
    await t.svc.challenge(USER, b.factor_id, '333333', 'sess-A');
    await expect(t.aal('sess-A')).resolves.toMatchObject({
      factorId: b.factor_id,
      principalEpoch: 1,
    });
  });
});

describe('FR-004 no BrightPath factor secret is read or written', () => {
  it('the challenge path never touches user_mfa and stores no code or secret', async () => {
    const t = setup();
    const { factor_id } = await t.svc.enrol(USER, 'totp', 'phone');
    await t.svc.challenge(USER, factor_id, '654321', 'sess-A');
    const written = JSON.stringify({
      rows: t.db.rows,
      events: t.store.events,
      queries: t.db.queries,
    });
    expect(written).not.toContain('654321');
    expect(written).not.toContain(SECRET_CANARY);
  });

  it('assurance code reads neither user_mfa nor the legacy device_info proof', () => {
    const snapshot = readFileSync(
      join(__dirname, '../auth/request-authorization-snapshot.helper.ts'),
      'utf8',
    );
    const helper = readFileSync(
      join(__dirname, 'mfa-elevation.helper.ts'),
      'utf8',
    );
    for (const src of [snapshot, helper]) {
      expect(src).not.toMatch(
        /\.user_mfa\b|loadVerifiedMfaFactor|mfaSessionProof\(|device_info|secret_encrypted/,
      );
      expect(src).not.toMatch(/otplib|speakeasy|createHmac/);
    }
  });

  it('the factor list exposes only id, friendly name and verified flag', async () => {
    const t = setup();
    await t.svc.enrol(USER, 'totp', 'phone');
    const listed = await t.svc.listFactors(USER);
    expect(listed.factors).toHaveLength(1);
    expect(Object.keys(listed.factors[0]).sort()).toEqual([
      'factor_id',
      'friendly_name',
      'verified',
    ]);
    expect(JSON.stringify(listed)).not.toContain(SECRET_CANARY);
  });
});
