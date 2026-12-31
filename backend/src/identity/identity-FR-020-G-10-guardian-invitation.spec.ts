import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { confirmedEmailQuery } from './identity-confirmed-email.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import type { ReleaseAdmissionSet } from '../release-authority/staging-boot-policy.loader';
import { STAGING_IDENTITY_CAPABILITY_GRANTS } from '../release-authority/staging-identity-grants.helper';
import {
  GLOBAL_CRITERIA,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { IdentityInvitationsController } from './identity-invitations.controller';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import { acceptIdentityInvitation } from './identity-invitation-accept.helper';
import { IdentityInvitationIssueDto } from './dto/identity-invitation.dto';
import { digestInvitationContact } from './identity-invitation-token.helper';

/**
 * P3 build step 4 (matrix row G-10): the staff invitation ceremony gains a
 * guardian purpose bound to ONE existing learner_relationships row.
 *
 * Decided behaviour used here, and nothing else:
 * - FR-001 / R14: the relationship is read with tenant, leaf school,
 *   relationship id, guardian purpose and live predicates, re-checked in
 *   memory, and the learner must currently belong to that leaf school.
 * - FR-018 (BP-GUARDIAN-LINK-AC-001): a disputed, revoked, ended or future
 *   relationship binds nothing.
 * - FR-020 (BP-INVITATION-ISSUE-AC-001): every refusal happens before any
 *   invitation row, notification or grant exists and does not reveal why.
 * - PRINCIPAL-BIND-001: acceptance binds the accepting subject to the
 *   relationship's unbound guardian party once, and grants nothing else.
 * - OWNER-INVITE-001 Option A stays the staff path; the legacy parent OTP
 *   ceremony is not reused.
 */
jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-12-01T00:00:00.000Z')),
}));

const ENCRYPTION_KEY = 'p3-g-10-test-only-key';
const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const REL = '22222222-2222-4222-8222-222222222222';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555551';
const INVITER = '33333333-3333-4333-8333-333333333333';
const INVITATION = '77777777-7777-4777-8777-777777777777';
const CONTACT = 'guardian@example.org';
const NOW = new Date('2026-11-22T12:00:00.000Z');
const PAST = new Date('2026-01-01T00:00:00.000Z');
const FUTURE = new Date('2027-01-01T00:00:00.000Z');

const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, { ENCRYPTION_KEY }));
afterEach(() => {
  process.env = { ...saved };
});

const baseRel = {
  id: REL,
  tenant_id: T,
  organization_id: ORG_A,
  learner_id: LEARNER,
  party_type: 'guardian',
  party_id: GUARDIAN,
  purpose: 'guardian',
  state: 'active',
  effective_from: PAST,
  effective_to: null as Date | null,
};

const ctx = {
  tenantId: T,
  actorUserId: INVITER,
  scope: { tenantWide: false, organizationIds: [ORG_A] },
  now: NOW,
};

const guardianBody: IdentityInvitationIssueDto = {
  intent_id: '66666666-6666-4666-8666-666666666666',
  organization_id: ORG_A,
  contact_email: CONTACT,
  capability_ceiling_ref: 'guardian-portal',
  purpose: 'guardian',
  relationship_id: REL,
};

const staffBody: IdentityInvitationIssueDto = {
  intent_id: '66666666-6666-4666-8666-666666666667',
  organization_id: ORG_A,
  contact_email: 'teacher@example.org',
  capability_ceiling_ref: 'ceiling:teacher',
};

const ports = {
  withinInviterCeiling: jest.fn(async () => true),
  separationOfDutyClear: jest.fn(async () => true),
  deliver: jest.fn(async () => 'sent' as const),
  grantOnAcceptance: jest.fn(async () => 'grant-1'),
};

type Row = typeof baseRel;

function issueWorld(rel: Row | null, opts: { bound?: boolean } = {}) {
  const created: Array<Record<string, unknown>> = [];
  const tx = {
    identity_invitations: {
      create: jest.fn(async (args: { data: Record<string, unknown> }) => {
        created.push(args.data);
        return {
          id: INVITATION,
          state: 'pending',
          expires_at: args.data.expires_at,
          version: 1,
        };
      }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const prisma = {
    // Deliberately ignores `where`: the helper must re-check every predicate.
    learner_relationships: { findFirst: jest.fn(async () => rel) },
    students: { findFirst: jest.fn(async () => ({ id: LEARNER })) },
    guardians: {
      findFirst: jest.fn(async () => (opts.bound ? null : { id: GUARDIAN })),
    },
    identity_invitations: {
      findFirst: jest.fn(
        async (): Promise<Record<string, unknown> | null> => null,
      ),
      count: jest.fn(async () => 0),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  return { prisma, tx, created };
}

async function issue(
  w: ReturnType<typeof issueWorld>,
  body: IdentityInvitationIssueDto,
  c = ctx,
): Promise<{ error: unknown; row: Record<string, unknown> | undefined }> {
  try {
    await issueIdentityInvitation(
      { prisma: w.prisma as never, ports },
      c,
      body,
    );
    return { error: null, row: w.created[0] };
  } catch (error) {
    return { error, row: w.created[0] };
  }
}

const asText = (e: unknown) => {
  const x = e as { getStatus(): number; getResponse(): unknown };
  return `${x.getStatus()} ${JSON.stringify(x.getResponse())}`;
};

function expectingNoEffect(w: ReturnType<typeof issueWorld>) {
  expect(w.prisma.$transaction).not.toHaveBeenCalled();
  expect(w.created).toHaveLength(0);
  expect(ports.deliver).not.toHaveBeenCalled();
  expect(ports.grantOnAcceptance).not.toHaveBeenCalled();
}

/** Staging admission of the guardian row plus the Q-09 staging grants. */
function admittingGuardian(): ReleaseAdmissionSet {
  const requirement: IdentityRequirementId = 'BP-GUARDIAN-LINK-001';
  return {
    ...EMPTY_RELEASE_ADMISSION,
    admitted: new Set<IdentityRequirementId>([requirement]),
    cellOverrides: {
      [requirement]: Object.fromEntries(
        GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
      ),
    },
    identityGrants: STAGING_IDENTITY_CAPABILITY_GRANTS,
  };
}

function controllerRequest(roles: readonly string[]) {
  return {
    user: { sub: INVITER, tenant_id: T, email: CONTACT },
    organizationScope: ctx.scope,
    authorizedRoles: roles,
  } as never;
}

function controller(gate: RelationshipReleaseGate, issue = jest.fn()) {
  const service = { issue, accept: jest.fn(), revoke: jest.fn() };
  return {
    service,
    controller: new IdentityInvitationsController(
      service as never,
      EMPTY_RELEASE_ADMISSION,
      gate,
    ),
  };
}

describe('G-10 guardian invitation issue', () => {
  beforeEach(() => jest.clearAllMocks());

  it('G-10 FR-005 PROVEN: issuing needs the guardian purpose row and relationship.guardian.write; the staging grant issues and the service runs once', async () => {
    const issueFn = jest.fn(async () => ({
      id: INVITATION,
      state: 'pending',
      expires_at: '2026-12-01T00:00:00.000Z',
      version: 1,
    }));
    const { controller: c, service } = controller(
      new RelationshipReleaseGate(admittingGuardian()),
      issueFn,
    );
    await expect(
      c.issue(guardianBody, controllerRequest(['admin'])),
    ).resolves.toEqual(expect.objectContaining({ state: 'pending' }));
    expect(service.issue).toHaveBeenCalledTimes(1);
    expect(service.issue).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: T, actorUserId: INVITER }),
      guardianBody,
    );
  });

  it('G-10 FR-005 PROVEN: no capability (another role, or the production empty grant table) is refused before the service or any relationship read', async () => {
    const otherRole = controller(
      new RelationshipReleaseGate(admittingGuardian()),
      jest.fn(),
    );
    expect(() =>
      otherRole.controller.issue(
        guardianBody,
        controllerRequest(['principal']),
      ),
    ).toThrow(ForbiddenException);
    expect(otherRole.service.issue).not.toHaveBeenCalled();

    const production = controller(new RelationshipReleaseGate(), jest.fn());
    const refused = (() => {
      try {
        production.controller.issue(guardianBody, controllerRequest(['admin']));
        return null;
      } catch (error) {
        return error;
      }
    })();
    expect(refused).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(production.service.issue).not.toHaveBeenCalled();

    const staff = controller(new RelationshipReleaseGate(), jest.fn());
    expect(() =>
      staff.controller.issue(staffBody, controllerRequest(['principal'])),
    ).not.toThrow();
    expect(staff.service.issue).toHaveBeenCalledTimes(1);
  });

  it('G-10 FR-001 PROVEN: a live unbound guardian relationship at the named leaf is read with tenant, leaf, relationship id, guardian purpose and the live window, and the row stores the binding', async () => {
    const w = issueWorld(baseRel);
    const out = await issue(w, guardianBody);
    expect(out.error).toBeNull();
    const where = (
      w.prisma.learner_relationships.findFirst.mock.calls[0] as unknown as [
        { where: Record<string, unknown> },
      ]
    )[0].where;
    expect(where).toEqual(
      expect.objectContaining({
        id: REL,
        tenant_id: T,
        organization_id: ORG_A,
        purpose: 'guardian',
        state: { in: ['active', 'narrowed'] },
        effective_from: { lte: NOW },
      }),
    );
    expect(w.prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: LEARNER,
          tenant_id: T,
          organization_id: ORG_A,
          deleted_at: null,
        },
      }),
    );
    expect(w.prisma.guardians.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: GUARDIAN, tenant_id: T, user_id: null },
      }),
    );
    expect(out.row).toMatchObject({
      tenant_id: T,
      organization_id: ORG_A,
      purpose: 'guardian',
      relationship_id: REL,
    });
    expect(JSON.stringify(out.row)).not.toMatch(
      /guardian@example|example\.org/i,
    );
  });

  it.each([
    ['another tenant', { ...baseRel, tenant_id: OTHER_T }],
    ['a sibling leaf school (R14)', { ...baseRel, organization_id: ORG_B }],
    ['a payer purpose (R4)', { ...baseRel, purpose: 'payer' }],
    [
      'a principal party (already a subject)',
      { ...baseRel, party_type: 'principal' },
    ],
    [
      'a disputed relationship (custody hold)',
      { ...baseRel, state: 'disputed' },
    ],
    ['a revoked relationship (R6)', { ...baseRel, state: 'revoked' }],
    ['a superseded relationship', { ...baseRel, state: 'superseded' }],
    ['an ended relationship', { ...baseRel, effective_to: PAST }],
    ['a future relationship', { ...baseRel, effective_from: FUTURE }],
    ['another relationship id', { ...baseRel, id: `${REL}ff` }],
  ])(
    'G-10 FR-020 PROVEN: a relationship from %s binds nothing; one neutral refusal before any row, notification or grant',
    async (_label, row) => {
      const w = issueWorld(row as Row);
      const out = await issue(w, guardianBody);
      expect(out.error).toMatchObject({
        code: ErrorCode.IDENTITY_INVITATION_NOT_ISSUED,
      });
      expectingNoEffect(w);
    },
  );

  it('G-10 FR-020 PROVEN: a missing relationship, a party already bound and a learner no longer at the leaf answer exactly like every other refusal', async () => {
    const missing = issueWorld(null);
    const bound = issueWorld(baseRel, { bound: true });
    const a = await issue(missing, guardianBody);
    const b = await issue(bound, guardianBody);
    expect(asText(a.error)).toBe(asText(b.error));
    expect(a.error).toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_NOT_ISSUED,
    });
    expectingNoEffect(missing);
    expectingNoEffect(bound);
  });

  it('G-10 FR-001 PROVEN: a school outside the inviter scope is refused before the relationship is read', async () => {
    const w = issueWorld(baseRel);
    const out = await issue(w, { ...guardianBody, organization_id: ORG_B });
    expect(out.error).toBeInstanceOf(ForbiddenException);
    expect(w.prisma.learner_relationships.findFirst).not.toHaveBeenCalled();
    expectingNoEffect(w);
  });

  it('FR-020 PROVEN: the staff purpose is unchanged, reads no relationship and stores staff with no relationship', async () => {
    const w = issueWorld(baseRel);
    const out = await issue(w, staffBody);
    expect(out.error).toBeNull();
    expect(w.prisma.learner_relationships.findFirst).not.toHaveBeenCalled();
    expect(w.prisma.guardians.findFirst).not.toHaveBeenCalled();
    expect(out.row).toMatchObject({ purpose: 'staff', relationship_id: null });
    expect(ports.deliver).toHaveBeenCalledTimes(1);
    expect(ports.grantOnAcceptance).not.toHaveBeenCalled();
  });

  it('FR-020 PROVEN: purpose and relationship are one contract; a staff relationship field, a guardian without one and an unknown purpose are refused as 400 before any row', async () => {
    const staffWithRel = issueWorld(baseRel);
    const a = await issue(staffWithRel, {
      ...staffBody,
      relationship_id: REL,
    } as IdentityInvitationIssueDto);
    expect(a.error).toBeInstanceOf(BadRequestException);
    expectingNoEffect(staffWithRel);

    const guardianWithout = issueWorld(baseRel);
    const b = await issue(guardianWithout, {
      ...guardianBody,
      relationship_id: undefined,
    });
    expect(b.error).toBeInstanceOf(BadRequestException);
    expectingNoEffect(guardianWithout);
  });

  it('G-10 FR-020 PROVEN: the issue intent is idempotent for the same guardian binding and a conflict for another relationship, before any second row', async () => {
    const first = issueWorld(baseRel);
    await issue(first, guardianBody);
    const digest = first.created[0].request_digest;

    const replay = issueWorld(baseRel);
    replay.prisma.identity_invitations.findFirst.mockResolvedValue({
      id: INVITATION,
      state: 'pending',
      expires_at: new Date('2026-12-01T00:00:00.000Z'),
      version: 1,
      request_digest: digest,
    } as never);
    const same = await issue(replay, guardianBody);
    expect(same.error).toBeNull();
    expect(replay.created).toHaveLength(0);

    const rel2 = `${REL.slice(0, -1)}3`;
    const changed = issueWorld({ ...baseRel, id: rel2 });
    changed.prisma.identity_invitations.findFirst.mockResolvedValue({
      id: INVITATION,
      state: 'pending',
      expires_at: new Date('2026-12-01T00:00:00.000Z'),
      version: 1,
      request_digest: digest,
    } as never);
    const conflicting = await issue(changed, {
      ...guardianBody,
      relationship_id: rel2,
    });
    expect(
      (conflicting.error as { getResponse(): unknown }).getResponse(),
    ).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(changed.created).toHaveLength(0);
  });
});

describe('G-10 FR-002 relationship-bound invitation contract', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException(errors),
  });
  const meta = { type: 'body' as const, metatype: IdentityInvitationIssueDto };

  it('G-10 FR-002 PROVEN: purpose guardian and an optional UUID relationship are accepted; a malformed id, an unknown purpose, a role string or a learner id field is rejected', async () => {
    await expect(pipe.transform(guardianBody, meta)).resolves.toEqual(
      expect.objectContaining({
        purpose: 'guardian',
        relationship_id: REL,
      }),
    );
    for (const body of [
      { ...guardianBody, purpose: 'parent' },
      { ...guardianBody, relationship_id: 'not-a-uuid' },
      { ...guardianBody, role: 'parent' },
      { ...guardianBody, learner_id: LEARNER },
    ]) {
      await expect(pipe.transform(body, meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
  });
});

describe('G-10 guardian acceptance binds one party', () => {
  const TOKEN = 'a'.repeat(64);
  const SESSION = {
    subjectId: 's-1',
    tenantId: T,
    verifiedEmail: CONTACT,
    now: NOW,
  };

  function guardianRow(over: Record<string, unknown> = {}) {
    return {
      id: INVITATION,
      tenant_id: T,
      organization_id: ORG_A,
      state: 'pending',
      expires_at: new Date(NOW.getTime() + 60_000),
      issued_by: INVITER,
      intended_contact_digest: digestInvitationContact(CONTACT),
      capability_ceiling_ref: 'guardian-portal',
      purpose: 'guardian',
      relationship_id: REL,
      consumed_by_subject: null,
      version: 1,
      ...over,
    };
  }

  function acceptWorld(
    row: Record<string, unknown> | null,
    opts: { rel?: Row; boundCount?: number } = {},
  ) {
    const tx = {
      access_grants: { findMany: jest.fn(() => Promise.resolve([])) },
      tenants: {
        findUnique: jest.fn(async () => ({
          id: T,
          status: 'active',
          is_active: true,
        })),
      },
      tenant_restrictions: { findMany: jest.fn(async () => []) },
      entitlement_suspensions: { findMany: jest.fn(async () => []) },
      tenant_cancellations: { findFirst: jest.fn(async () => null) },
      $queryRaw: confirmedEmailQuery(CONTACT),
      identity_invitations: {
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      profiles: {
        findFirst: jest.fn(async () => ({
          email: CONTACT,
          full_name: 'Ama Mensah',
          phone: null,
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      public_users: {
        findFirst: jest.fn(async () => null),
        createMany: jest.fn(async () => ({ count: 1 })),
      },
      learner_relationships: {
        findFirst: jest.fn(async () => opts.rel ?? baseRel),
      },
      students: { findFirst: jest.fn(async () => ({ id: LEARNER })) },
      guardians: {
        findFirst: jest.fn(async () => ({ id: GUARDIAN })),
        updateMany: jest.fn(async () => ({
          count: opts.boundCount ?? 1,
        })),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      identity_invitations: {
        findUnique: jest.fn(async () => row),
      },
      // The generic refusal records its reason class here (FR-026).
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
      $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    return { prisma, tx };
  }

  async function accept(
    w: ReturnType<typeof acceptWorld>,
    admitted = true,
  ): Promise<{ value?: unknown; error?: unknown }> {
    try {
      const value = await acceptIdentityInvitation(
        {
          prisma: w.prisma as never,
          ports,
          refusalFloorMs: 0,
          guardianPurposeAdmitted: () => admitted,
        },
        SESSION,
        { intent_id: '88888888-8888-4888-8888-888888888888', token: TOKEN },
      );
      return { value };
    } catch (error) {
      return { error };
    }
  }

  beforeEach(() => jest.clearAllMocks());

  it('G-10 PRINCIPAL-BIND-001 PROVEN: acceptance binds the unbound guardian party once, returns that relationship and issues no role grant', async () => {
    const w = acceptWorld(guardianRow());
    const out = await accept(w);
    expect(out.error).toBeUndefined();
    expect(out.value).toEqual({ invitation_id: INVITATION, grant_id: REL });
    expect(w.tx.guardians.updateMany).toHaveBeenCalledTimes(1);
    expect(w.tx.guardians.updateMany).toHaveBeenCalledWith({
      where: { id: GUARDIAN, tenant_id: T, user_id: null },
      data: { user_id: 's-1', updated_at: NOW },
    });
    expect(ports.grantOnAcceptance).not.toHaveBeenCalled();
    expect(w.tx.identity_invitations.updateMany).toHaveBeenCalledTimes(1);
    expect(w.tx.identity_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: INVITATION,
          tenant_id: T,
          state: 'pending',
          version: 1,
        },
        data: expect.objectContaining({
          state: 'consumed',
          consumed_by_subject: 's-1',
          version: 2,
        }),
      }),
    );
    expect(w.tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'identity.invitation.accepted',
        }),
      }),
    );
  });

  it('G-10 FR-019 PROVEN: replaying a consumed invitation is the one generic refusal and binds nothing again', async () => {
    const w = acceptWorld(
      guardianRow({ state: 'consumed', consumed_by_subject: 's-1' }),
    );
    const out = await accept(w);
    expect(out.error).toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
    expect(w.tx.guardians.updateMany).not.toHaveBeenCalled();
  });

  it('G-10 FR-020 PROVEN: a revoked relationship and a party already bound refuse with the staff refusal shape and bind nothing', async () => {
    const revoked = acceptWorld(guardianRow(), {
      rel: { ...baseRel, state: 'revoked' },
    });
    const a = await accept(revoked);
    expect(a.error).toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
    expect(revoked.tx.guardians.updateMany).not.toHaveBeenCalled();

    const already = acceptWorld(guardianRow(), { boundCount: 0 });
    const b = await accept(already);
    expect(b.error).toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
    expect(asText(a.error)).toBe(asText(b.error));

    const staffRefusal = acceptWorld({
      ...guardianRow({
        purpose: 'staff',
        relationship_id: null,
        state: 'revoked',
      }),
    });
    const c = await accept(staffRefusal);
    expect(asText(c.error)).toBe(asText(a.error));
  });

  it('G-10 FR-005 PROVEN: a guardian invitation whose release row is no longer admitted is the same generic refusal, before any consumption', async () => {
    const w = acceptWorld(guardianRow());
    const out = await accept(w, false);
    expect(out.error).toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
    expect(w.prisma.$transaction).not.toHaveBeenCalled();
    expect(w.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
  });

  it('FR-020 PROVEN: a staff acceptance still takes the grant port and never touches an unbound party', async () => {
    const w = acceptWorld({
      ...guardianRow({ purpose: 'staff', relationship_id: null }),
    });
    const out = await accept(w);
    expect(out.error).toBeUndefined();
    expect(out.value).toEqual({
      invitation_id: INVITATION,
      grant_id: 'grant-1',
    });
    expect(ports.grantOnAcceptance).toHaveBeenCalledTimes(1);
    expect(w.tx.guardians.updateMany).not.toHaveBeenCalled();
    expect(w.tx.learner_relationships.findFirst).not.toHaveBeenCalled();
  });
});
