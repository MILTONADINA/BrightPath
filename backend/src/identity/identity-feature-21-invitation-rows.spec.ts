import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';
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
import {
  INVITATION_REFUSAL_REASONS,
  type InvitationRefusalReason,
} from './identity-invitation-refusal.helper';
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
 * Feature 21 invitation row proofs (FR-019, FR-020, FR-025, FR-026), one title
 * per row. The invitation helpers and the OWNER-GRANT-001 ports run for real
 * over an in-memory grant store; only the database tables and the delivery
 * provider are doubles.
 */
const ENV = {
  ENCRYPTION_KEY: 'k-test-01',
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
const HOUR = 3_600_000;

const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...saved };
});

interface Args {
  data?: Record<string, unknown>;
}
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
  const refusals: string[] = [];
  const tx = {
    identity_invitations: {
      create: jest.fn((args: { data: Record<string, unknown> }) => {
        created.push(args.data);
        return Promise.resolve({
          id: 'inv-1',
          state: 'pending',
          expires_at: args.data.expires_at,
          version: 1,
        });
      }),
      updateMany: jest.fn((_args: Args) => Promise.resolve({ count: 1 })),
    },
    ...auditFactsTableFake(),
    audit_logs: {
      create: jest.fn((args: Args) => {
        const type = String(args.data?.resource_type ?? '');
        if (type.startsWith('identity.invitation.refused:'))
          refusals.push(type);
        return Promise.resolve({});
      }),
    },
    ...mirrorTables(TENANT_A),
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
    access_grant_events: store.access_grant_events,
    access_duty_conflicts: store.access_duty_conflicts,
    $queryRaw: confirmedEmailAndDutyReads(store, INVITEE_EMAIL),
    organizations: store.organizations,
    // INV-AUTHZ-044: acceptance re-reads the tenant lifecycle inside the
    // transaction; this harness's tenant is live and unrestricted.
    tenants: {
      findUnique: jest.fn(async () => ({
        id: TENANT_A,
        status: 'active',
        is_active: true,
      })),
    },
    tenant_restrictions: { findMany: jest.fn(async () => []) },
    entitlement_suspensions: { findMany: jest.fn(async () => []) },
    tenant_cancellations: { findFirst: jest.fn(async () => null) },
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
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) =>
      Promise.resolve(fn(lockingTx(tx))),
    ),
  };
  return { store, tx, prisma, created, refusals };
}
type Harness = ReturnType<typeof harness>;

const seedInviter = (store: Harness['store'], over = {}) =>
  seedGrant(store, {
    effective_from: new Date(NOW.getTime() - 86_400_000),
    ...over,
  });

function realPorts(
  store: Harness['store'],
  deliver: InvitationPolicyPorts['deliver'] = () => Promise.resolve('sent'),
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
const acceptBody = { intent_id: INTENT, token: TOKEN };

const asText = (e: unknown) => {
  const x = e as { getStatus(): number; getResponse(): unknown };
  return `${x.getStatus()} ${JSON.stringify(x.getResponse())}`;
};

async function accept(
  h: Harness,
  row: unknown,
  s = session,
  inviterGrant: Record<string, unknown> | null = {},
  floorMs = 0,
) {
  if (inviterGrant) seedInviter(h.store, inviterGrant);
  h.prisma.identity_invitations.findUnique.mockResolvedValue(row);
  return acceptIdentityInvitation(
    {
      prisma: h.prisma as never,
      ports: realPorts(h.store),
      refusalFloorMs: floorMs,
    },
    s,
    acceptBody,
  ).then(
    (v) => `ok ${JSON.stringify(v)}`,
    (e: unknown) => asText(e),
  );
}

describe('BP-INVITATION-ISSUE-001 FR-020 issue one hashed, scope-bound pending invitation', () => {
  it('BP-INVITATION-ISSUE-001 FR-020: the issue stores only a hash of a high-entropy secret, binds it to one leaf, one ceiling and a configured expiry, and creates no account or grant', async () => {
    const h = harness();
    seedInviter(h.store);
    const deliver = jest.fn(() => Promise.resolve('sent' as const));
    await issueIdentityInvitation(
      { prisma: h.prisma as never, ports: realPorts(h.store, deliver) },
      ctx([SCHOOL_A]),
      issueBody(),
    );
    const delivered = deliver.mock.calls[0] as unknown as [{ token: string }];
    const token = delivered[0].token;
    expect(token.length).toBeGreaterThanOrEqual(32);
    const row = h.created[0];
    expect(row).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      issued_by: ADMIN,
      capability_ceiling_ref: 'ceiling:teacher',
      token_hash: hashInvitationToken(token),
      intended_contact_digest: digestInvitationContact(INVITEE),
    });
    expect((row.expires_at as Date).toISOString()).toBe(
      new Date(NOW.getTime() + 72 * HOUR).toISOString(),
    );
    expect(JSON.stringify(row)).not.toContain(token);
    expect(JSON.stringify(row)).not.toMatch(/invitee|example/i);
    expect(h.store.access_grants.rows).toHaveLength(1);

    // The expiry follows the reviewed configuration, not a code constant.
    process.env.BFF_INVITATION_EXPIRY_SECONDS = String(2 * 3600);
    process.env.BFF_SETUP_LINK_SECONDS = String(2 * 3600);
    const short = harness();
    seedInviter(short.store);
    await issueIdentityInvitation(
      { prisma: short.prisma as never, ports: realPorts(short.store) },
      ctx([SCHOOL_A]),
      issueBody(),
    );
    expect((short.created[0].expires_at as Date).getTime()).toBe(
      NOW.getTime() + 2 * HOUR,
    );
  });

  it('BP-INVITATION-ISSUE-001 FR-020: escalation, a sibling leaf, quota, duplicate contact and delivery failure create nothing usable and never reveal another identity', async () => {
    const deliver = jest.fn(() => Promise.resolve('sent' as const));
    const h = harness();
    seedInviter(h.store);
    const deps = {
      prisma: h.prisma as never,
      ports: realPorts(h.store, deliver),
    };
    await expect(
      issueIdentityInvitation(
        deps,
        ctx([SCHOOL_A]),
        issueBody({ capability_ceiling_ref: 'ceiling:platform_operator' }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    await expect(
      issueIdentityInvitation(
        deps,
        ctx([SCHOOL_A]),
        issueBody({ organization_id: SCHOOL_A2 }),
      ),
    ).rejects.toThrow('This action is not permitted.');
    h.prisma.identity_invitations.count.mockResolvedValueOnce(20);
    await expect(
      issueIdentityInvitation(deps, ctx([SCHOOL_A]), issueBody()),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_QUOTA });
    expect(h.created).toHaveLength(0);
    expect(deliver).not.toHaveBeenCalled();

    const dup = harness();
    seedInviter(dup.store);
    dup.tx.identity_invitations.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const duplicate = await issueIdentityInvitation(
      { prisma: dup.prisma as never, ports: realPorts(dup.store, deliver) },
      ctx([SCHOOL_A]),
      issueBody(),
    ).catch((e: unknown) => e);
    const failed = harness();
    seedInviter(failed.store);
    const undelivered = await issueIdentityInvitation(
      {
        prisma: failed.prisma as never,
        ports: realPorts(failed.store, () => Promise.resolve('failed')),
      },
      ctx([SCHOOL_A]),
      issueBody(),
    ).catch((e: unknown) => e);
    expect(asText(duplicate)).toBe(asText(undelivered));
    expect(asText(duplicate)).toContain(
      ErrorCode.IDENTITY_INVITATION_NOT_ISSUED,
    );
    expect(deliver).not.toHaveBeenCalled();
    expect(
      failed.tx.identity_invitations.updateMany.mock.calls[0][0],
    ).toMatchObject({ data: { state: 'withdrawn' } });
  });
});

describe('BP-INVITATION-ACCEPT-001 FR-019 bind one identity ceremony to one current invitation', () => {
  it('BP-INVITATION-ACCEPT-001 FR-019: one current invitation binds the verified session subject to exactly the invited role and leaf, never a forged subject or a widened grant', async () => {
    const h = harness();
    const forged = { ...acceptBody, subject_id: 's-evil', role: 'admin' };
    seedInviter(h.store);
    h.prisma.identity_invitations.findUnique.mockResolvedValue(pending());
    const out = await acceptIdentityInvitation(
      {
        prisma: h.prisma as never,
        ports: realPorts(h.store),
        refusalFloorMs: 0,
      },
      session,
      forged as never,
    );
    expect(out.invitation_id).toBe('inv-1');
    const grants = h.store.access_grants.rows.filter(
      (r) => r.principal_id !== ADMIN,
    );
    expect(grants).toEqual([
      expect.objectContaining({
        principal_id: 's-1',
        role: 'teacher',
        organization_id: SCHOOL_A,
        tenant_id: TENANT_A,
      }),
    ]);
    expect(h.tx.identity_invitations.updateMany.mock.calls[0][0]).toMatchObject(
      {
        where: { state: 'pending', version: 1, tenant_id: TENANT_A },
        data: { state: 'consumed', consumed_by_subject: 's-1' },
      },
    );
    // The mirror and the audit actor are the session subject, never the
    // forged body subject.
    expect(h.tx.public_users.rows.map((r) => r.id)).toEqual(['s-1']);
    const accepted = h.tx.audit_logs.create.mock.calls.find(
      (c) => c[0].data?.action === 'identity.invitation.accepted',
    );
    expect(accepted?.[0].data?.user_id).toBe('s-1');
  });

  it('BP-INVITATION-ACCEPT-001 FR-019 (feature 82): a published duty rule still refuses the invited grant', async () => {
    const h = harness();
    h.store.dutyRules.platform = [pairWithin('teacher')];
    const out = await accept(h, pending());
    // A refused grant rule rolls the acceptance back with this answer.
    expect(out).toContain(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(
      h.store.access_grants.rows.filter((r) => r.principal_id !== ADMIN),
    ).toEqual([]);
  });

  it('BP-INVITATION-ACCEPT-001 FR-019: expiry, revocation, replay, wrong subject or tenant, narrowed inviter and a lost race give one refusal and never both a refusal and a grant', async () => {
    const outcomes: string[] = [];
    const cases: Array<
      [unknown, typeof session, Record<string, unknown> | null]
    > = [
      [pending({ expires_at: NOW }), session, {}],
      [pending({ state: 'revoked' }), session, {}],
      [pending({ state: 'consumed', consumed_by_subject: 's-1' }), session, {}],
      [pending(), { ...session, verifiedEmail: 'other@example.org' }, {}],
      [pending(), { ...session, tenantId: 'other-tenant' }, {}],
      [pending(), session, { effective_to: new Date(NOW.getTime() - HOUR) }],
      [null, session, {}],
    ];
    for (const [row, s, grant] of cases) {
      const h = harness();
      outcomes.push(await accept(h, row, s, grant));
      expect(
        h.store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
      ).toHaveLength(0);
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    }
    const lost = harness();
    lost.tx.identity_invitations.updateMany.mockResolvedValueOnce({ count: 0 });
    outcomes.push(await accept(lost, pending()));
    expect(
      lost.store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
    ).toHaveLength(0);
    expect(new Set(outcomes).size).toBe(1);
    expect(outcomes[0]).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
  });
});

describe('BP-INVITATION-ACCEPT-001 FR-025 acceptance honours the configured invitation lifetime', () => {
  it('BP-INVITATION-ACCEPT-001 FR-025: an invitation issued under the configured expiry is usable before it and refused generically at and after it', async () => {
    process.env.BFF_INVITATION_EXPIRY_SECONDS = String(3600);
    process.env.BFF_SETUP_LINK_SECONDS = String(3600);
    const issued = harness();
    seedInviter(issued.store);
    await issueIdentityInvitation(
      { prisma: issued.prisma as never, ports: realPorts(issued.store) },
      ctx([SCHOOL_A]),
      issueBody(),
    );
    const row = pending(issued.created[0]);
    expect((row.expires_at as Date).getTime()).toBe(NOW.getTime() + HOUR);

    const before = await accept(harness(), row, {
      ...session,
      now: new Date(NOW.getTime() + HOUR - 1000),
    });
    expect(before.startsWith('ok')).toBe(true);
    for (const offset of [HOUR, HOUR + 1000, 72 * HOUR]) {
      const late = await accept(harness(), row, {
        ...session,
        now: new Date(NOW.getTime() + offset),
      });
      expect(late).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    }
  });
});

describe('BP-INVITATION-ACCEPT-001 FR-026 every observable refusal is indistinguishable', () => {
  function scenario(
    reason: InvitationRefusalReason,
  ): [unknown, typeof session, Record<string, unknown> | null] {
    switch (reason) {
      case 'expired':
        return [pending({ expires_at: NOW }), session, {}];
      case 'revoked':
        return [pending({ state: 'revoked' }), session, {}];
      case 'consumed':
        return [
          pending({ state: 'consumed', consumed_by_subject: 's-9' }),
          session,
          {},
        ];
      case 'replayed':
        return [
          pending({ state: 'consumed', consumed_by_subject: 's-1' }),
          session,
          {},
        ];
      case 'wrong_subject':
        return [pending(), { ...session, verifiedEmail: 'o@example.org' }, {}];
      case 'wrong_tenant':
        return [pending(), { ...session, tenantId: 'other-tenant' }, {}];
      case 'inviter_narrowed':
        return [
          pending(),
          session,
          { effective_to: new Date(NOW.getTime() - HOUR) },
        ];
      case 'unconfirmed_contact':
        return [pending(), session, {}];
      case 'unknown_token':
        return [null, session, {}];
    }
  }

  it('BP-INVITATION-ACCEPT-001 FR-026: every reason answers the same status, body and registered code and only the internal audit label names the reason', async () => {
    const answers = new Map<string, string>();
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const h = harness();
      const [row, s, grant] = scenario(reason);
      // AUTH-004: the provider holds no confirmed address for the subject.
      if (reason === 'unconfirmed_contact')
        h.tx.$queryRaw.mockResolvedValue([]);
      answers.set(reason, await accept(h, row, s, grant));
      if (reason === 'unknown_token') {
        expect(h.refusals).toEqual([]);
      } else {
        expect(h.refusals).toEqual([`identity.invitation.refused:${reason}`]);
      }
    }
    expect(new Set(answers.values()).size).toBe(1);
    const body = [...answers.values()][0];
    expect(body.startsWith('4')).toBe(true);
    expect(body).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
    for (const reason of INVITATION_REFUSAL_REASONS) {
      expect(body).not.toContain(reason);
    }
  });

  it('BP-INVITATION-ACCEPT-001 FR-026: the p95 of 100 timed samples per reason differs by less than 50 ms across reasons', async () => {
    const FLOOR_MS = 5;
    const p95 = new Map<string, number>();
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const samples: number[] = [];
      for (let i = 0; i < 100; i += 1) {
        const h = harness();
        const [row, s, grant] = scenario(reason);
        if (reason === 'unconfirmed_contact')
          h.tx.$queryRaw.mockResolvedValue([]);
        const started = performance.now();
        await accept(h, row, s, grant, FLOOR_MS);
        samples.push(performance.now() - started);
      }
      samples.sort((a, b) => a - b);
      p95.set(reason, samples[94]);
    }
    const values = [...p95.values()];
    expect(Math.max(...values) - Math.min(...values)).toBeLessThan(50);
    // Every refusal was padded to the floor, so none finished earlier.
    expect(Math.min(...values)).toBeGreaterThanOrEqual(FLOOR_MS - 1);
  }, 60_000);
});

describe('BP-INVITATION-ISSUE-001 FR-026 issue refusals do not reveal whether another identity exists', () => {
  it('BP-INVITATION-ISSUE-001 FR-026: a duplicate pending contact, a concurrent issue and an undeliverable address answer one status, body and code', async () => {
    const uniqueViolation = () =>
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      });
    const answers: string[] = [];
    for (const mode of ['duplicate', 'concurrent', 'undeliverable'] as const) {
      const h = harness();
      seedInviter(h.store);
      if (mode !== 'undeliverable') {
        // The one-pending-per-contact unique index fires for a duplicate
        // contact and for a concurrent issue alike.
        h.tx.identity_invitations.create.mockRejectedValueOnce(
          uniqueViolation(),
        );
      }
      const deliver = jest.fn(() =>
        Promise.resolve(mode === 'undeliverable' ? 'failed' : 'sent'),
      );
      const out = await issueIdentityInvitation(
        {
          prisma: h.prisma as never,
          ports: realPorts(h.store, deliver as never),
        },
        ctx([SCHOOL_A]),
        issueBody(),
      ).catch((e: unknown) => e);
      answers.push(
        out instanceof Error || (out as { getStatus?: unknown }).getStatus
          ? asText(out)
          : `ok ${JSON.stringify(out)}`,
      );
    }
    expect(new Set(answers).size).toBe(1);
    expect(answers[0]).toContain(ErrorCode.IDENTITY_INVITATION_NOT_ISSUED);
  });
});
