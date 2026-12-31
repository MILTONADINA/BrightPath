import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';
import { Test } from '@nestjs/testing';
import {
  isDutyRuleRead,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  ADMIN,
  asRoot,
  grantStoreFake,
  matches,
  NOW,
  SCHOOL_A,
  seedGrant,
  STAFF,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import { PrismaService } from '../prisma/prisma.service';

/**
 * AUTH-004 / F3: the token `email` claim is a hint, never proof that the
 * caller controls the mailbox. Acceptance needs the provider's own confirmed
 * address for the subject, read inside the accept transaction. An account
 * that signed up with the invitee's address and never confirmed it (the
 * provider admits that when confirmations are off) is refused with the
 * generic answer and nothing is consumed, granted or mirrored.
 */
const saved = { ...process.env };
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'test-only-key';
});
afterEach(() => {
  process.env = { ...saved };
});

const TOKEN = 'a'.repeat(64);
const INTENT = '55555555-5555-4555-8555-555555555555';
const INVITEE = 'invitee@example.org';
const OTHER = 'someone-else@example.org';

type Row = Record<string, unknown>;
type RawSql = { sql: string; values: unknown[] };
interface AuthUser {
  id: string;
  email: string;
  email_confirmed_at: Date | null;
}

/** The provider row for the subject as the auth schema would hold it. */
function setup(authUser: AuthUser | null, tenantId: string | null = TENANT_A) {
  const store = grantStoreFake();
  seedGrant(store, { effective_from: new Date(NOW.getTime() - 86_400_000) });
  const profiles = Object.assign(
    table(
      [
        {
          id: STAFF,
          tenant_id: tenantId,
          email: INVITEE,
          full_name: 'Ama Mensah',
          phone: null,
        },
      ],
      [],
    ),
    {
      updateMany: jest.fn(
        (a: { where: Row; data: Row }): Promise<{ count: number }> => {
          const hit = profiles.rows.filter((r) => matches(r, a.where));
          for (const r of hit) Object.assign(r, a.data);
          return Promise.resolve({ count: hit.length });
        },
      ),
    },
  );
  const publicUsers = Object.assign(table([], [['id']]), {
    createMany: jest.fn((a: { data: Row }) => {
      publicUsers.rows.push(a.data);
      return Promise.resolve({ count: 1 });
    }),
  });
  const queries: string[] = [];
  const values: unknown[][] = [];
  const tx = {
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ id: 't', status: 'active', is_active: true }),
      ),
    },
    tenant_restrictions: { findMany: jest.fn(() => Promise.resolve([])) },
    entitlement_suspensions: { findMany: jest.fn(() => Promise.resolve([])) },
    tenant_cancellations: { findFirst: jest.fn(() => Promise.resolve(null)) },
    identity_invitations: {
      updateMany: jest.fn((_a: unknown) => Promise.resolve({ count: 1 })),
    },
    audit_logs: store.audit_logs,
    access_grants: store.access_grants,
    access_grant_revocations: store.access_grant_revocations,
    access_grant_events: store.access_grant_events,
    access_duty_conflicts: store.access_duty_conflicts,
    organizations: store.organizations,
    $executeRaw: store.$executeRaw,
    // auth.users read: the double honours the confirmed-at filter the query
    // text must carry (asserted below), so an unconfirmed row is invisible.
    // The published duty-rule reads (FR-017) are the grant store's to answer.
    $queryRaw: jest.fn((sql: RawSql, ...bound: unknown[]) => {
      if (isDutyRuleRead(sql)) return store.$queryRaw(sql, ...bound);
      queries.push(sql.sql);
      values.push(sql.values);
      const wantsConfirmed = /email_confirmed_at\s+IS\s+NOT\s+NULL/i.test(
        sql.sql,
      );
      const visible =
        authUser &&
        sql.values.includes(authUser.id) &&
        (!wantsConfirmed || authUser.email_confirmed_at !== null);
      return Promise.resolve(visible ? [{ email: authUser.email }] : []);
    }),
    profiles,
    public_users: publicUsers,
  };
  const found = jest.fn<Promise<Row | null>, [unknown]>();
  const prisma = {
    identity_invitations: { findUnique: found },
    audit_logs: store.audit_logs,
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) =>
      fn(lockingTx(tx)),
    ),
  };
  const ports: InvitationPolicyPorts = {
    ...roleGrantInvitationPorts(asRoot(store), () => NOW),
    deliver: () => Promise.resolve('sent'),
  };
  const staffGrants = () =>
    store.access_grants.rows.filter((r) => r.principal_id === STAFF);
  return {
    store,
    tx,
    prisma,
    ports,
    found,
    queries,
    values,
    publicUsers,
    staffGrants,
  };
}

const invitation = (): Row => ({
  id: 'inv-1',
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  state: 'pending',
  expires_at: new Date(NOW.getTime() + 60_000),
  issued_by: ADMIN,
  intended_contact_digest: digestInvitationContact(INVITEE),
  capability_ceiling_ref: 'ceiling:teacher',
  purpose: 'staff',
  relationship_id: null,
  consumed_by_subject: null,
  version: 1,
});

async function run(
  h: ReturnType<typeof setup>,
  claim: string | null,
  tenantId: string | null = TENANT_A,
) {
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: h.prisma }],
  }).compile();
  return acceptIdentityInvitation(
    { prisma: module.get(PrismaService), ports: h.ports, refusalFloorMs: 0 },
    { subjectId: STAFF, tenantId, verifiedEmail: claim, now: NOW },
    { intent_id: INTENT, token: TOKEN },
  );
}

async function outward(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
    return 'accepted';
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): unknown };
    return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
  }
}

const refusalLabels = (h: ReturnType<typeof setup>): unknown[] =>
  h.store.audit_logs.rows
    .filter((r) => r.action === 'identity.invitation.refused')
    .map((r) => r.resource_type);

describe('AUTH-004 invitation acceptance needs the provider-confirmed address', () => {
  it('refuses an account whose matching address is unconfirmed, generic answer, nothing consumed', async () => {
    const h = setup({ id: STAFF, email: INVITEE, email_confirmed_at: null });
    h.found.mockResolvedValue(invitation());
    const answer = await outward(() => run(h, INVITEE));
    const unknown = setup(null);
    unknown.found.mockResolvedValue(null);
    expect(answer).toBe(await outward(() => run(unknown, INVITEE)));
    expect(answer).not.toBe('accepted');
    expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(h.tx.profiles.updateMany).not.toHaveBeenCalled();
    expect(h.staffGrants()).toEqual([]);
    expect(h.publicUsers.rows).toEqual([]);
    expect(
      h.store.audit_logs.rows.filter(
        (r) => r.action === 'identity.invitation.accepted',
      ),
    ).toEqual([]);
    expect(refusalLabels(h)).toEqual([
      'identity.invitation.refused:unconfirmed_contact',
    ]);
  });

  it('reads the confirmed fact server-side, scoped to the subject, in the transaction', async () => {
    const h = setup({
      id: STAFF,
      email: INVITEE,
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.found.mockResolvedValue(invitation());
    await run(h, INVITEE);
    expect(h.queries).toHaveLength(1);
    expect(h.queries[0]).toMatch(/auth\.users/);
    expect(h.queries[0]).toMatch(/email_confirmed_at\s+IS\s+NOT\s+NULL/i);
    expect(h.queries[0]).toMatch(/deleted_at\s+IS\s+NULL/i);
    expect(h.queries[0]).toMatch(/banned_until\s+IS\s+NULL/i);
    expect(h.queries[0]).toMatch(/id\s*=\s*\?::uuid/);
    expect(h.values).toEqual([[STAFF]]);
  });

  it('accepts when the provider confirmed the invitee address', async () => {
    const h = setup({
      id: STAFF,
      email: INVITEE,
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.found.mockResolvedValue(invitation());
    const out = await run(h, INVITEE);
    expect(h.tx.identity_invitations.updateMany).toHaveBeenCalledTimes(1);
    expect(h.staffGrants()).toEqual([
      expect.objectContaining({ id: out.grant_id, principal_id: STAFF }),
    ]);
  });

  it('accepts a confirmed address whose case differs from the invitation contact', async () => {
    const h = setup({
      id: STAFF,
      email: 'Invitee@Example.org',
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.found.mockResolvedValue(invitation());
    await expect(run(h, 'invitee@example.org')).resolves.toEqual(
      expect.objectContaining({ invitation_id: 'inv-1' }),
    );
  });

  it('FR-019: a published duty rule still refuses the grant of a confirmed invitee', async () => {
    const h = setup({
      id: STAFF,
      email: INVITEE,
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.store.dutyRules.platform = [pairWithin('teacher')];
    h.found.mockResolvedValue(invitation());
    // A refused grant rule rolls the acceptance back with this answer.
    await expect(run(h, INVITEE)).rejects.toMatchObject({
      response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
    });
    expect(h.staffGrants()).toEqual([]);
  });

  it('refuses a confirmed address that differs from the invitation contact even when the token claim matches', async () => {
    const h = setup({
      id: STAFF,
      email: OTHER,
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.found.mockResolvedValue(invitation());
    expect(await outward(() => run(h, INVITEE))).not.toBe('accepted');
    expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(h.staffGrants()).toEqual([]);
    expect(h.tx.profiles.updateMany).not.toHaveBeenCalled();
    expect(h.publicUsers.rows).toEqual([]);
    expect(refusalLabels(h)).toEqual([
      'identity.invitation.refused:wrong_subject',
    ]);
  });

  it('refuses a mismatching token claim as before, without reading the provider', async () => {
    const h = setup({
      id: STAFF,
      email: INVITEE,
      email_confirmed_at: new Date(NOW.getTime() - 1000),
    });
    h.found.mockResolvedValue(invitation());
    expect(await outward(() => run(h, OTHER))).not.toBe('accepted');
    expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(refusalLabels(h)).toEqual([
      'identity.invitation.refused:wrong_subject',
    ]);
  });

  it('refuses a subject with no provider row', async () => {
    const h = setup(null);
    h.found.mockResolvedValue(invitation());
    expect(await outward(() => run(h, INVITEE))).not.toBe('accepted');
    expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(refusalLabels(h)).toEqual([
      'identity.invitation.refused:unconfirmed_contact',
    ]);
  });

  it.each([null, OTHER])(
    'does not bind a tenant-less account with provider address %s',
    async (email) => {
      const h = setup(
        {
          id: STAFF,
          email: email ?? INVITEE,
          email_confirmed_at: email ? NOW : null,
        },
        null,
      );
      h.found.mockResolvedValue(invitation());
      await expect(run(h, INVITEE, null)).rejects.toMatchObject({
        response: { code: ErrorCode.IDENTITY_INVITATION_REFUSED },
      });
      expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
      expect(h.tx.profiles.updateMany).not.toHaveBeenCalled();
      expect(h.tx.profiles.rows[0].tenant_id).toBeNull();
      expect(h.staffGrants()).toEqual([]);
      expect(h.publicUsers.rows).toEqual([]);
    },
  );
});
