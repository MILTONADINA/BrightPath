/**
 * SEC-005 / F5 (CTO-SEC-F5-ENROLLED-FACTOR-001). A principal holding at least
 * one VERIFIED provider factor must complete it (aal2) before the session is
 * admitted, in every population and tenant setting. Nobody new is forced to
 * enrol: no factor, or only an unverified factor, stays password-only.
 */
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { buildRequestAuthorizationSnapshot } from './request-authorization-snapshot.helper';
import { decideMfaPolicy } from './mfa-policy.guard';
import { loadSessionAssurance } from './mfa-session-proof.helper';

const SUBJECT = '2b000000-0000-4000-8000-00000000002b';
const ELEVATION = {
  factor_id: 'factor-1',
  elevated_at: new Date(),
  principal_epoch: 1,
};

type SnapshotDb = Parameters<typeof buildRequestAuthorizationSnapshot>[0];
type AssuranceDb = Parameters<typeof loadSessionAssurance>[0];
interface RawQuery {
  sql: string;
  values: unknown[];
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}
function isSnapshotDb(x: unknown): x is SnapshotDb {
  return isRecord(x) && isRecord(x.profiles) && isRecord(x.user_roles);
}
function isAssuranceDb(x: unknown): x is AssuranceDb {
  return isRecord(x) && typeof x.$queryRaw === 'function';
}
function isRawQuery(x: unknown): x is RawQuery {
  return isRecord(x) && typeof x.sql === 'string' && Array.isArray(x.values);
}
function snapshotDb(world: Parameters<typeof requestSnapshotReads>[0]) {
  const db = requestSnapshotReads(world);
  if (!isSnapshotDb(db)) throw new Error('snapshot double is malformed');
  return db;
}
function firstQuery(raw: jest.Mock): RawQuery {
  const q: unknown = raw.mock.calls[0]?.[0];
  if (!isRawQuery(q)) throw new Error('the raw read was not a tagged query');
  return q;
}

async function verdict(world: Parameters<typeof requestSnapshotReads>[0]) {
  const snapshot = await buildRequestAuthorizationSnapshot(snapshotDb(world), {
    subjectId: SUBJECT,
    sessionId: 'session-1',
  });
  return decideMfaPolicy(snapshot, undefined, undefined);
}

const teacher = [
  { role: 'teacher', tenant_id: 'tenant-1', organization_id: null },
];
const admin = [{ role: 'admin', tenant_id: 'tenant-1', organization_id: null }];

describe('SEC-005 F5 an enrolled, verified factor must be completed', () => {
  it('ATTACK: a password-only teacher with a verified TOTP factor is NOT admitted', async () => {
    expect(await verdict({ roles: teacher, verifiedFactor: true })).toBe(
      'deny',
    );
  });

  it('the same teacher is admitted once the session holds the aal2 elevation', async () => {
    expect(
      await verdict({
        roles: teacher,
        verifiedFactor: true,
        elevations: [ELEVATION],
      }),
    ).toBe('allow');
  });

  it('no factor: still password-only', async () => {
    expect(await verdict({ roles: teacher })).toBe('allow');
  });

  it('unverified factor only: still password-only', async () => {
    // auth.mfa_factors read filters status = verified, so it returns nothing.
    expect(await verdict({ roles: teacher, verifiedFactor: false })).toBe(
      'allow',
    );
  });

  it('require_mfa tenant is unchanged: denied without proof, allowed with it', async () => {
    expect(await verdict({ roles: teacher, requireMfa: true })).toBe('deny');
    expect(
      await verdict({
        roles: teacher,
        requireMfa: true,
        elevations: [ELEVATION],
      }),
    ).toBe('allow');
  });

  it('operator/admin population is unchanged', async () => {
    expect(await verdict({ roles: admin })).toBe('deny');
    expect(await verdict({ roles: admin, elevations: [ELEVATION] })).toBe(
      'allow',
    );
  });

  it('a tenant-less principal with a verified factor is also held to it', async () => {
    expect(await verdict({ tenantId: null, verifiedFactor: true })).toBe(
      'deny',
    );
  });
});

describe('SEC-005 F5 the factor read asks the provider for VERIFIED factors only', () => {
  const rawDb = (impl: () => Promise<unknown>) => {
    const raw = jest.fn(impl);
    const db: unknown = { $queryRaw: raw };
    if (!isAssuranceDb(db)) throw new Error('raw double is malformed');
    return { db, raw };
  };

  it('filters auth.mfa_factors on status = verified for this subject, in the one elevation read', async () => {
    const { db, raw } = rawDb(() =>
      Promise.resolve([{ has_verified_factor: true }]),
    );
    const out = await loadSessionAssurance(db, SUBJECT, 'session-1');
    const q = firstQuery(raw);
    expect(q.sql).toMatch(/auth\.mfa_factors/);
    expect(q.sql).toMatch(/status = 'verified'/);
    expect(q.values).toEqual([SUBJECT, 'session-1']);
    expect(out).toEqual({ elevation: null, hasVerifiedFactor: true });
  });

  it('without a session id only the factor read runs and no elevation is returned', async () => {
    const { db, raw } = rawDb(() =>
      Promise.resolve([{ has_verified_factor: true }]),
    );
    const out = await loadSessionAssurance(db, SUBJECT, null);
    const q = firstQuery(raw);
    expect(q.sql).not.toMatch(/auth_mfa_elevations/);
    expect(out).toEqual({ elevation: null, hasVerifiedFactor: true });
  });

  it('a missing provider table means no factor; any other failure throws (503 upstream)', async () => {
    const { db: missing } = rawDb(() =>
      Promise.reject(
        Object.assign(new Error('relation does not exist'), { code: '42P01' }),
      ),
    );
    expect(await loadSessionAssurance(missing, SUBJECT, 'session-1')).toEqual({
      elevation: null,
      hasVerifiedFactor: false,
    });
    const { db: broken } = rawDb(() =>
      Promise.reject(new Error('connection reset')),
    );
    await expect(
      loadSessionAssurance(broken, SUBJECT, 'session-1'),
    ).rejects.toThrow('connection reset');
  });
});
