import type { ArgumentMetadata } from '@nestjs/common';
import {
  confirmedEmailAndDutyReads,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { ErrorCode } from '../common/errors/error-codes';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  ADMIN,
  grantStoreFake,
  matches,
  NOW,
  SCHOOL_A,
  SCHOOL_A2,
  SCHOOL_B,
  seedGrant,
  STAFF,
  table,
  TENANT_A,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import { IdentityInvitationAcceptDto } from './dto/identity-invitation.dto';
import type { InvitationPolicyPorts } from './identity-invitation.ports';

/**
 * G6.3 / INV-TENANCY-001/002/013: an invitation is bound to its own tenant and
 * school when accepted. The grant is written only for the tenant and school of
 * the STORED invitation row, never for the session, a path or the body; a
 * mismatching session is refused with the answer of an unknown token and
 * writes nothing. The chain under test is the real accept helper + the real
 * grant port + the real grant write path over the in-memory grant store.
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
const EMAIL = 'invitee@example.org';

type Row = Record<string, unknown>;

function setup(profileTenant: string | null) {
  const store = grantStoreFake();
  seedGrant(store, { effective_from: new Date(NOW.getTime() - 86_400_000) });
  const profiles = Object.assign(
    table(
      [
        {
          id: STAFF,
          tenant_id: profileTenant,
          email: EMAIL,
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
    $queryRaw: confirmedEmailAndDutyReads(store, EMAIL),
    profiles,
    public_users: publicUsers,
  };
  const found = jest.fn<Promise<Row | null>, [unknown]>();
  const prisma = {
    identity_invitations: { findUnique: found },
    audit_logs: store.audit_logs,
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const ports: InvitationPolicyPorts = {
    ...roleGrantInvitationPorts(store as never, () => NOW),
    deliver: () => Promise.resolve('sent'),
  };
  const writes = () => ({
    grants: store.access_grants.rows.length,
    events: store.access_grant_events.rows.length,
    audit: store.audit_logs.rows.length,
    mirrors: publicUsers.rows.length,
  });
  return { store, tx, prisma, ports, profiles, found, writes };
}

const invitation = (over: Row = {}): Row => ({
  id: 'inv-1',
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  state: 'pending',
  expires_at: new Date(NOW.getTime() + 60_000),
  issued_by: ADMIN,
  intended_contact_digest: digestInvitationContact(EMAIL),
  capability_ceiling_ref: 'ceiling:teacher',
  purpose: 'staff',
  relationship_id: null,
  consumed_by_subject: null,
  version: 1,
  ...over,
});

const session = (tenantId: string | null) => ({
  subjectId: STAFF,
  tenantId,
  verifiedEmail: EMAIL,
  now: NOW,
});

type Harness = ReturnType<typeof setup>;

async function accept(
  h: Harness,
  tenantId: string | null,
  body: { intent_id: string; token: string } = {
    intent_id: INTENT,
    token: TOKEN,
  },
) {
  return acceptIdentityInvitation(
    { prisma: h.prisma as never, ports: h.ports, refusalFloorMs: 0 },
    session(tenantId),
    body,
  );
}

/** Status and body of the outward answer, or "accepted". */
async function outward(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
    return 'accepted';
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): unknown };
    return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
  }
}

/** Audit facts that exist only when an acceptance or a grant committed. */
function acceptedFacts(h: Harness): unknown[] {
  return h.store.audit_logs.rows.filter(
    (r) =>
      r.action === 'identity.invitation.accepted' ||
      r.action === 'access.role_grant.issued_on_invitation',
  );
}

async function unknownTokenAnswer(): Promise<string> {
  const h = setup(TENANT_A);
  h.found.mockResolvedValue(null);
  return outward(() => accept(h, TENANT_A));
}

describe('G6.3 invitation acceptance binds the grant to the invitation tenant', () => {
  it('(a) an invitation of tenant A accepted by a tenant B session is refused like an unknown token and writes nothing', async () => {
    const h = setup(TENANT_B);
    h.found.mockResolvedValue(invitation());
    const before = h.writes();
    const answer = await outward(() => accept(h, TENANT_B));
    expect(answer).toBe(await unknownTokenAnswer());
    expect(answer).not.toBe('accepted');
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(h.profiles.updateMany).not.toHaveBeenCalled();
    expect(h.writes().grants).toBe(before.grants);
    expect(h.writes().events).toBe(before.events);
    expect(h.writes().mirrors).toBe(before.mirrors);
  });

  it('(b) a tenant-less session is bound to the invitation tenant and granted only there', async () => {
    const h = setup(null);
    h.found.mockResolvedValue(invitation());
    const out = await accept(h, null);
    const granted = h.store.access_grants.rows.filter(
      (r) => r.principal_id === STAFF,
    );
    expect(granted).toEqual([
      expect.objectContaining({
        id: out.grant_id,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        role: 'teacher',
      }),
    ]);
    expect(h.profiles.rows[0].tenant_id).toBe(TENANT_A);
    expect(h.profiles.updateMany.mock.calls[0][0].where).toEqual({
      id: STAFF,
      OR: [{ tenant_id: null }, { tenant_id: TENANT_A }],
    });
  });

  it('(b) a tenant-less claim whose profile already belongs to tenant B is refused like an unknown token and grants nothing', async () => {
    const h = setup(TENANT_B);
    h.found.mockResolvedValue(invitation());
    const before = h.writes();
    const answer = await outward(() => accept(h, null));
    expect(answer).toBe(await unknownTokenAnswer());
    expect(h.profiles.rows[0].tenant_id).toBe(TENANT_B);
    expect(h.writes().grants).toBe(before.grants);
    expect(h.writes().events).toBe(before.events);
    expect(h.writes().mirrors).toBe(before.mirrors);
    expect(acceptedFacts(h)).toEqual([]);
  });

  it('(b) a session claiming tenant A whose stored profile belongs to tenant B is refused like an unknown token and grants nothing', async () => {
    const h = setup(TENANT_B);
    h.found.mockResolvedValue(invitation());
    const before = h.writes();
    const answer = await outward(() => accept(h, TENANT_A));
    expect(answer).toBe(await unknownTokenAnswer());
    expect(h.writes().grants).toBe(before.grants);
    expect(h.writes().events).toBe(before.events);
    expect(h.writes().mirrors).toBe(before.mirrors);
    expect(acceptedFacts(h)).toEqual([]);
  });

  it('(e) FR-019: a duty pair recorded for the tenant still refuses the grant', async () => {
    const h = setup(TENANT_A);
    h.store.access_duty_conflicts.rows.push({
      ...pairWithin('teacher'),
      tenant_id: TENANT_A,
      organization_id: null,
    });
    h.found.mockResolvedValue(invitation());
    const before = h.writes();
    // A refused grant rule rolls the acceptance back with this answer.
    await expect(accept(h, TENANT_A)).rejects.toMatchObject({
      response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
    });
    expect(h.writes().grants).toBe(before.grants);
    expect(h.writes().events).toBe(before.events);
  });

  it('(c) a tenant or school named in the body is never read: the stored row decides the grant', async () => {
    const h = setup(TENANT_A);
    h.found.mockResolvedValue(invitation());
    const hostile = {
      intent_id: INTENT,
      token: TOKEN,
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
      school_id: SCHOOL_B,
    };
    await accept(h, TENANT_A, hostile);
    expect(h.found.mock.calls[0][0]).toMatchObject({
      where: { token_hash: expect.stringMatching(/^[0-9a-f]{64}$/) },
    });
    expect(Object.keys(h.found.mock.calls[0][0] as object)).not.toContain(
      'tenant_id',
    );
    expect(
      h.store.access_grants.rows.filter((r) => r.principal_id === STAFF),
    ).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
      }),
    ]);
  });

  it('(c) the request pipe refuses a body that names a tenant or school', async () => {
    const meta: ArgumentMetadata = {
      type: 'body',
      metatype: IdentityInvitationAcceptDto,
    };
    const pipe = new BrightPathValidationPipe();
    await expect(
      pipe.transform(
        { intent_id: INTENT, token: TOKEN, tenant_id: TENANT_B },
        meta,
      ),
    ).rejects.toBeDefined();
    await expect(
      pipe.transform(
        { intent_id: INTENT, token: TOKEN, organization_id: SCHOOL_B },
        meta,
      ),
    ).rejects.toBeDefined();
  });

  it('(d) an invitation for school 1 grants school 1 only, even when the inviter also administers school 2', async () => {
    const h = setup(TENANT_A);
    seedGrant(h.store, {
      organization_id: SCHOOL_A2,
      effective_from: new Date(NOW.getTime() - 86_400_000),
    });
    h.found.mockResolvedValue(invitation({ organization_id: SCHOOL_A }));
    await accept(h, TENANT_A);
    expect(
      h.store.access_grants.rows
        .filter((r) => r.principal_id === STAFF)
        .map((r) => r.organization_id),
    ).toEqual([SCHOOL_A]);
  });

  it('(d) an inviter who administers only school 2 cannot have an invitation for school 1 accepted', async () => {
    const h = setup(TENANT_A);
    h.store.access_grants.rows.length = 0;
    seedGrant(h.store, {
      organization_id: SCHOOL_A2,
      effective_from: new Date(NOW.getTime() - 86_400_000),
    });
    h.found.mockResolvedValue(invitation({ organization_id: SCHOOL_A }));
    const before = h.writes();
    const answer = await outward(() => accept(h, TENANT_A));
    expect(answer).toBe(await unknownTokenAnswer());
    expect(h.writes().grants).toBe(before.grants);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });
});
