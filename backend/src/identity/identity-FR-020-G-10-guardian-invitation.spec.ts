import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import { IdentityInvitationIssueDto } from './dto/identity-invitation.dto';
import { GUARDIAN_INVITATION_DECISIONS } from './identity-invitation-guardian-binding.helper';

/**
 * P3 build step 4 (matrix row G-10): the staff invitation path is extended
 * with a guardian purpose bound to ONE existing learner_relationships row.
 *
 * Decided behaviour used here, and nothing else:
 * - FR-001 / R14: the relationship is read with tenant, leaf school,
 *   relationship id and guardian-purpose predicates, re-checked in memory,
 *   and the learner must currently belong to that leaf school.
 * - FR-018 (BP-GUARDIAN-LINK-AC-001): a disputed, revoked, ended or future
 *   relationship grants nothing.
 * - FR-020 (BP-INVITATION-ISSUE-AC-001): every refusal happens before any
 *   invitation row, notification or grant exists and does not reveal why.
 * - OWNER-INVITE-001 Option A (R22): invitations are staff only. Q-08 (how a
 *   guardian invitation binds to the verified relationship) is open. So even a
 *   perfectly bound guardian invitation is refused: deny by default.
 */

jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-12-01T00:00:00.000Z')),
}));
jest.mock('./identity-invitation-token.helper', () => ({
  digestInvitationContact: jest.fn(() => 'contact-digest'),
  hashInvitationToken: jest.fn(() => 'token-hash'),
  issueInvitationToken: jest.fn(() => 'plain-token'),
}));

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const REL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '55555555-5555-4555-8555-555555555551';
const INVITER = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-22T12:00:00.000Z');
const PAST = new Date('2026-01-01T00:00:00.000Z');
const FUTURE = new Date('2027-01-01T00:00:00.000Z');

const baseRel = {
  id: REL,
  tenant_id: T,
  organization_id: ORG_A,
  learner_id: LEARNER,
  party_type: 'guardian',
  party_id: '44444444-4444-4444-8444-444444444444',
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

const body = {
  intent_id: '66666666-6666-4666-8666-666666666666',
  organization_id: ORG_A,
  contact_email: 'guardian@example.org',
  capability_ceiling_ref: 'guardian-portal',
  relationship_id: REL,
};

type Row = typeof baseRel;

function world(rel: Row | null, enrolled = true) {
  const tx = {
    identity_invitations: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    // Deliberately ignores `where`: the helper must re-check every predicate.
    learner_relationships: { findFirst: jest.fn(async () => rel) },
    students: {
      findFirst: jest.fn(async () => (enrolled ? { id: LEARNER } : null)),
    },
    identity_invitations: {
      findFirst: jest.fn(async () => null),
      count: jest.fn(async () => 0),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const ports = {
    withinInviterCeiling: jest.fn(async () => true),
    separationOfDutyClear: jest.fn(async () => true),
    deliver: jest.fn(async () => 'sent' as const),
    grantOnAcceptance: jest.fn(async () => 'grant-1'),
  };
  return { prisma, ports, tx };
}

async function refusal(w: ReturnType<typeof world>, b = body, c = ctx) {
  const err = await issueIdentityInvitation(
    { prisma: w.prisma as never, ports: w.ports },
    c,
    b,
  ).then(
    () => null,
    (e: unknown) => e,
  );
  return err as {
    code?: string;
    getStatus?: () => number;
    message?: string;
  } | null;
}

function expectNoEffect(w: ReturnType<typeof world>) {
  expect(w.prisma.$transaction).not.toHaveBeenCalled();
  expect(w.tx.identity_invitations.create).not.toHaveBeenCalled();
  expect(w.ports.deliver).not.toHaveBeenCalled();
  expect(w.ports.grantOnAcceptance).not.toHaveBeenCalled();
  expect(w.ports.withinInviterCeiling).not.toHaveBeenCalled();
}

describe('BP-INVITATION-ISSUE-001 G-10 guardian invitation bound to one relationship', () => {
  it('BP-INVITATION-ISSUE-001 FR-001 G-10 PROVEN: the bound relationship is read only with tenant, leaf school, relationship id, guardian purpose and live predicates, and the learner only at that leaf', async () => {
    const w = world(baseRel);
    await refusal(w);
    expect(w.prisma.learner_relationships.findFirst).toHaveBeenCalledTimes(1);
    const relWhere = (
      w.prisma.learner_relationships.findFirst.mock.calls[0] as unknown as [
        { where: Record<string, unknown> },
      ]
    )[0].where;
    expect(relWhere).toEqual(
      expect.objectContaining({
        id: REL,
        tenant_id: T,
        organization_id: ORG_A,
        purpose: 'guardian',
        state: { in: ['active', 'narrowed'] },
        effective_from: { lte: NOW },
      }),
    );
    const studentWhere = (
      w.prisma.students.findFirst.mock.calls[0] as unknown as [
        { where: Record<string, unknown> },
      ]
    )[0].where;
    expect(studentWhere).toEqual({
      id: LEARNER,
      tenant_id: T,
      organization_id: ORG_A,
      deleted_at: null,
    });
  });

  it.each([
    ['another tenant', { ...baseRel, tenant_id: OTHER_T }],
    ['a sibling leaf school (R14)', { ...baseRel, organization_id: ORG_B }],
    ['a payer purpose (R4)', { ...baseRel, purpose: 'payer' }],
    [
      'an emergency-contact purpose (R9)',
      { ...baseRel, purpose: 'emergency_contact' },
    ],
    [
      'a disputed relationship (custody hold)',
      { ...baseRel, state: 'disputed' },
    ],
    ['a revoked relationship (R6)', { ...baseRel, state: 'revoked' }],
    ['an ended relationship', { ...baseRel, effective_to: PAST }],
    ['a future relationship', { ...baseRel, effective_from: FUTURE }],
    [
      'another relationship id',
      { ...baseRel, id: '22222222-2222-4222-8222-2222222222ff' },
    ],
  ])(
    'BP-INVITATION-ISSUE-001 FR-020 G-10 PROVEN: a relationship from %s binds nothing; one neutral refusal before any row, notification or grant',
    async (_label, row) => {
      const w = world(row);
      const err = await refusal(w);
      expect(err?.code).toBe('IDENTITY.INVITATION.NOT_ISSUED');
      expect(err?.getStatus?.()).toBe(409);
      expectNoEffect(w);
    },
  );

  it('BP-INVITATION-ISSUE-001 FR-020 G-10 PROVEN: a missing relationship and a learner no longer at the leaf answer exactly like every other refusal', async () => {
    const missing = world(null);
    const notEnrolled = world(baseRel, false);
    const a = await refusal(missing);
    const b = await refusal(notEnrolled);
    expect(a?.code).toBe('IDENTITY.INVITATION.NOT_ISSUED');
    expect(b?.code).toBe(a?.code);
    expect(b?.message).toBe(a?.message);
    expectNoEffect(missing);
    expectNoEffect(notEnrolled);
  });

  it('BP-INVITATION-ISSUE-001 FR-001 G-10 PROVEN: a school outside the inviter scope is refused before the relationship is read', async () => {
    const w = world(baseRel);
    const err = await refusal(w, { ...body, organization_id: ORG_B });
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(w.prisma.learner_relationships.findFirst).not.toHaveBeenCalled();
    expectNoEffect(w);
  });

  it('BP-INVITATION-ISSUE-001 G-10 NOT_PROVEN (DECISION::OWNER-INVITE-001 invitations are staff only; DECISION::Q-08 guardian binding ceremony and proof of guardianship are undecided): a live guardian relationship at the named leaf is still refused with the same neutral answer and no row, notification or grant', async () => {
    expect(GUARDIAN_INVITATION_DECISIONS).toEqual({
      'OWNER-INVITE-001': 'STAFF_ONLY',
      'Q-08': 'OPEN',
    });
    const bound = world(baseRel);
    const unbound = world(null);
    const a = await refusal(bound);
    const b = await refusal(unbound);
    expect(a?.code).toBe('IDENTITY.INVITATION.NOT_ISSUED');
    expect(a?.message).toBe(b?.message);
    expectNoEffect(bound);
  });

  it('BP-INVITATION-ISSUE-001 FR-020 G-10 PROVEN: a staff invitation without a relationship never reads relationships and still issues', async () => {
    const w = world(baseRel);
    w.tx.identity_invitations.create.mockResolvedValue({
      id: '77777777-7777-4777-8777-777777777777',
      state: 'pending',
      expires_at: new Date('2026-12-01T00:00:00.000Z'),
      version: 1,
    } as never);
    const staff = { ...body } as Partial<typeof body>;
    delete staff.relationship_id;
    await expect(
      issueIdentityInvitation(
        { prisma: w.prisma as never, ports: w.ports },
        ctx,
        staff as IdentityInvitationIssueDto,
      ),
    ).resolves.toEqual(expect.objectContaining({ state: 'pending' }));
    expect(w.prisma.learner_relationships.findFirst).not.toHaveBeenCalled();
    expect(w.ports.deliver).toHaveBeenCalledTimes(1);
  });
});

describe('BP-INVITATION-ISSUE-001 FR-002 G-10 relationship-bound invitation contract', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException(errors),
  });
  const meta = { type: 'body' as const, metatype: IdentityInvitationIssueDto };

  it('BP-INVITATION-ISSUE-001 FR-002 G-10 PROVEN: relationship_id is an optional UUID; a malformed id, a role string or a learner id field is rejected', async () => {
    await expect(pipe.transform(body, meta)).resolves.toEqual(
      expect.objectContaining({ relationship_id: REL }),
    );
    await expect(
      pipe.transform({ ...body, relationship_id: 'not-a-uuid' }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ ...body, role: 'parent' }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ ...body, learner_id: LEARNER }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
