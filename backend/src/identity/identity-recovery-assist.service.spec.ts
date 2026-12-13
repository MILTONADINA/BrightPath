import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CeremonyLinkStore } from '../auth/web-ceremonies/ceremony-link.store';
import { DisabledWebCeremonyProvider } from '../auth/web-ceremonies/ceremony-provider.port';
import { RecoveryCeremony } from '../auth/web-ceremonies/recovery-ceremony.helper';
import type { WebCeremonyLimits } from '../auth/web-ceremonies/ceremony-limits.config';
import { LIVE_GRANT_PAGE_BUDGET } from '../auth/role-grants/live-grant-pages.helper';
import { PLATFORM_GRANT_LOCK } from '../auth/role-grants/platform-grant-revoke.helper';
import { ceremonyUnavailable } from '../auth/web-ceremonies/ceremony-errors.helper';
import {
  ADMIN,
  ADMIN_2,
  grantPrisma,
  grantStoreFake,
  NOW,
  OPERATOR,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  seedOperator,
  STAFF,
  STAFF_2,
  table,
  TENANT_A,
  TENANT_B,
  matches,
} from '../auth/role-grants/role-grants.spec-helper';
import { IdentityRecoveryAssistService } from './identity-recovery-assist.service';

/**
 * INV-SEC-220 and INV-AUTHZ-154, through the real service, the real target
 * resolution over the grant store, and the real ceremony link store: one 404
 * for unknown, foreign and sibling-school ids, no self-issuance, no account
 * above the actor's ceiling, a durable cap of 3 per account per hour, the
 * previous live link retired, and no token anywhere but the response.
 */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};
const ORIGIN = 'https://portal.example.test';
const UNKNOWN = '3a000000-0000-4000-8000-00000000003a';
const ctx = (actorUserId = ADMIN, organizationIds = [SCHOOL_A]) => ({
  tenantId: TENANT_A,
  actorUserId,
  scope: { tenantWide: false, organizationIds },
  now: NOW,
});

function build() {
  const db = Object.assign(grantStoreFake(), {
    user_roles: table(
      [
        {
          user_id: ADMIN,
          tenant_id: TENANT_A,
          role: 'admin',
          organization_id: SCHOOL_A,
        },
      ],
      [],
    ),
  });
  seedGrant(db, { principal_id: ADMIN, role: 'school_administrator' });
  seedGrant(db, { principal_id: ADMIN_2, role: 'school_administrator' });
  seedGrant(db, { principal_id: STAFF, role: 'teacher' });
  seedGrant(db, {
    principal_id: STAFF_2,
    role: 'teacher',
    organization_id: SCHOOL_A2,
  });
  const prisma = grantPrisma(db);
  const wire = (delegate: object, method: string, impl: unknown) =>
    jest
      .spyOn(delegate as Record<string, () => unknown>, method)
      .mockImplementation(jest.fn().mockImplementation(impl as () => unknown));
  wire(
    prisma.access_grant_revocations,
    'findMany',
    db.access_grant_revocations.findMany,
  );
  // The fake `matches` ignores `gte`; the cap window is evaluated here.
  const auditRows = db.audit_logs.rows;
  const inWindow = (where: Record<string, unknown>) =>
    auditRows.filter((r) => {
      const { created_at, ...rest } = where as {
        created_at?: { gte: Date };
      } & Record<string, unknown>;
      return (
        matches(r, rest) &&
        (!created_at || (r.created_at as Date) >= created_at.gte)
      );
    });
  wire(prisma.audit_logs, 'count', (a: { where: Record<string, unknown> }) =>
    Promise.resolve(inWindow(a.where).length),
  );
  wire(prisma.audit_logs, 'findFirst', db.audit_logs.findFirst);
  wire(prisma.audit_logs, 'create', db.audit_logs.create);
  wire(prisma.user_roles, 'findMany', db.user_roles.findMany);
  const linkRows = table([], []);
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  wire(prisma.bff_ceremony_links, 'create', linkRows.create);
  wire(prisma.bff_ceremony_links, 'updateMany', updateMany);
  const provider = new DisabledWebCeremonyProvider();
  const deliverLink = jest.spyOn(provider, 'deliverLink');
  const recovery = new RecoveryCeremony({
    db: prisma,
    links: new CeremonyLinkStore(prisma, LIMITS),
    provider,
    sessions: { revokeAll: jest.fn() },
    revokeBearerSessions: jest.fn(),
    revokeProviderSessions: jest.fn(),
    reconcileProviderSessions: jest.fn(),
    signals: { emit: jest.fn() },
    origin: ORIGIN,
    now: () => NOW.getTime(),
  });
  return {
    db,
    prisma,
    auditRows,
    linkRows,
    updateMany,
    deliverLink,
    service: new IdentityRecoveryAssistService(prisma, { recovery }),
  };
}

const issue = (
  t: ReturnType<typeof build>,
  target: string,
  c = ctx(),
  intent = randomUUID(),
) => t.service.issue(c, target, { intent_id: intent });

async function expectCeilingRefusal(t: ReturnType<typeof build>) {
  const result: unknown = await issue(t, STAFF).then(
    () => null,
    (error: unknown) => error,
  );
  expect(result).toMatchObject({
    status: 403,
    message: 'This action is not permitted.',
  });
  expect(t.linkRows.rows).toHaveLength(0);
  expect(t.updateMany).not.toHaveBeenCalled();
}

async function refusal(promise: Promise<unknown>) {
  const error: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  const exception = error as DomainException | ForbiddenException;
  return {
    status: exception.getStatus(),
    body: JSON.stringify(exception.getResponse()),
  };
}

describe('INV-SEC-220 / INV-AUTHZ-154 staff recovery link', () => {
  it('refuses an incomplete tenant-wide school read before issuing any link', async () => {
    const t = build();
    for (let i = 0; i < 200; i += 1) {
      seedGrant(t.db, {
        id: `school-${String(i).padStart(5, '0')}`,
        principal_id: STAFF,
        role: 'teacher',
      });
    }
    await expect(issue(t, STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(t.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    { role: 'unknown-role', organization_id: SCHOOL_A },
    { role: 'teacher', organization_id: null },
  ])(
    'refuses malformed grant result %j without issuing a link',
    async (malformed) => {
      const t = build();
      const valid = seedGrant(t.db, { principal_id: STAFF, role: 'teacher' });
      // A corrupted adapter result cannot turn an unrecognized grant into
      // authority. Keep a valid in-scope row so the target is not a 404.
      t.db.access_grants.findMany.mockResolvedValueOnce([
        valid,
        { ...valid, id: 'malformed', ...malformed },
      ]);
      await expect(issue(t, STAFF)).rejects.toBeInstanceOf(ForbiddenException);
      expect(t.linkRows.rows).toHaveLength(0);
      expect(t.updateMany).not.toHaveBeenCalled();
    },
  );

  it('preserves a non-HTTP read failure without recording it as a request denial', async () => {
    const t = build();
    const failure = new Error('profile read failed');
    jest.mocked(t.prisma.profiles.findFirst).mockRejectedValueOnce(failure);
    await expect(issue(t, STAFF)).rejects.toBe(failure);
    expect(t.auditRows).toHaveLength(0);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(t.updateMany).not.toHaveBeenCalled();
  });

  it.each([
    ['tenant-wide administrator', 'admin', null],
    ['sibling-school teacher', 'teacher', SCHOOL_A2],
    ['in-school principal', 'principal', SCHOOL_A],
    ['unknown authority', 'unrecognized', SCHOOL_A],
  ])(
    'SEC-112 refuses target user_roles authority: %s',
    async (_name, role, organizationId) => {
      const t = build();
      t.db.user_roles.rows.push({
        user_id: STAFF,
        tenant_id: TENANT_A,
        role,
        organization_id: organizationId,
      });
      await expectCeilingRefusal(t);
    },
  );

  it('SEC-112 refuses an unreadable user_roles set', async () => {
    const t = build();
    t.db.user_roles.findMany.mockRejectedValueOnce(
      new Error('role read unavailable'),
    );
    await expectCeilingRefusal(t);
  });

  it('SEC-112 refuses an incomplete user_roles set, even when every returned role is grantable', async () => {
    const t = build();
    for (let i = 0; i < 201; i += 1) {
      t.db.user_roles.rows.push({
        id: `role-${i}`,
        user_id: STAFF,
        tenant_id: TENANT_A,
        role: 'teacher',
        organization_id: SCHOOL_A,
      });
    }
    t.db.user_roles.rows.push({
      id: 'role-hidden',
      user_id: STAFF,
      tenant_id: TENANT_A,
      role: 'principal',
      organization_id: SCHOOL_A,
    });
    await expectCeilingRefusal(t);
  });

  it('returns the fragment link once, delivers nothing, and writes an id-only audit fact', async () => {
    const t = build();
    const res = await issue(t, STAFF);
    expect(res.user_id).toBe(STAFF);
    expect(res.link_shown).toBe(true);
    expect(res.recovery_link).toMatch(
      new RegExp(`^${ORIGIN}/auth/recovery#token=[A-Za-z0-9_-]{20,}$`),
    );
    const token = (res.recovery_link ?? '').split('#token=')[1];
    expect(t.deliverLink).not.toHaveBeenCalled();
    const stored = JSON.stringify([...t.linkRows.rows, ...t.auditRows]);
    expect(stored).not.toContain(token);
    const fact = t.auditRows.find(
      (r) => r.action === 'identity.recovery_link.issued',
    );
    expect(fact).toMatchObject({
      tenant_id: TENANT_A,
      user_id: ADMIN,
      resource_id: STAFF,
      school_id: SCHOOL_A,
      status: 'success',
    });
  });

  it('SEC-112 allows grantable user_roles, ignores foreign rows, and reads the whole target tenant without a school filter', async () => {
    const t = build();
    for (const role of ['teacher', 'school_admin']) {
      t.db.user_roles.rows.push({
        user_id: STAFF,
        tenant_id: TENANT_A,
        role,
        organization_id: SCHOOL_A,
      });
    }
    t.db.user_roles.rows.push({
      user_id: STAFF,
      tenant_id: TENANT_B,
      role: 'owner',
      organization_id: null,
    });
    await expect(issue(t, STAFF)).resolves.toMatchObject({ link_shown: true });
    expect(t.linkRows.rows).toHaveLength(1);
    expect(t.db.user_roles.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT_A, user_id: STAFF },
      select: { role: true, organization_id: true },
      orderBy: { id: 'asc' },
      take: 201,
    });
  });

  it('SEC-112 permits a tenant-root row only with tenant-root grantor authority', async () => {
    const t = build();
    t.db.user_roles.rows.push({
      user_id: STAFF,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: null,
    });
    const root = {
      ...ctx(),
      scope: { tenantWide: true, organizationIds: [] },
    };
    await expect(issue(t, STAFF, root)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(t.linkRows.rows).toHaveLength(0);
    t.db.user_roles.rows[0].organization_id = null;
    await expect(issue(t, STAFF, root)).resolves.toMatchObject({
      link_shown: true,
    });
    expect(t.linkRows.rows).toHaveLength(1);
  });

  it('SEC-112 refuses an incomplete actor role set rather than use a partial grantor ceiling', async () => {
    const t = build();
    t.db.user_roles.rows.push({
      user_id: STAFF,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: SCHOOL_A,
    });
    for (let i = 0; i < 200; i += 1) {
      t.db.user_roles.rows.push({
        user_id: ADMIN,
        tenant_id: TENANT_A,
        role: 'admin',
        organization_id: SCHOOL_A,
      });
    }
    await expectCeilingRefusal(t);
  });

  it('SEC-112 never borrows an unrelated legacy role for a grantor ceiling', async () => {
    const t = build();
    t.db.user_roles.rows[0].role = 'teacher';
    t.db.user_roles.rows.push({
      user_id: STAFF,
      tenant_id: TENANT_A,
      role: 'teacher',
      organization_id: SCHOOL_A,
    });
    await expectCeilingRefusal(t);
  });

  it('retires every live link of the purpose when a new one is issued', async () => {
    const t = build();
    await issue(t, STAFF);
    await issue(t, STAFF);
    expect(t.updateMany).toHaveBeenCalledTimes(2);
    expect(t.updateMany.mock.calls[1][0]).toMatchObject({
      where: { user_id: STAFF, purpose: 'RECOVERY', consumed_at: null },
    });
  });

  it('a replay of the same intent answers without a link and issues nothing', async () => {
    const t = build();
    const intent = randomUUID();
    await issue(t, STAFF, ctx(), intent);
    const replay = await issue(t, STAFF, ctx(), intent);
    expect(replay).toEqual({ user_id: STAFF, link_shown: false });
    expect(t.linkRows.rows).toHaveLength(1);
  });

  it('answers ONE 404 for an unknown id, another tenant, a sibling school and a member with no grant', async () => {
    const t = build();
    seedGrant(t.db, {
      principal_id: OUTSIDER,
      tenant_id: TENANT_B,
      role: 'teacher',
      organization_id: '1b000000-0000-4000-8000-00000000001b',
    });
    t.db.profiles.rows.push({ id: UNKNOWN + '', tenant_id: TENANT_A });
    const answers = [];
    for (const target of [randomUUID(), OUTSIDER, STAFF_2, UNKNOWN]) {
      answers.push(await refusal(issue(t, target)));
    }
    expect(answers[0].status).toBe(404);
    for (const answer of answers) expect(answer).toEqual(answers[0]);
    expect(t.linkRows.rows).toHaveLength(0);
  });

  it('refuses self-issuance before any ceiling or platform read', async () => {
    const t = build();
    await expect(issue(t, ADMIN)).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.linkRows.rows).toHaveLength(0);
    // The ceiling stage (which reads PLATFORM grants) was never reached.
    const platformReads = jest
      .mocked(t.prisma.access_grants.findMany)
      .mock.calls.filter(
        ([args]) =>
          (args?.where as { scope_kind?: string } | undefined)?.scope_kind ===
          'PLATFORM',
      );
    expect(platformReads).toHaveLength(0);
  });

  it('refuses an account above the actor ceiling: another administrator, a grant at a school the actor does not administer, a platform grant', async () => {
    const t = build();
    await expect(issue(t, ADMIN_2)).rejects.toBeInstanceOf(ForbiddenException);
    seedGrant(t.db, {
      principal_id: STAFF,
      role: 'teacher',
      organization_id: SCHOOL_A2,
    });
    await expect(issue(t, STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    const u = build();
    seedOperator(u.db, { principal_id: STAFF, granted_by: OPERATOR });
    await expect(issue(u, STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(u.linkRows.rows).toHaveLength(0);
  });

  it('refuses a hidden platform operator beyond the revoked-grant page budget', async () => {
    const t = build();
    // Fill each bounded page with revoked operator grants, followed by a live
    // grant the read cannot reach. An empty partial answer proves nothing.
    const pageSize = 200;
    for (let i = 0; i <= pageSize * LIVE_GRANT_PAGE_BUDGET; i += 1) {
      const grant = seedOperator(t.db, {
        id: `platform-${String(i).padStart(5, '0')}`,
        principal_id: STAFF,
      });
      if (i < pageSize * LIVE_GRANT_PAGE_BUDGET) {
        t.db.platform_grant_revocations.rows.push({ grant_id: grant.id });
      }
    }
    await expect(issue(t, STAFF)).rejects.toBeInstanceOf(ForbiddenException);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(t.updateMany).not.toHaveBeenCalled();
  });

  it('caps staff issuance at 3 per account per hour, durably, and only counts this tenant and account', async () => {
    const t = build();
    for (let i = 0; i < 3; i += 1) await issue(t, STAFF);
    const err = await refusal(issue(t, STAFF));
    expect(err.status).toBe(429);
    expect(t.linkRows.rows).toHaveLength(3);
    // Another account is unaffected by this account's budget.
    const other = randomUUID();
    t.db.profiles.rows.push({ id: other, tenant_id: TENANT_A });
    seedGrant(t.db, {
      principal_id: other,
      role: 'teacher',
      organization_id: SCHOOL_A,
    });
    await expect(issue(t, other)).resolves.toMatchObject({ link_shown: true });
    // The window slides: facts older than an hour no longer count.
    for (const r of t.auditRows) {
      if (r.resource_id === STAFF)
        r.created_at = new Date(NOW.getTime() - 61 * 60 * 1000);
    }
    await expect(issue(t, STAFF)).resolves.toMatchObject({ link_shown: true });
  });

  it('refuses when the ceremony runtime is not configured', async () => {
    const t = build();
    const off = new IdentityRecoveryAssistService(t.prisma, null);
    await expect(
      off.issue(ctx(), STAFF, { intent_id: randomUUID() }),
    ).rejects.toMatchObject({
      status: 503,
    });
  });

  it('leaves one id-free denial fact for a refused request, never the requested id', async () => {
    const t = build();
    await refusal(issue(t, UNKNOWN));
    const denied = t.auditRows.filter(
      (r) => r.action === 'identity.recovery_link.denied',
    );
    expect(denied).toHaveLength(1);
    expect(denied[0].resource_id).toBeNull();
    expect(JSON.stringify(denied[0])).not.toContain(UNKNOWN);
  });
});

describe('error code of the cap', () => {
  it('uses the registered quota code', () => {
    expect(ErrorCode.IDENTITY_INVITATION_QUOTA).toBe(
      'IDENTITY.INVITATION.QUOTA',
    );
  });
});

/**
 * SEC-107 / INV-AUTHZ-154: the first resolution runs before the issuing
 * transaction, so the target is resolved again inside it. Each case changes
 * the grant store between the two, at the moment the transaction opens.
 */
/** A raw statement's template parts and bound values, read without a cast. */
function sqlOf(
  q: unknown,
): { strings: readonly string[]; values: readonly unknown[] } | null {
  if (typeof q !== 'object' || q === null) return null;
  if (!('strings' in q) || !('values' in q)) return null;
  const { strings, values } = q;
  return Array.isArray(strings) && Array.isArray(values)
    ? { strings, values }
    : null;
}

describe('SEC-107 the target is re-checked inside the issuing transaction', () => {
  // The re-check reads the wall clock after the lock: pin it to the fixture time.
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW.getTime());
  });
  const duringIssue = (t: ReturnType<typeof build>, change: () => void) =>
    t.db.$transaction.mockImplementationOnce(
      async (fn: (tx: unknown) => unknown) => {
        change();
        return fn(t.db);
      },
    );
  const issued = (t: ReturnType<typeof build>) =>
    t.auditRows.filter((r) => r.action === 'identity.recovery_link.issued');

  it.each([
    ['tenant-wide administrator', 'admin', null],
    ['sibling-school teacher', 'teacher', SCHOOL_A2],
    ['in-school principal', 'principal', SCHOOL_A],
  ])(
    'SEC-112 rechecks user_roles inside the transaction: %s',
    async (_name, role, organizationId) => {
      const t = build();
      duringIssue(t, () => {
        t.db.user_roles.rows.push({
          user_id: STAFF,
          tenant_id: TENANT_A,
          role,
          organization_id: organizationId,
        });
      });
      await expectCeilingRefusal(t);
      expect(issued(t)).toHaveLength(0);
    },
  );

  it('SEC-112 refuses an unreadable in-transaction user_roles read with 403, not 503', async () => {
    const t = build();
    duringIssue(t, () => {
      t.db.user_roles.findMany.mockRejectedValueOnce(
        new Error('role read unavailable'),
      );
    });
    await expectCeilingRefusal(t);
    expect(issued(t)).toHaveLength(0);
  });

  it('SEC-112 refuses a user_roles set that becomes incomplete inside the transaction', async () => {
    const t = build();
    duringIssue(t, () => {
      for (let i = 0; i < 201; i += 1) {
        t.db.user_roles.rows.push({
          user_id: STAFF,
          tenant_id: TENANT_A,
          role: 'teacher',
          organization_id: SCHOOL_A,
        });
      }
    });
    await expectCeilingRefusal(t);
    expect(issued(t)).toHaveLength(0);
  });

  it('refuses an account promoted to platform operator after the first check: no link, no issued fact, one denial', async () => {
    const t = build();
    duringIssue(t, () => seedOperator(t.db, { principal_id: STAFF }));
    const { status } = await refusal(issue(t, STAFF));
    expect(status).toBe(403);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(t.updateMany).not.toHaveBeenCalled();
    expect(issued(t)).toHaveLength(0);
    expect(
      t.auditRows.filter((r) => r.action === 'identity.recovery_link.denied'),
    ).toHaveLength(1);
    expect(t.deliverLink).not.toHaveBeenCalled();
  });

  it('sees a promotion that took effect AFTER the request started: the clock is read after the lock', async () => {
    const t = build();
    duringIssue(t, () => {
      seedOperator(t.db, {
        principal_id: STAFF,
        effective_from: new Date(NOW.getTime() + 1_000),
      });
      jest.spyOn(Date, 'now').mockReturnValue(NOW.getTime() + 2_000);
    });
    const { status } = await refusal(issue(t, STAFF));
    expect(status).toBe(403);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(issued(t)).toHaveLength(0);
  });

  it('never reads an earlier clock than the request: a clock behind the request keeps the request time', async () => {
    const t = build();
    duringIssue(t, () => {
      jest.spyOn(Date, 'now').mockReturnValue(NOW.getTime() - 86_400_000 * 2);
    });
    const res = await issue(t, STAFF);
    expect(res.link_shown).toBe(true);
  });

  it('answers the one 404, never "unavailable", when the account loses its school grant after the first check', async () => {
    const t = build();
    const unknown = await refusal(issue(t, UNKNOWN));
    duringIssue(t, () => {
      const rows = t.db.access_grants.rows;
      const kept = rows.filter((r) => r.principal_id !== STAFF);
      rows.splice(0, rows.length, ...kept);
    });
    expect(await refusal(issue(t, STAFF))).toEqual(unknown);
    expect(t.linkRows.rows).toHaveLength(0);
    expect(issued(t)).toHaveLength(0);
  });

  it('takes a SHARED platform-grant lock after the account lock and before the link row', async () => {
    const t = build();
    const res = await issue(t, STAFF);
    expect(res.link_shown).toBe(true);
    const raw = jest.mocked(t.prisma.$executeRaw).mock;
    const statements = raw.calls.map(([q]) => sqlOf(q));
    const account = statements.findIndex((q) =>
      q?.values.some((v) => String(v).startsWith('ceremony-link:')),
    );
    const shared = statements.findIndex((q) =>
      q?.strings.join('?').includes('pg_advisory_xact_lock_shared('),
    );
    expect(account).toBeGreaterThanOrEqual(0);
    expect(shared).toBeGreaterThan(account);
    expect(statements[shared]?.values).toEqual([PLATFORM_GRANT_LOCK]);
    const created = jest.mocked(t.prisma.bff_ceremony_links.create).mock;
    expect(raw.invocationCallOrder[shared]).toBeLessThan(
      created.invocationCallOrder[0],
    );
  });

  it('lets a failed read inside the transaction surface as "unavailable", writing nothing', async () => {
    const t = build();
    duringIssue(t, () => {
      jest
        .mocked(t.prisma.profiles.findFirst)
        .mockRejectedValueOnce(new Error('read failed'));
    });
    const { status } = await refusal(issue(t, STAFF));
    expect(status).toBe(ceremonyUnavailable().getStatus());
    expect(t.linkRows.rows).toHaveLength(0);
    expect(issued(t)).toHaveLength(0);
  });
});
