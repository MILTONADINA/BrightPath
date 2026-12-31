import { ErrorCode } from '../../common/errors/error-codes';
import { ROLE_CAPABILITIES } from './first-school-role.catalogue';
import { issueRoleGrant } from './role-grant-issue.helper';
import { revokeRoleGrant } from './role-grant-revoke.helper';
import {
  OUTSIDER,
  actor,
  ADMIN,
  ADMIN_2,
  asRoot,
  GROUP_A,
  grantStoreFake,
  issueBody,
  NOW,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  STAFF,
  STAFF_2,
  TENANT_A,
  TENANT_B,
} from './role-grants.spec-helper';

/**
 * BP-GRANT-ISSUE-001 under OWNER-GRANT-001 Option A. Every refusal leaves no
 * grant, event or audit row.
 */
function seeded() {
  const db = grantStoreFake();
  seedOperator(db);
  seedGrant(db, {}); // ADMIN is school administrator of SCHOOL_A
  return db;
}

function written(db: ReturnType<typeof grantStoreFake>) {
  return {
    grants: db.access_grants.rows.length,
    events: db.access_grant_events.rows.length,
    audits: db.audit_logs.rows.length,
  };
}

async function refusedWith(
  db: ReturnType<typeof grantStoreFake>,
  run: () => Promise<unknown>,
  code: ErrorCode,
) {
  const before = written(db);
  await expect(run()).rejects.toMatchObject({ code });
  expect(written(db)).toEqual(before);
}

describe('BP-GRANT-ISSUE-001 no self-grant', () => {
  it('BP-GRANT-ISSUE-001: an administrator granting themselves a teacher role is refused before any row', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ principal_id: ADMIN }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    );
  });

  it('BP-GRANT-ISSUE-001: the operator granting themselves school administrator is refused', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(OPERATOR, TENANT_B),
          issueBody({
            principal_id: OPERATOR,
            role: 'school_administrator',
            tenant_id: TENANT_A,
          }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    );
  });

  it('BP-GRANT-ISSUE-001: an impersonated session cannot issue', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          { ...actor(ADMIN), impersonated: true },
          issueBody(),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    );
  });
});

/** feature-30 FR-038: a naming first, then a role whose duties forbid it. */
describe('a role grant beside a school-named approver (FR-038)', () => {
  const APPROVER = 'school.named_approver.quiz.policy';
  const ROLE_DUTY = ROLE_CAPABILITIES.finance_approver[0];

  function named(
    over: Record<string, unknown> = {},
    pairSchool: string | null = null,
  ) {
    const db = seeded();
    const nomination = seedGrant(db, {
      principal_id: STAFF,
      role: null,
      operations: [APPROVER],
      ...over,
    });
    db.access_duty_conflicts.rows.push({
      id: 'pair-1',
      tenant_id: TENANT_A,
      organization_id: pairSchool,
      operation_a: ROLE_DUTY,
      operation_b: APPROVER,
    });
    return { db, nomination };
  }
  const giveRole = (db: ReturnType<typeof grantStoreFake>) =>
    issueRoleGrant(
      asRoot(db),
      actor(ADMIN),
      issueBody({ role: 'finance_approver' }),
      NOW,
    );

  it.each([
    ['live', {}, null],
    ['live, pair recorded for the school', {}, SCHOOL_A],
    ['scheduled', { effective_from: new Date('2030-01-01T00:00:00Z') }, null],
  ])(
    'is refused before any row: nomination %s',
    async (_label, over, pairSchool) => {
      const { db } = named(over, pairSchool);
      await refusedWith(
        db,
        () => giveRole(db),
        ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      );
    },
  );

  it('is issued after the nomination was withdrawn', async () => {
    const { db, nomination } = named();
    db.access_grant_revocations.rows.push({
      id: 'fact-1',
      tenant_id: TENANT_A,
      grant_id: nomination.id,
    });
    await expect(giveRole(db)).resolves.toMatchObject({ replayed: false });
  });

  it('is issued when the nomination is at another school', async () => {
    const { db } = named({ organization_id: SCHOOL_A2 });
    await expect(giveRole(db)).resolves.toMatchObject({ replayed: false });
  });
});

describe('BP-GRANT-ISSUE-001 who may grant what', () => {
  it.each(['teacher', 'finance_preparer', 'finance_approver'])(
    'BP-GRANT-ISSUE-001: a school administrator grants %s at their school, with event and audit in one transaction',
    async (role) => {
      const db = seeded();
      const out = await issueRoleGrant(
        asRoot(db),
        actor(ADMIN),
        issueBody({ role }),
        NOW,
      );
      expect(out).toMatchObject({
        role,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        principal_id: STAFF,
        granted_by: ADMIN,
        state: 'ACTIVE',
        replayed: false,
      });
      expect(db.$transaction).toHaveBeenCalledTimes(1);
      expect(db.access_grant_events.rows).toHaveLength(1);
      expect(db.audit_logs.rows[0]).toMatchObject({
        action: 'access.role_grant.issued',
        tenant_id: TENANT_A,
        school_id: SCHOOL_A,
        resource_id: out.id,
      });
      expect(db.$executeRaw).toHaveBeenCalled();
    },
  );

  it('FR-037: takes the school lock, then the person lock, before it reads what the grantee holds', async () => {
    const db = seeded();
    await issueRoleGrant(asRoot(db), actor(ADMIN), issueBody(), NOW);
    // The held-duty read (feature 82) takes the person lock again for itself:
    // re-entrant, and it is a tagged template, so its key is the second argument.
    const locks = db.$executeRaw.mock.calls.map((call) => {
      const first = Object(Reflect.get(call, 0));
      return String(
        Array.isArray(first)
          ? Reflect.get(call, 1)
          : [Reflect.get(first, 'values')].flat().at(0),
      );
    });
    expect(locks).toEqual([
      `access-role-grants:${TENANT_A}:${SCHOOL_A}`,
      `access-duty:${TENANT_A}:${STAFF}`.toLowerCase(),
      `access-duty:${TENANT_A}:${STAFF}`.toLowerCase(),
    ]);
    const read = db.access_grants.findMany.mock.calls.findIndex((call) =>
      JSON.stringify(call).includes(`"principal_id":"${STAFF}"`),
    );
    expect(db.$executeRaw.mock.invocationCallOrder[1]).toBeLessThan(
      db.access_grants.findMany.mock.invocationCallOrder[read],
    );
  });

  it('BP-GRANT-ISSUE-001: a school administrator cannot grant a second school administrator', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ role: 'school_administrator' }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('BP-GRANT-ISSUE-001: only the platform operator grants a school administrator', async () => {
    const db = seeded();
    const out = await issueRoleGrant(
      asRoot(db),
      actor(OPERATOR, TENANT_B),
      issueBody({
        principal_id: ADMIN_2,
        role: 'school_administrator',
        tenant_id: TENANT_A,
      }),
      NOW,
    );
    expect(out).toMatchObject({
      role: 'school_administrator',
      tenant_id: TENANT_A,
      granted_by: OPERATOR,
    });
  });

  it('BP-GRANT-ISSUE-001: the platform operator does not grant teacher or finance roles', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(OPERATOR, TENANT_B),
          issueBody({ tenant_id: TENANT_A }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('BP-GRANT-ISSUE-001: the platform operator role is never issued through the API', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(OPERATOR, TENANT_B),
          issueBody({
            principal_id: ADMIN_2,
            role: 'platform_operator',
            tenant_id: TENANT_A,
          }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('BP-GRANT-ISSUE-001: a principal with no grant (a role label alone) cannot issue', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () => issueRoleGrant(asRoot(db), actor(STAFF_2), issueBody(), NOW),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });
});

describe('BP-GRANT-ISSUE-001 scope (ADR-006)', () => {
  it('BP-GRANT-ISSUE-001: an administrator of school A cannot grant at sibling school A2', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ organization_id: SCHOOL_A2 }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('BP-GRANT-ISSUE-001: a grantee who does not belong to the tenant is refused before any row', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ principal_id: OUTSIDER }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
  });

  it('BP-GRANT-ISSUE-001: an administrator cannot select another tenant', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ tenant_id: TENANT_B, organization_id: SCHOOL_B }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });

  it('BP-GRANT-ISSUE-001: a group root or a school of another tenant is not a leaf', async () => {
    const db = seeded();
    for (const organization_id of [GROUP_A, SCHOOL_B]) {
      await refusedWith(
        db,
        () =>
          issueRoleGrant(
            asRoot(db),
            actor(OPERATOR, TENANT_B),
            issueBody({
              principal_id: ADMIN_2,
              role: 'school_administrator',
              tenant_id: TENANT_A,
              organization_id,
            }),
            NOW,
          ),
        ErrorCode.ACCESS_GRANT_NOT_FOUND,
      );
    }
  });
});

describe('BP-GRANT-ISSUE-001 separation of duties and duplicates', () => {
  it.each([
    ['finance_preparer', 'finance_approver'],
    ['finance_approver', 'finance_preparer'],
  ])(
    'BP-GRANT-ISSUE-001: holding %s refuses %s at the same school',
    async (first, second) => {
      const db = seeded();
      await issueRoleGrant(
        asRoot(db),
        actor(ADMIN),
        issueBody({ role: first }),
        NOW,
      );
      await refusedWith(
        db,
        () =>
          issueRoleGrant(
            asRoot(db),
            actor(ADMIN),
            issueBody({ role: second }),
            NOW,
          ),
        ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      );
    },
  );

  it('BP-GRANT-ISSUE-001: a scheduled (future) approver grant still conflicts with preparer', async () => {
    const db = seeded();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_approver',
      granted_by: ADMIN,
      effective_from: new Date(NOW.getTime() + 86_400_000),
    });
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ role: 'finance_preparer' }),
          NOW,
        ),
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    );
  });

  it('BP-GRANT-ISSUE-001: preparer and approver are refused only per school; a revoked approver no longer conflicts', async () => {
    const db = seeded();
    const approver = await issueRoleGrant(
      asRoot(db),
      actor(ADMIN),
      issueBody({ role: 'finance_approver' }),
      NOW,
    );
    await revokeRoleGrant(
      asRoot(db),
      actor(ADMIN),
      approver.id,
      { intent_id: '9a000000-0000-4000-8000-00000000009a' },
      NOW,
    );
    const preparer = await issueRoleGrant(
      asRoot(db),
      actor(ADMIN),
      issueBody({ role: 'finance_preparer' }),
      NOW,
    );
    expect(preparer.state).toBe('ACTIVE');
  });

  it('BP-GRANT-ISSUE-001: the same live role twice is a typed duplicate', async () => {
    const db = seeded();
    await issueRoleGrant(asRoot(db), actor(ADMIN), issueBody(), NOW);
    await refusedWith(
      db,
      () => issueRoleGrant(asRoot(db), actor(ADMIN), issueBody(), NOW),
      ErrorCode.ACCESS_GRANT_DUPLICATE,
    );
  });
});

describe('BP-GRANT-ISSUE-001 durable idempotency and windows', () => {
  it('BP-GRANT-ISSUE-001: a retried intent returns the first grant and writes nothing new', async () => {
    const db = seeded();
    const body = issueBody();
    const first = await issueRoleGrant(asRoot(db), actor(ADMIN), body, NOW);
    const before = written(db);
    const again = await issueRoleGrant(asRoot(db), actor(ADMIN), body, NOW);
    expect(again).toEqual({ ...first, replayed: true });
    expect(written(db)).toEqual(before);
  });

  it('BP-GRANT-ISSUE-001: the same intent with different content is refused', async () => {
    const db = seeded();
    const body = issueBody() as unknown as Record<string, unknown>;
    await issueRoleGrant(asRoot(db), actor(ADMIN), body as never, NOW);
    await expect(
      issueRoleGrant(
        asRoot(db),
        actor(ADMIN),
        { ...body, role: 'finance_approver' } as never,
        NOW,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(db.access_grants.rows).toHaveLength(3);
  });

  it('BP-GRANT-ISSUE-001: a lost race on the intent key replays the winner', async () => {
    const db = seeded();
    const body = issueBody();
    const first = await issueRoleGrant(asRoot(db), actor(ADMIN), body, NOW);
    db.$transaction.mockImplementationOnce(async () => {
      const { Prisma } = await import('@prisma/client');
      throw new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      });
    });
    await expect(
      issueRoleGrant(asRoot(db), actor(ADMIN), body, NOW),
    ).resolves.toEqual({
      ...first,
      replayed: true,
    });
  });

  it('BP-GRANT-ISSUE-001: a backdated start or an inverted window is refused', async () => {
    const db = seeded();
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({
            effective_from: new Date(NOW.getTime() - 3_600_000).toISOString(),
          }),
          NOW,
        ),
      ErrorCode.VALIDATION_FIELD_INVALID,
    );
    await refusedWith(
      db,
      () =>
        issueRoleGrant(
          asRoot(db),
          actor(ADMIN),
          issueBody({ effective_to: NOW.toISOString() }),
          NOW,
        ),
      ErrorCode.VALIDATION_FIELD_INVALID,
    );
  });

  it('BP-GRANT-ISSUE-001: a revoked or expired administrator can no longer issue (stale grantor)', async () => {
    const db = grantStoreFake();
    seedGrant(db, { effective_to: new Date(NOW.getTime() - 1) });
    await refusedWith(
      db,
      () => issueRoleGrant(asRoot(db), actor(ADMIN), issueBody(), NOW),
      ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED,
    );
  });
});
