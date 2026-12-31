import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  isDutyRuleRead,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { issueRoleGrant } from '../auth/role-grants/role-grant-issue.helper';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  actor,
  asRoot,
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  STAFF,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import {
  issuePlatformAdministratorInvitation,
  PLATFORM_INVITED_CEILING_REF,
  type PlatformInvitationActor,
} from './platform-administrator-invitation.helper';
import { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import { hashInvitationToken } from './identity-invitation-token.helper';

/**
 * INV-AUTHZ-044: the platform operator issues the first school administrator
 * INVITATION into a server-validated tenant and leaf (feature 30 V1 catalogue,
 * feature 21 FR-020, feature 36 FR-022 / FR-014), the invitee accepts it
 * through the real acceptance helper and the resulting administrator issues a
 * teacher grant through the real tenant grant helper. Prisma is the only fake.
 */
const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
};
const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...saved };
});

const NOW = new Date('2026-11-17T12:00:00.000Z');
const TENANT_RESTRICTED = '0c000000-0000-4000-8000-00000000000c';
const TENANT_UNKNOWN = '0e000000-0000-4000-8000-00000000000e';
const TENANT_GONE = '0d000000-0000-4000-8000-00000000000d';
const SCHOOL_GONE = '1e000000-0000-4000-8000-00000000001e';
const NEW_ADMIN = '3a000000-0000-4000-8000-00000000003a';
const INTENT = '55555555-5555-4555-8555-555555555555';
const OPERATOR_EMAIL = 'operator@brightpath.example';
const ADMIN_EMAIL = 'first.admin@school.example';
const OP: PlatformInvitationActor = {
  principalId: OPERATOR,
  impersonated: false,
  aal2: true,
};

function world() {
  const db = grantStoreFake();
  seedOperator(db);
  const operatorProfile = db.profiles.rows.find((p) => p.id === OPERATOR)!;
  operatorProfile.email = OPERATOR_EMAIL;
  db.profiles.rows.push({
    id: NEW_ADMIN,
    // Fresh install: the invited first administrator belongs to no tenant yet.
    tenant_id: null,
    email: ADMIN_EMAIL,
    status: 'active',
  });
  db.organizations.rows.push({
    id: SCHOOL_GONE,
    tenant_id: TENANT_GONE,
    type: 'school',
    is_active: true,
  });
  Object.assign(db.profiles, {
    updateMany: jest.fn(
      async (a: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const { OR, ...rest } = a.where as {
          OR?: Record<string, unknown>[];
        };
        const hits = db.profiles.rows.filter(
          (r) => matches(r, rest) && (!OR || OR.some((alt) => matches(r, alt))),
        );
        hits.forEach((r) => Object.assign(r, a.data));
        return { count: hits.length };
      },
    ),
  });
  const invitations = table(
    [],
    [['tenant_id', 'issued_by', 'issue_intent_id']],
  );
  // public.users: keyed by id with a unique email. createMany with
  // skipDuplicates writes nothing (count 0) on an id or e-mail clash, like
  // INSERT ... ON CONFLICT DO NOTHING; without it the clash is a P2002.
  const publicUsers = table([], [['id'], ['email']]);
  Object.assign(publicUsers, {
    createMany: jest.fn(
      async (a: {
        data: Record<string, unknown> | Record<string, unknown>[];
        skipDuplicates?: boolean;
      }) => {
        let count = 0;
        for (const data of [a.data].flat()) {
          try {
            await publicUsers.create({ data });
            count += 1;
          } catch (error) {
            if (!a.skipDuplicates) throw error;
          }
        }
        return { count };
      },
    ),
  });
  // auth.users: each provider account with the address the provider confirmed
  // for it (AUTH-004 / INV-AUTHZ-053). The read honours the confirmed-at filter
  // the query text must carry and is keyed by subject, so a swapped subject
  // sees its own confirmed address, never the invitee's.
  const authUsers = [
    { id: NEW_ADMIN, email: ADMIN_EMAIL, email_confirmed_at: NOW },
    { id: OPERATOR, email: OPERATOR_EMAIL, email_confirmed_at: NOW },
  ];
  const confirmedAddressRead = jest.fn(
    (sql: { sql: string; values: unknown[] }, ...bound: unknown[]) => {
      // The published duty-rule reads (FR-017) are the grant store's to answer.
      if (isDutyRuleRead(sql)) return db.$queryRaw(sql, ...bound);
      const confirmedOnly = /email_confirmed_at\s+IS\s+NOT\s+NULL/i.test(
        sql.sql,
      );
      return Promise.resolve(
        authUsers
          .filter(
            (u) =>
              sql.values.includes(u.id) &&
              (!confirmedOnly || u.email_confirmed_at !== null),
          )
          .map((u) => ({ email: u.email })),
      );
    },
  );
  const store = {
    ...db,
    $queryRaw: confirmedAddressRead,
    tenants: table(
      [
        { id: TENANT_A, status: 'active', is_active: true },
        { id: TENANT_B, status: 'active', is_active: true },
        { id: TENANT_RESTRICTED, status: 'restricted', is_active: false },
        { id: TENANT_GONE, status: 'decommissioned', is_active: false },
      ],
      [],
    ),
    tenant_restrictions: table([], []),
    entitlement_suspensions: table([], []),
    tenant_cancellations: table([], []),
    // FR-075: acceptance asks whether this tenant was provisioned for the invitee.
    tenant_provisioning_intents: table([], []),
    public_users: publicUsers,
    identity_invitations: Object.assign(invitations, {
      updateMany: jest.fn(
        async (a: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = invitations.rows.filter((r) => matches(r, a.where));
          hits.forEach((r) => Object.assign(r, a.data));
          return { count: hits.length };
        },
      ),
    }),
  };
  // Like Prisma, a throw inside the callback rolls every table back.
  store.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => {
    const tables = Object.values(store).filter(
      (t): t is { rows: Record<string, unknown>[] } =>
        Array.isArray((t as { rows?: unknown })?.rows),
    );
    const snapshot = tables.map((t) => t.rows.map((r) => ({ ...r })));
    try {
      return await fn(store);
    } catch (error) {
      tables.forEach((t, i) => t.rows.splice(0, t.rows.length, ...snapshot[i]));
      throw error;
    }
  }) as never;
  const tokens: string[] = [];
  const ports = {
    ...roleGrantInvitationPorts(asRoot(store as never) as never, () => NOW),
    deliver: async (a: { token: string }) => {
      tokens.push(a.token);
      return 'sent' as const;
    },
  };
  const issue = (
    over: Record<string, unknown> = {},
    who: PlatformInvitationActor = OP,
    tenant = TENANT_A,
  ) =>
    issuePlatformAdministratorInvitation(
      { prisma: store as never, ports },
      who,
      tenant,
      {
        intent_id: INTENT,
        leaf_school_id: SCHOOL_A,
        contact_email: ADMIN_EMAIL,
        ...over,
      } as never,
      NOW,
    );
  const accept = (token: string, subjectId = NEW_ADMIN, email = ADMIN_EMAIL) =>
    acceptIdentityInvitation(
      { prisma: store as never, ports, refusalFloorMs: 0 },
      { subjectId, tenantId: null, verifiedEmail: email, now: NOW },
      { intent_id: '66666666-6666-4666-8666-666666666666', token } as never,
    );
  return { db: store, issue, accept, tokens, invitations };
}

const written = (w: ReturnType<typeof world>) => ({
  rows: w.invitations.rows.length,
  tokens: w.tokens.length,
  audits: w.db.audit_logs.rows.length,
});
async function refused(
  w: ReturnType<typeof world>,
  run: () => Promise<unknown>,
  code?: ErrorCode,
) {
  const before = written(w);
  await expect(run()).rejects.toMatchObject(code ? { code } : {});
  expect(written(w)).toEqual(before);
}

describe('BP-INVITATION-ISSUE-001 FR-020 operator issues the first school administrator invitation (INV-AUTHZ-044)', () => {
  it('BP-INVITATION-ISSUE-001 FR-020 / BP-GRANT-ISSUE-001 FR-009: the operator invites into a valid tenant and leaf, the tenant-less invitee accepts, becomes a member of the tenant, and the new administrator issues a teacher grant through the tenant route', async () => {
    const w = world();
    const issued = await w.issue();
    expect(issued.state).toBe('pending');
    expect(w.invitations.rows[0]).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      issued_by: OPERATOR,
      capability_ceiling_ref: PLATFORM_INVITED_CEILING_REF,
      state: 'pending',
    });
    expect(w.invitations.rows[0].token_hash).toBe(
      hashInvitationToken(w.tokens[0]),
    );
    expect(w.db.audit_logs.rows.map((r) => r.action)).toContain(
      'identity.invitation.issued',
    );
    // No role exists until acceptance.
    expect(
      w.db.access_grants.rows.filter((g) => g.principal_id === NEW_ADMIN),
    ).toHaveLength(0);

    const accepted = await w.accept(w.tokens[0]);
    expect(
      w.db.access_grants.rows.find((g) => g.id === accepted.grant_id),
    ).toMatchObject({
      principal_id: NEW_ADMIN,
      role: 'school_administrator',
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      scope_kind: 'SCHOOL',
      granted_by: OPERATOR,
    });

    // The membership the request path derives the tenant from is now live.
    const profile = w.db.profiles.rows.find((p) => p.id === NEW_ADMIN)!;
    expect(profile.tenant_id).toBe(TENANT_A);
    // Once bound, the invitee's own profile yields its public.users mirror in
    // the invited tenant, and the acceptance audit fact names it as actor.
    expect(w.db.public_users.rows).toEqual([
      expect.objectContaining({
        id: NEW_ADMIN,
        tenant_id: TENANT_A,
        email: ADMIN_EMAIL,
      }),
    ]);
    expect(
      w.db.audit_logs.rows.find(
        (r) => r.action === 'identity.invitation.accepted',
      ),
    ).toMatchObject({ user_id: NEW_ADMIN, tenant_id: TENANT_A });
    const teacher = await issueRoleGrant(
      asRoot(w.db as never),
      actor(NEW_ADMIN, profile.tenant_id as string),
      {
        intent_id: '77777777-7777-4777-8777-777777777777',
        principal_id: STAFF,
        role: 'teacher',
        organization_id: SCHOOL_A,
      } as never,
      NOW,
    );
    expect(teacher).toMatchObject({ role: 'teacher', principal_id: STAFF });
  });

  it('BP-INVITATION-ISSUE-001 FR-020: a retried intent returns the first outcome and a changed body under the same intent conflicts', async () => {
    const w = world();
    const first = await w.issue();
    const again = await w.issue();
    expect(again.id).toBe(first.id);
    expect(w.invitations.rows).toHaveLength(1);
    await expect(
      w.issue({ contact_email: 'other@school.example' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('BP-INVITATION-ISSUE-001 FR-025: missing aal2, an impersonated session and a non-operator are refused before any row', async () => {
    const w = world();
    await refused(
      w,
      () => w.issue({}, { ...OP, aal2: false }),
      ErrorCode.AUTH_MFA_REQUIRED,
    );
    await refused(
      w,
      () => w.issue({}, { ...OP, impersonated: true }),
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    );
    seedGrant(w.db as never, {}); // a school administrator (not an operator)
    await refused(
      w,
      () =>
        w.issue(
          {},
          {
            principalId: '2b000000-0000-4000-8000-00000000002b',
            impersonated: false,
            aal2: true,
          },
        ),
      ErrorCode.ACCESS_AUTHORITY_DENIED,
    );
  });

  it('BP-TENANT-RESTRICT-001 FR-022: an unknown tenant, a restricted tenant and a tenant under an in-force restriction is refused before any row', async () => {
    const w = world();
    await refused(
      w,
      () => w.issue({}, OP, TENANT_UNKNOWN),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
    await refused(
      w,
      () => w.issue({}, OP, TENANT_RESTRICTED),
      ErrorCode.TENANT_RESTRICTED,
    );
    // A decommissioned tenant with a valid-looking leaf is not found.
    await refused(
      w,
      () => w.issue({ leaf_school_id: SCHOOL_GONE }, OP, TENANT_GONE),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
    // restricted by an in-force restriction record while the tenant row still says active
    w.db.tenant_restrictions.rows.push({
      id: 'r1',
      tenant_id: TENANT_A,
      state: 'in_force',
      effective_at: new Date(NOW.getTime() - 1000),
      lift_effective_at: null,
    });
    await refused(w, () => w.issue(), ErrorCode.TENANT_RESTRICTED);
  });

  it('BP-SCHOOL-CREATE-001 FR-014 (ADR-006): a leaf school of another tenant, a group root and an unknown school are refused before any row', async () => {
    const w = world();
    await refused(
      w,
      () => w.issue({ leaf_school_id: SCHOOL_B }),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
    await refused(
      w,
      () => w.issue({ leaf_school_id: '1d000000-0000-4000-8000-00000000001d' }),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
    await refused(
      w,
      () => w.issue({ leaf_school_id: '1f000000-0000-4000-8000-00000000001f' }),
      ErrorCode.ACCESS_GRANT_NOT_FOUND,
    );
  });

  it('BP-INVITATION-ISSUE-001 FR-020: the operator cannot invite themselves, at issue or at acceptance', async () => {
    const w = world();
    await refused(
      w,
      () => w.issue({ contact_email: ` ${OPERATOR_EMAIL.toUpperCase()} ` }),
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
    );
    // Even if a row existed for the operator's own subject, acceptance writes no grant.
    await w.issue();
    await expect(
      w.accept(w.tokens[0], OPERATOR, ADMIN_EMAIL),
    ).rejects.toBeDefined();
    expect(
      w.db.access_grants.rows.filter((g) => g.role === 'school_administrator'),
    ).toHaveLength(0);
  });

  it('BP-GRANT-ISSUE-001 FR-009: only school_administrator can be invited this way: the DTO has no role or ceiling input and a non-administrator ceiling is refused at acceptance', async () => {
    const dto = plainToInstance(PlatformAdministratorInvitationIssueDto, {
      intent_id: INTENT,
      leaf_school_id: SCHOOL_A,
      contact_email: ADMIN_EMAIL,
      capability_ceiling_ref: 'ceiling:teacher',
      role: 'teacher',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'capability_ceiling_ref',
      'role',
    ]);

    const w = world();
    await w.issue();
    expect(w.invitations.rows[0].capability_ceiling_ref).toBe(
      'ceiling:school_administrator',
    );
    // A teacher ceiling on an operator-issued invitation is outside the operator's delegation.
    w.invitations.rows[0].capability_ceiling_ref = 'ceiling:teacher';
    await expect(w.accept(w.tokens[0])).rejects.toBeDefined();
    expect(
      w.db.access_grants.rows.filter((g) => g.principal_id === NEW_ADMIN),
    ).toHaveLength(0);
  });

  it('BP-INVITATION-ACCEPT-001 FR-019: an operator who lost the platform grant before acceptance cannot complete the invitation', async () => {
    const w = world();
    await w.issue();
    const grant = w.db.access_grants.rows.find(
      (g) => g.role === 'platform_operator',
    )!;
    grant.effective_to = new Date(NOW.getTime() - 1000);
    await expect(w.accept(w.tokens[0])).rejects.toBeDefined();
    expect(
      w.db.access_grants.rows.filter((g) => g.principal_id === NEW_ADMIN),
    ).toHaveLength(0);
  });

  it('BP-INVITATION-ACCEPT-001 FR-019 (feature 82): a published duty rule still refuses the first administrator grant and the invitation stays pending', async () => {
    const w = world();
    await w.issue();
    w.db.dutyRules.platform = [pairWithin('school_administrator')];
    // A refused grant rule rolls the acceptance back with this answer.
    await expect(w.accept(w.tokens[0])).rejects.toMatchObject({
      response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
    });
    expect(
      w.db.access_grants.rows.filter((g) => g.principal_id === NEW_ADMIN),
    ).toHaveLength(0);
    expect(w.invitations.rows[0].state).toBe('pending');
  });

  it('BP-TENANT-RESTRICT-001 FR-022 / BP-INVITATION-ACCEPT-001 FR-019: a tenant restricted after issue refuses acceptance inside the transaction and creates no grant', async () => {
    const w = world();
    await w.issue();
    w.db.tenants.rows.find((t) => t.id === TENANT_A)!.status = 'restricted';
    await expect(w.accept(w.tokens[0])).rejects.toBeDefined();
    expect(
      w.db.access_grants.rows.filter((g) => g.principal_id === NEW_ADMIN),
    ).toHaveLength(0);
    expect(w.invitations.rows[0].state).toBe('pending');
    expect(w.db.public_users.rows).toHaveLength(0);
    // a lifted restriction lets the same invitation through
    w.db.tenants.rows.find((t) => t.id === TENANT_A)!.status = 'active';
    await expect(w.accept(w.tokens[0])).resolves.toMatchObject({
      invitation_id: expect.any(String),
    });
  });

  it('BP-INVITATION-ISSUE-001 FR-025: every refusal writes one control-plane audit fact with the outcome code and the operator id only; a success writes none', async () => {
    const w = world();
    await expect(w.issue({}, { ...OP, aal2: false })).rejects.toBeDefined();
    await expect(
      w.issue({ contact_email: 'someone@school.example' }, OP, TENANT_UNKNOWN),
    ).rejects.toBeDefined();
    expect(w.db.control_plane_audit_facts.rows).toHaveLength(2);
    expect(
      w.db.control_plane_audit_facts.rows.map((r) => [
        r.action,
        r.outcome_code,
        r.actor_id,
      ]),
    ).toEqual([
      [
        'identity.platform_invitation.refused',
        ErrorCode.AUTH_MFA_REQUIRED,
        OPERATOR,
      ],
      [
        'identity.platform_invitation.refused',
        ErrorCode.ACCESS_GRANT_NOT_FOUND,
        OPERATOR,
      ],
    ]);
    expect(JSON.stringify(w.db.control_plane_audit_facts.rows)).not.toMatch(
      /school\.example|TENANT_UNKNOWN|0e000000/,
    );
    await w.issue();
    expect(w.db.control_plane_audit_facts.rows).toHaveLength(2);
  });
  it('BP-INVITATION-ACCEPT-001 FR-019: an invitee whose profile was bound to another tenant before the transaction gets the generic refusal and nothing is written', async () => {
    const w = world();
    await w.issue();
    const invitee = w.db.profiles.rows.find((p) => p.id === NEW_ADMIN)!;
    // Bound elsewhere after the pre-check read the session as tenant-less.
    invitee.tenant_id = TENANT_B;
    const grantsBefore = w.db.access_grants.rows.length;
    await expect(w.accept(w.tokens[0])).rejects.toBeDefined();
    expect(w.db.profiles.rows.find((p) => p.id === NEW_ADMIN)!.tenant_id).toBe(
      TENANT_B,
    );
    expect(w.db.access_grants.rows.length).toBe(grantsBefore);
    expect(w.invitations.rows[0].state).toBe('pending');
    expect(w.db.public_users.rows).toHaveLength(0);
  });
});
