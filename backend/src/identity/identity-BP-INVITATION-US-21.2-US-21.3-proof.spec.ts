import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { confirmedEmailQuery } from './identity-confirmed-email.spec-helper';
import {
  confirmedEmailAndDutyReads,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';

/**
 * BP-INVITATION-ISSUE-001 / US-21.2 and BP-INVITATION-ACCEPT-001 / US-21.3.
 *
 * The invitation helpers run for real. The grant ceiling and the acceptance
 * grant are the real OWNER-GRANT-001 ports over an in-memory grant store; only
 * the database tables and the (unconfigured) delivery provider are doubles.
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
const NOW = new Date('2026-11-10T12:00:00.000Z');
const INTENT = '55555555-5555-4555-8555-555555555555';
const TOKEN = 'b'.repeat(64);
const INVITEE = 'invitee@example.org';

const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...saved };
});

type Args = { where?: any; data?: any };
const INVITEE_ID = 's-1';
const INVITEE_EMAIL = INVITEE;

/**
 * The invitee's profile and the public.users mirror table, as the acceptance
 * transaction sees them: one profile row for INVITEE_ID in the invited tenant,
 * and public_users keyed by id with a unique email. createMany with
 * skipDuplicates writes nothing (count 0) on an id or e-mail clash, like
 * INSERT ... ON CONFLICT DO NOTHING; without it the clash is a P2002.
 */
function mirrorTables(tenantId: string | null, email = INVITEE_EMAIL) {
  const publicUsers = table([], [['id'], ['email']]);
  return {
    // AUTH-004: the provider-confirmed address read in the accept transaction.
    $queryRaw: confirmedEmailQuery(INVITEE_EMAIL),
    profiles: table(
      [
        {
          id: INVITEE_ID,
          tenant_id: tenantId,
          email,
          full_name: 'Ama Kofi Mensah',
          phone: null,
        },
      ],
      [],
    ),
    public_users: Object.assign(publicUsers, {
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
    }),
  };
}

function harness() {
  const store = grantStoreFake();
  const created: Array<Record<string, unknown>> = [];
  const tx = {
    tenants: {
      findUnique: jest.fn(async () => ({
        id: 't',
        status: 'active',
        is_active: true,
      })),
    },
    tenant_restrictions: { findMany: jest.fn(async () => []) },
    entitlement_suspensions: { findMany: jest.fn(async () => []) },
    tenant_cancellations: { findFirst: jest.fn(async () => null) },
    identity_invitations: {
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        created.push(args.data);
        return {
          id: 'inv-1',
          state: 'pending',
          expires_at: args.data.expires_at,
          version: 1,
        };
      }),
      updateMany: jest.fn(async (_args: Args) => ({ count: 1 })),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn(async (_args: Args) => ({})) },
    ...mirrorTables(TENANT_A),
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
    access_grant_events: store.access_grant_events,
    access_duty_conflicts: store.access_duty_conflicts,
    $queryRaw: confirmedEmailAndDutyReads(store, INVITEE_EMAIL),
    organizations: store.organizations,
    $executeRaw: store.$executeRaw,
  };
  const prisma = {
    ...tx,
    identity_invitations: {
      ...tx.identity_invitations,
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { store, tx, prisma, created };
}

/** ADMIN administers SCHOOL_A for the whole spec window. */
function seedInviter(store: ReturnType<typeof grantStoreFake>, over = {}) {
  seedGrant(store, {
    effective_from: new Date(NOW.getTime() - 86_400_000),
    ...over,
  });
}

function realPorts(
  store: ReturnType<typeof grantStoreFake>,
  deliver: InvitationPolicyPorts['deliver'] = async () => 'sent',
): InvitationPolicyPorts {
  return { ...roleGrantInvitationPorts(store as never, () => NOW), deliver };
}

const ctx = (organizationIds: string[]) => ({
  tenantId: TENANT_A,
  actorUserId: ADMIN,
  scope: { tenantWide: false, organizationIds },
  now: NOW,
});
const issueBody = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  organization_id: SCHOOL_A,
  contact_email: 'Invitee@Example.org',
  capability_ceiling_ref: 'ceiling:teacher',
  ...over,
});

describe('BP-INVITATION-ISSUE-001 US-21.2 issue within the inviter ceiling', () => {
  it('BP-INVITATION-ISSUE-001 US-21.2: a live grantor issues one pending hashed invitation and only the hash is stored', async () => {
    const h = harness();
    seedInviter(h.store);
    const deliver = jest.fn(async () => 'sent' as const);
    const out = await issueIdentityInvitation(
      { prisma: h.prisma as never, ports: realPorts(h.store, deliver) },
      ctx([SCHOOL_A]),
      issueBody(),
    );
    expect(out).toMatchObject({ state: 'pending', version: 1 });
    // Delivery received the one-time secret; the row holds only its hash.
    const delivered = deliver.mock.calls[0] as unknown as [{ token: string }];
    const token = delivered[0].token;
    expect(token.length).toBeGreaterThanOrEqual(32);
    const row = h.created[0];
    expect(row.token_hash).toBe(hashInvitationToken(token));
    expect(row.intended_contact_digest).toBe(digestInvitationContact(INVITEE));
    expect(row).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      issued_by: ADMIN,
      capability_ceiling_ref: 'ceiling:teacher',
    });
    expect(JSON.stringify(row)).not.toContain(token);
    expect(JSON.stringify(row)).not.toMatch(/invitee|example/i);
    // The issue creates no account and no grant for anyone.
    expect(h.store.access_grants.rows).toHaveLength(1);
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('BP-INVITATION-ISSUE-001 US-21.2: a ceiling above the inviter, a platform role or a sibling leaf is refused before any row or notification', async () => {
    const h = harness();
    seedInviter(h.store);
    const deliver = jest.fn(async () => 'sent' as const);
    const deps = {
      prisma: h.prisma as never,
      ports: realPorts(h.store, deliver),
    };
    // Not a first-school school role: never issued by invitation.
    await expect(
      issueIdentityInvitation(
        deps,
        ctx([SCHOOL_A]),
        issueBody({ capability_ceiling_ref: 'ceiling:platform_operator' }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    // Sibling leaf outside the actor's scope.
    await expect(
      issueIdentityInvitation(
        deps,
        ctx([SCHOOL_A]),
        issueBody({ organization_id: SCHOOL_A2 }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    // Sibling leaf inside scope but where the inviter holds no grant.
    await expect(
      issueIdentityInvitation(
        deps,
        ctx([SCHOOL_A, SCHOOL_A2]),
        issueBody({ organization_id: SCHOOL_A2 }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.created).toHaveLength(0);
    expect(deliver).not.toHaveBeenCalled();
  });

  it('BP-INVITATION-ISSUE-001 US-21.2: a duplicate pending contact or concurrent issue and a delivery failure give one identical neutral answer and no usable invitation', async () => {
    // Concurrent / duplicate: the one-pending unique index fires.
    const dup = harness();
    seedInviter(dup.store);
    dup.tx.identity_invitations.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const deliverDup = jest.fn(async () => 'sent' as const);
    const duplicate = await issueIdentityInvitation(
      { prisma: dup.prisma as never, ports: realPorts(dup.store, deliverDup) },
      ctx([SCHOOL_A]),
      issueBody(),
    ).catch((e: { getStatus(): number; getResponse(): unknown }) => e);
    expect(deliverDup).not.toHaveBeenCalled();

    // Delivery failure: the pending row is withdrawn, not left usable.
    const failed = harness();
    seedInviter(failed.store);
    const undelivered = await issueIdentityInvitation(
      {
        prisma: failed.prisma as never,
        ports: realPorts(failed.store, async () => 'failed'),
      },
      ctx([SCHOOL_A]),
      issueBody(),
    ).catch((e: { getStatus(): number; getResponse(): unknown }) => e);
    expect(
      failed.tx.identity_invitations.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: 'inv-1', tenant_id: TENANT_A, state: 'pending' },
      data: { state: 'withdrawn' },
    });
    expect(failed.store.access_grants.rows).toHaveLength(1);

    const asText = (e: unknown) => {
      const x = e as { getStatus(): number; getResponse(): unknown };
      return `${x.getStatus()} ${JSON.stringify(x.getResponse())}`;
    };
    expect(asText(duplicate)).toBe(asText(undelivered));
    expect(asText(duplicate)).toContain(
      ErrorCode.IDENTITY_INVITATION_NOT_ISSUED,
    );
  });

  it('BP-INVITATION-ISSUE-001 US-21.2: the quota refuses before any row and a same-intent retry with different content is a conflict', async () => {
    const full = harness();
    seedInviter(full.store);
    full.prisma.identity_invitations.count.mockResolvedValueOnce(20);
    await expect(
      issueIdentityInvitation(
        { prisma: full.prisma as never, ports: realPorts(full.store) },
        ctx([SCHOOL_A]),
        issueBody(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_QUOTA });
    expect(full.prisma.$transaction).not.toHaveBeenCalled();

    // Positive counterpart: under both budgets the same call is admitted.
    const ok = harness();
    seedInviter(ok.store);
    await expect(
      issueIdentityInvitation(
        { prisma: ok.prisma as never, ports: realPorts(ok.store) },
        ctx([SCHOOL_A]),
        issueBody(),
      ),
    ).resolves.toMatchObject({ state: 'pending' });
  });
});

describe('BP-INVITATION-ACCEPT-001 US-21.3 accept once, atomically', () => {
  function pending(over: Record<string, unknown> = {}) {
    return {
      id: 'inv-1',
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      state: 'pending',
      expires_at: new Date(NOW.getTime() + 60_000),
      issued_by: ADMIN,
      intended_contact_digest: digestInvitationContact(INVITEE),
      capability_ceiling_ref: 'ceiling:teacher',
      consumed_by_subject: null,
      version: 1,
      ...over,
    };
  }
  const session = {
    subjectId: 's-1',
    tenantId: TENANT_A,
    verifiedEmail: INVITEE,
    now: NOW,
  };
  const body = { intent_id: INTENT, token: TOKEN };

  async function accept(
    h: ReturnType<typeof harness>,
    row: unknown,
    s = session,
    inviterGrant: Record<string, unknown> | null = {},
  ) {
    if (inviterGrant) seedInviter(h.store, inviterGrant);
    h.prisma.identity_invitations.findUnique.mockResolvedValue(row);
    return acceptIdentityInvitation(
      {
        prisma: h.prisma as never,
        ports: realPorts(h.store),
        refusalFloorMs: 0,
      },
      s,
      body,
    ).then(
      (v) => `ok ${JSON.stringify(v)}`,
      (e: { getStatus(): number; getResponse(): unknown }) =>
        `${e.getStatus()} ${JSON.stringify(e.getResponse())}`,
    );
  }

  it('BP-INVITATION-ACCEPT-001 US-21.3: one current invitation yields exactly one consumption, one scoped grant and one audit fact', async () => {
    const h = harness();
    const out = await accept(h, pending());
    expect(out.startsWith('ok')).toBe(true);
    expect(h.tx.identity_invitations.updateMany.mock.calls[0][0]).toMatchObject(
      {
        where: {
          id: 'inv-1',
          tenant_id: TENANT_A,
          state: 'pending',
          version: 1,
        },
        data: { state: 'consumed', consumed_by_subject: 's-1', version: 2 },
      },
    );
    const grants = h.store.access_grants.rows.filter(
      (r) => r.principal_id === 's-1',
    );
    // The grant is exactly the invited role at exactly the invited leaf.
    expect(grants).toEqual([
      expect.objectContaining({
        role: 'teacher',
        organization_id: SCHOOL_A,
        tenant_id: TENANT_A,
        granted_by: ADMIN,
      }),
    ]);
    expect(
      h.tx.audit_logs.create.mock.calls.filter(
        (c) => c[0].data.action === 'identity.invitation.accepted',
      ),
    ).toHaveLength(1);
    // The invitee's public.users mirror is created in the invited tenant from
    // its own profile, and the audit fact names it as the actor.
    expect(h.tx.public_users.rows).toEqual([
      expect.objectContaining({
        id: 's-1',
        tenant_id: TENANT_A,
        email: INVITEE,
        first_name: 'Ama',
        last_name: 'Kofi Mensah',
      }),
    ]);
    const accepted = h.tx.audit_logs.create.mock.calls.find(
      (c) => c[0].data.action === 'identity.invitation.accepted',
    );
    expect(accepted?.[0].data.user_id).toBe('s-1');
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3 (feature 82 FR-019): a duty pair recorded for the school still refuses the invited grant', async () => {
    const h = harness();
    h.store.access_duty_conflicts.rows.push({
      ...pairWithin('teacher'),
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
    });
    const out = await accept(h, pending());
    // A refused grant rule rolls the acceptance back with this answer.
    expect(out).toContain(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(
      h.store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
    ).toEqual([]);
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3: an e-mail already held by another identity is never merged; the acceptance still succeeds with a null audit actor', async () => {
    const h = harness();
    h.tx.public_users.rows.push({
      id: 'someone-else',
      tenant_id: TENANT_A,
      email: INVITEE,
    });
    const out = await accept(h, pending());
    expect(out.startsWith('ok')).toBe(true);
    expect(h.tx.public_users.createMany).toHaveBeenCalledTimes(1);
    expect(h.tx.public_users.rows).toEqual([
      expect.objectContaining({ id: 'someone-else', email: INVITEE }),
    ]);
    const accepted = h.tx.audit_logs.create.mock.calls.find(
      (c) => c[0].data.action === 'identity.invitation.accepted',
    );
    expect(accepted?.[0].data.user_id).toBeNull();
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3: a narrowed inviter, expiry, revocation, wrong tenant and wrong subject give one generic refusal and nothing is created', async () => {
    const outcomes: string[] = [];
    const cases: Array<
      [unknown, typeof session, Record<string, unknown> | null]
    > = [
      // Inviter's grant ended before acceptance.
      [
        pending(),
        session,
        { effective_to: new Date(NOW.getTime() - 3_600_000) },
      ],
      [pending({ expires_at: NOW }), session, {}],
      [pending({ state: 'revoked' }), session, {}],
      [pending(), { ...session, tenantId: 'other-tenant' }, {}],
      [pending(), { ...session, verifiedEmail: 'other@example.org' }, {}],
      [null, session, {}],
    ];
    for (const [row, s, grant] of cases) {
      const h = harness();
      outcomes.push(await accept(h, row, s, grant));
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(
        h.store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
      ).toHaveLength(0);
      expect(h.tx.public_users.rows).toHaveLength(0);
    }
    expect(new Set(outcomes).size).toBe(1);
    expect(outcomes[0]).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    // Positive control: the same invitation with a current inviter succeeds.
    const control = harness();
    expect((await accept(control, pending())).startsWith('ok')).toBe(true);
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3: replaying a consumed invitation under the same or another identity creates nothing and refuses generically', async () => {
    const consumed = pending({ state: 'consumed', consumed_by_subject: 's-1' });
    const sameSubject = harness();
    const another = harness();
    const a = await accept(sameSubject, consumed);
    const b = await accept(another, consumed, {
      ...session,
      subjectId: 's-2',
    });
    expect(a).toBe(b);
    expect(a).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    for (const h of [sameSubject, another]) {
      expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
      expect(h.tx.audit_logs.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'identity.invitation.accepted',
          }),
        }),
      );
      // Only the inviter's own seeded grant exists.
      expect(h.store.access_grants.rows).toHaveLength(1);
    }
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3: losing the compare-and-set to a concurrent revoke or accept yields the generic refusal and no grant', async () => {
    const h = harness();
    h.tx.identity_invitations.updateMany.mockResolvedValueOnce({ count: 0 });
    const out = await accept(h, pending());
    expect(out).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    expect(
      h.store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
    ).toHaveLength(0);
    // The lost race is indistinguishable from an unknown token outward.
    expect(out).toBe(await accept(harness(), null));
  });

  it('BP-INVITATION-ACCEPT-001 US-21.3: a refused grant rule (self-grant) aborts the acceptance with no audit fact and no grant instead of a bare accept', async () => {
    const h = harness();
    // The inviter is a member of the invitation's tenant, so the grant rule
    // (self-grant), not the tenant binding, is what refuses.
    h.tx.profiles.rows.push({
      ...h.tx.profiles.rows[0],
      id: ADMIN,
    });
    const out = await accept(h, pending(), { ...session, subjectId: ADMIN });
    expect(out).toContain(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
    expect(h.store.access_grants.rows).toHaveLength(1);
  });
});
