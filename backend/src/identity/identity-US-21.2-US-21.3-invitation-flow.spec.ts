import { Test } from '@nestjs/testing';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { confirmedEmailQuery } from './identity-confirmed-email.spec-helper';
import {
  confirmedEmailAndDutyReads,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import {
  digestInvitationContact,
  hashInvitationToken,
} from './identity-invitation-token.helper';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import {
  acceptanceRefusalReason,
  acceptIdentityInvitation,
} from './identity-invitation-accept.helper';
import {
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  seedGrant,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';

/**
 * US-21.2 / FR-020 / FR-025 issue and US-21.3 / FR-019 / FR-026 acceptance on
 * identity_invitations: refusals happen before any row, the secret is stored
 * only hashed, delivery failure withdraws the row, and acceptance yields one
 * generic refusal or one consumption.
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
const ORG = '11111111-1111-4111-8111-111111111111';
const INTENT = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-10T12:00:00.000Z');

const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...saved };
});

function allowAll(
  over: Partial<InvitationPolicyPorts> = {},
): InvitationPolicyPorts {
  return {
    withinInviterCeiling: async () => true,
    separationOfDutyClear: async () => true,
    deliver: async () => 'sent',
    grantOnAcceptance: async () => 'grant-1',
    ...over,
  };
}

type Args = { where?: any; data?: any };
const INVITEE_ID = 's-1';
const INVITEE_EMAIL = 'invitee@example.org';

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

function prismaHarness(inviteeTenant = 't-1') {
  const created: Array<Record<string, unknown>> = [];
  const tx = {
    access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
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
    ...mirrorTables(inviteeTenant),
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
  return { prisma, tx, created };
}

const issueCtx = {
  tenantId: 't-1',
  actorUserId: 'u-1',
  scope: { tenantWide: false, organizationIds: [ORG] },
  now: NOW,
};
const issueBody = {
  intent_id: INTENT,
  organization_id: ORG,
  contact_email: 'Invitee@Example.org',
  capability_ceiling_ref: 'ceiling:teacher',
};

describe('US-21.2 / FR-020 issue', () => {
  it('unconfigured ceiling and separation-of-duty ports refuse before any row', async () => {
    const h = prismaHarness();
    await expect(
      issueIdentityInvitation(
        { prisma: h.prisma as never, ports: UNCONFIGURED_INVITATION_PORTS },
        issueCtx,
        issueBody,
      ),
    ).rejects.toThrow('This action is not permitted.');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a sibling-school leaf is refused before any row', async () => {
    const h = prismaHarness();
    await expect(
      issueIdentityInvitation(
        { prisma: h.prisma as never, ports: allowAll() },
        issueCtx,
        {
          ...issueBody,
          organization_id: '99999999-9999-4999-8999-999999999999',
        },
      ),
    ).rejects.toThrow('This action is not permitted.');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-025: a missing configuration refuses before any row', async () => {
    delete process.env.BFF_INVITATION_EXPIRY_SECONDS;
    const h = prismaHarness();
    await expect(
      issueIdentityInvitation(
        { prisma: h.prisma as never, ports: allowAll() },
        issueCtx,
        issueBody,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONFIG_UNAVAILABLE });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('stores only digests, expiry from configuration, and audits in the same tx', async () => {
    const h = prismaHarness();
    const out = await issueIdentityInvitation(
      { prisma: h.prisma as never, ports: allowAll() },
      issueCtx,
      issueBody,
    );
    const row = h.created[0];
    expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.intended_contact_digest).toBe(
      digestInvitationContact('invitee@example.org'),
    );
    expect(JSON.stringify(row)).not.toMatch(/invitee|example/i);
    expect(out.expires_at).toBe('2026-11-13T12:00:00.000Z');
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('a delivery failure withdraws the pending row and answers neutrally', async () => {
    const h = prismaHarness();
    await expect(
      issueIdentityInvitation(
        {
          prisma: h.prisma as never,
          ports: allowAll({ deliver: async () => 'failed' }),
        },
        issueCtx,
        issueBody,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_NOT_ISSUED });
    expect(h.tx.identity_invitations.updateMany.mock.calls[0][0]).toMatchObject(
      {
        where: { id: 'inv-1', tenant_id: 't-1', state: 'pending' },
        data: { state: 'withdrawn' },
      },
    );
  });

  it('the quota refuses before any row', async () => {
    const h = prismaHarness();
    h.prisma.identity_invitations.count.mockResolvedValueOnce(20);
    await expect(
      issueIdentityInvitation(
        { prisma: h.prisma as never, ports: allowAll() },
        issueCtx,
        issueBody,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_QUOTA });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('US-21.3 / FR-019 / FR-026 acceptance', () => {
  const TOKEN = 'a'.repeat(64);
  function pending(over: Record<string, unknown> = {}) {
    return {
      id: 'inv-1',
      tenant_id: 't-1',
      organization_id: ORG,
      state: 'pending',
      expires_at: new Date(NOW.getTime() + 1000),
      issued_by: 'u-1',
      intended_contact_digest: digestInvitationContact('invitee@example.org'),
      capability_ceiling_ref: 'ceiling:teacher',
      consumed_by_subject: null,
      version: 1,
      ...over,
    };
  }
  const session = {
    subjectId: 's-1',
    tenantId: 't-1',
    verifiedEmail: 'invitee@example.org',
    now: NOW,
  };

  it.each([
    [{ state: 'revoked' }, session, 'revoked'],
    [{ state: 'withdrawn' }, session, 'revoked'],
    [{ state: 'consumed', consumed_by_subject: 's-1' }, session, 'replayed'],
    [{ state: 'consumed', consumed_by_subject: 's-2' }, session, 'consumed'],
    [{ expires_at: NOW }, session, 'expired'],
    [{}, { ...session, tenantId: 't-2' }, 'wrong_tenant'],
    [{}, { ...session, verifiedEmail: 'other@example.org' }, 'wrong_subject'],
    [{}, { ...session, verifiedEmail: null }, 'wrong_subject'],
  ])('classifies %p internally', (over, s, reason) => {
    expect(acceptanceRefusalReason(pending(over) as never, s)).toBe(reason);
  });

  async function outward(
    row: unknown,
    ports: InvitationPolicyPorts,
    s = session,
  ) {
    const h = prismaHarness();
    h.prisma.identity_invitations.findUnique.mockResolvedValue(row);
    try {
      await acceptIdentityInvitation({ prisma: h.prisma as never, ports }, s, {
        intent_id: INTENT,
        token: TOKEN,
      });
      return 'accepted';
    } catch (error) {
      const e = error as { getStatus(): number; getResponse(): unknown };
      return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
    }
  }

  it('every refusal is byte-identical outward', async () => {
    const results = await Promise.all([
      outward(null, allowAll()),
      outward(pending({ state: 'revoked' }), allowAll()),
      outward(pending({ expires_at: NOW }), allowAll()),
      outward(pending(), allowAll(), { ...session, tenantId: 't-2' }),
      outward(pending(), allowAll(), {
        ...session,
        verifiedEmail: 'x@example.org',
      }),
      outward(pending(), allowAll({ withinInviterCeiling: async () => false })),
    ]);
    expect(new Set(results).size).toBe(1);
    expect(results[0]).toContain(ErrorCode.IDENTITY_INVITATION_REFUSED);
  });

  it('looks the invitation up by the keyed hash only', async () => {
    const h = prismaHarness();
    h.prisma.identity_invitations.findUnique.mockResolvedValue(null);
    await expect(
      acceptIdentityInvitation(
        { prisma: h.prisma as never, ports: allowAll() },
        session,
        { intent_id: INTENT, token: TOKEN },
      ),
    ).rejects.toBeDefined();
    expect(
      h.prisma.identity_invitations.findUnique.mock.calls[0][0].where,
    ).toEqual({
      token_hash: hashInvitationToken(TOKEN),
    });
  });

  it('a lost compare-and-set (concurrent accept or revoke) is the generic refusal', async () => {
    const h = prismaHarness();
    h.prisma.identity_invitations.findUnique.mockResolvedValue(pending());
    h.tx.identity_invitations.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      acceptIdentityInvitation(
        { prisma: h.prisma as never, ports: allowAll() },
        session,
        { intent_id: INTENT, token: TOKEN },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_REFUSED });
  });

  // OWNER-GRANT-001 (decided Option A): the grant template now exists. An
  // invitation naming a first-school school role yields that role's grant
  // through the grant store; any other ceiling (an unknown role, or the
  // platform operator, which is never issued by invitation) still rolls the
  // acceptance back: no bare accept.
  function grantStoreSetup() {
    const h = prismaHarness(TENANT_A);
    const store = grantStoreFake();
    // ADMIN administers SCHOOL_A from before this spec's clock.
    seedGrant(store, { effective_from: new Date(NOW.getTime() - 86_400_000) });
    Object.assign(h.tx, {
      access_grants: store.access_grants,
      access_grant_revocations: store.access_grant_revocations,
      access_grant_events: store.access_grant_events,
      access_duty_conflicts: store.access_duty_conflicts,
      $queryRaw: confirmedEmailAndDutyReads(store, INVITEE_EMAIL),
      organizations: store.organizations,
      $executeRaw: store.$executeRaw,
    });
    const ports: InvitationPolicyPorts = {
      ...roleGrantInvitationPorts(store as never, () => NOW),
      deliver: async () => 'sent',
    };
    return { h, store, ports };
  }
  const grantRow = (capability_ceiling_ref: string) =>
    pending({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      issued_by: ADMIN,
      capability_ceiling_ref,
    });
  const grantSession = { ...session, tenantId: TENANT_A };

  it.each(['teacher', 'finance_preparer', 'finance_approver'])(
    'with the decided grant template, accepting a %s invitation issues exactly that grant',
    async (role) => {
      const { h, store, ports } = grantStoreSetup();
      h.prisma.identity_invitations.findUnique.mockResolvedValue(
        grantRow(`ceiling:${role}`),
      );
      const out = await acceptIdentityInvitation(
        { prisma: h.prisma as never, ports },
        grantSession,
        { intent_id: INTENT, token: TOKEN },
      );
      const issued = store.access_grants.rows.filter(
        (r) => r.principal_id === 's-1',
      );
      expect(issued).toEqual([
        expect.objectContaining({ id: out.grant_id, role, granted_by: ADMIN }),
      ]);
      expect(h.tx.public_users.rows).toEqual([
        expect.objectContaining({ id: 's-1', tenant_id: TENANT_A }),
      ]);
    },
  );

  it('feature 82 FR-019: a published duty rule still refuses the invited grant and rolls the acceptance back', async () => {
    const { h, store, ports } = grantStoreSetup();
    store.dutyRules.platform = [pairWithin('teacher')];
    h.prisma.identity_invitations.findUnique.mockResolvedValue(
      grantRow('ceiling:teacher'),
    );
    const module = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: h.prisma }],
    }).compile();
    await expect(
      acceptIdentityInvitation(
        { prisma: module.get(PrismaService), ports },
        grantSession,
        { intent_id: INTENT, token: TOKEN },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(
      store.access_grants.rows.filter((r) => r.principal_id === 's-1'),
    ).toEqual([]);
  });

  it.each(['ceiling:librarian', 'ceiling:platform_operator', 'teacher'])(
    'a ceiling naming no first-school school role (%s) still rolls back (no bare accept)',
    async (ref) => {
      const { h, store, ports } = grantStoreSetup();
      h.prisma.identity_invitations.findUnique.mockResolvedValue(grantRow(ref));
      await expect(
        acceptIdentityInvitation(
          {
            prisma: h.prisma as never,
            ports: { ...ports, withinInviterCeiling: async () => true },
          },
          grantSession,
          { intent_id: INTENT, token: TOKEN },
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
      expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
      expect(store.access_grants.rows).toHaveLength(1);
    },
  );

  it('one consumption yields one grant and one audit fact', async () => {
    const h = prismaHarness();
    h.prisma.identity_invitations.findUnique.mockResolvedValue(pending());
    const out = await acceptIdentityInvitation(
      { prisma: h.prisma as never, ports: allowAll() },
      session,
      { intent_id: INTENT, token: TOKEN },
    );
    expect(out).toEqual({ invitation_id: 'inv-1', grant_id: 'grant-1' });
    expect(h.tx.identity_invitations.updateMany.mock.calls[0][0]).toMatchObject(
      {
        where: { id: 'inv-1', tenant_id: 't-1', state: 'pending', version: 1 },
        data: { state: 'consumed', consumed_by_subject: 's-1', version: 2 },
      },
    );
    expect(h.tx.audit_logs.create).toHaveBeenCalledTimes(1);
    // The audit actor is the invitee's newly created public.users mirror.
    expect(h.tx.public_users.rows).toEqual([
      expect.objectContaining({
        id: 's-1',
        tenant_id: 't-1',
        email: 'invitee@example.org',
      }),
    ]);
    expect(h.tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'identity.invitation.accepted',
      user_id: 's-1',
    });
  });
});
