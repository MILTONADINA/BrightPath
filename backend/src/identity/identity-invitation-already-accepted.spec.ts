import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import {
  acceptIdentityInvitation,
  type InvitationAcceptSession,
} from './identity-invitation-accept.helper';

const savedEnv = { ...process.env };
beforeEach(() => {
  process.env.ENCRYPTION_KEY = 'test-only-key';
});
afterEach(() => {
  process.env = { ...savedEnv };
});

const now = new Date('2026-12-18T12:00:00Z');
const row = {
  id: 'inv-1',
  tenant_id: 'tenant-1',
  organization_id: 'school-1',
  state: 'consumed',
  consumed_by_subject: 'subject-1',
  expires_at: new Date('2026-12-19T12:00:00Z'),
  issued_by: 'admin-1',
  intended_contact_digest: 'test-contact-digest',
  capability_ceiling_ref: 'ceiling:teacher',
  purpose: 'staff',
  relationship_id: null,
  version: 2,
};
const session: InvitationAcceptSession = {
  subjectId: 'subject-1',
  tenantId: 'tenant-1',
  verifiedEmail: 'invitee@example.org',
  now,
};

async function harness() {
  const prisma = {
    identity_invitations: { findUnique: jest.fn().mockResolvedValue(row) },
    access_grants: {
      findFirst: jest.fn().mockResolvedValue({ id: 'grant-1' }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  const ports = {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('sent'),
    grantOnAcceptance: jest.fn(),
  };
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: prisma }],
  }).compile();
  const client = module.get(PrismaService);
  const accept = (caller = session) =>
    acceptIdentityInvitation(
      { prisma: client, ports, refusalFloorMs: 0 },
      caller,
      { token: 'a'.repeat(64), intent_id: 'intent-1' },
    );
  return { prisma, ports, accept };
}

it('same consuming subject learns ALREADY_ACCEPTED only for its own invitation school grant, with no identifiers', async () => {
  const h = await harness();
  let caught: unknown;
  try {
    await h.accept();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainException);
  if (!(caught instanceof DomainException))
    throw new Error('Expected domain exception');
  expect(caught.getStatus()).toBe(409);
  expect(caught.getResponse()).toEqual({
    code: ErrorCode.IDENTITY_INVITATION_ALREADY_ACCEPTED,
    message: 'You have already accepted this invitation.',
    details: null,
  });
  expect(h.prisma.access_grants.findFirst).toHaveBeenCalledWith({
    where: {
      tenant_id: 'tenant-1',
      organization_id: 'school-1',
      scope_kind: 'SCHOOL',
      principal_id: 'subject-1',
      intent_id: 'inv-1',
    },
    select: { id: true },
  });
  expect(h.prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  expect(h.prisma.$transaction).not.toHaveBeenCalled();
  expect(h.ports.grantOnAcceptance).not.toHaveBeenCalled();
});

it.each([
  ['different subject', { ...row, consumed_by_subject: 'subject-2' }, session],
  ['wrong tenant', row, { ...session, tenantId: 'tenant-2' }],
  ['tenantless session', row, { ...session, tenantId: null }],
  ['expired', { ...row, expires_at: now }, session],
  ['revoked', { ...row, state: 'revoked' }, session],
  ['pending expired', { ...row, state: 'pending', expires_at: now }, session],
])(
  '%s remains REFUSED even if a grant lookup would match',
  async (_name, invitation, caller) => {
    const h = await harness();
    h.prisma.identity_invitations.findUnique.mockResolvedValue(invitation);
    await expect(h.accept(caller)).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
    expect(h.prisma.access_grants.findFirst).not.toHaveBeenCalled();
  },
);

it.each(['absent', 'failed'])(
  'a %s ownership read remains REFUSED',
  async (outcome) => {
    const h = await harness();
    if (outcome === 'absent')
      h.prisma.access_grants.findFirst.mockResolvedValue(null);
    else
      h.prisma.access_grants.findFirst.mockRejectedValue(
        new Error('read unavailable'),
      );
    await expect(h.accept()).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
    });
  },
);
