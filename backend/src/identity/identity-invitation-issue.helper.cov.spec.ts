import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';

jest.mock('./identity-invitation-token.helper', () => ({
  digestInvitationContact: jest.fn(() => 'contact-digest'),
  hashInvitationToken: jest.fn(() => 'token-hash'),
  issueInvitationToken: jest.fn(() => 'plain-token'),
}));
jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-06-01T00:00:00.000Z')),
}));
jest.mock('./identity-invitation-issue-policy.helper', () => ({
  assertInvitationQuota: jest.fn(),
  invitationNotIssued: jest.fn(() =>
    Object.assign(new Error('not issued'), {
      code: 'IDENTITY.INVITATION.NOT_ISSUED',
    }),
  ),
}));
jest.mock('./learner-relationship-write.helper', () => ({
  relationshipRequestDigest: jest.fn(() => 'digest-1'),
  isUniqueViolation: (error: { code?: string }) => error?.code === 'P2002',
}));

const ctx = {
  tenantId: 'tenant-1',
  actorUserId: 'actor-1',
  scope: { tenantWide: true, organizationIds: [] as string[] },
  now: new Date('2026-01-01T00:00:00.000Z'),
};
const body = {
  intent_id: 'idem-test-1',
  organization_id: 'org-1',
  contact_email: ' Ada@School.example ',
  capability_ceiling_ref: 'ceil-1',
};

function ports(over: Partial<Record<string, jest.Mock>> = {}) {
  return {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('sent'),
    ...over,
  };
}

describe('issueIdentityInvitation', () => {
  it('refuses a school outside the inviter scope and a ceiling miss', async () => {
    const narrow = {
      ...ctx,
      scope: { tenantWide: false, organizationIds: ['other'] },
    };
    await expect(
      issueIdentityInvitation(
        { prisma: {} as never, ports: ports() },
        narrow,
        body,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const deps = {
      prisma: {} as never,
      ports: ports({
        withinInviterCeiling: jest.fn().mockResolvedValue(false),
      }),
    };
    await expect(
      issueIdentityInvitation(deps, ctx, body),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('replays a prior intent and conflicts when the digest differs', async () => {
    const prior = {
      id: 'inv-1',
      state: 'pending',
      expires_at: new Date('2026-06-01T00:00:00.000Z'),
      version: 1,
      request_digest: 'digest-1',
    };
    const prisma = {
      identity_invitations: { findFirst: jest.fn().mockResolvedValue(prior) },
    };
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: ports() },
        ctx,
        body,
      ),
    ).resolves.toEqual({
      id: 'inv-1',
      state: 'pending',
      expires_at: '2026-06-01T00:00:00.000Z',
      version: 1,
      link_shown: false,
    });
    prisma.identity_invitations.findFirst.mockResolvedValue({
      ...prior,
      request_digest: 'other',
    });
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: ports() },
        ctx,
        body,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      }),
    });
  });

  it('withdraws an undelivered invitation and maps a unique violation', async () => {
    const created = {
      id: 'inv-2',
      state: 'pending',
      expires_at: new Date('2026-06-01T00:00:00.000Z'),
      version: 1,
    };
    const tx = {
      identity_invitations: {
        create: jest.fn().mockResolvedValue(created),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      identity_invitations: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };
    const undelivered = ports({
      deliver: jest.fn().mockResolvedValue('failed'),
    });
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: undelivered },
        ctx,
        body,
      ),
    ).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.NOT_ISSUED',
    });
    expect(tx.identity_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1', id: 'inv-2' }),
      }),
    );

    tx.identity_invitations.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: ports() },
        ctx,
        body,
      ),
    ).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.NOT_ISSUED',
    });
    tx.identity_invitations.create.mockRejectedValue(new Error('db'));
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: ports() },
        ctx,
        body,
      ),
    ).rejects.toThrow('db');
  });

  it('returns the created invitation after delivery', async () => {
    const created = {
      id: 'inv-3',
      state: 'pending',
      expires_at: new Date('2026-06-01T00:00:00.000Z'),
      version: 1,
    };
    const tx = {
      identity_invitations: { create: jest.fn().mockResolvedValue(created) },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      identity_invitations: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    };
    await expect(
      issueIdentityInvitation(
        { prisma: prisma as never, ports: ports() },
        ctx,
        body,
      ),
    ).resolves.toEqual({
      id: 'inv-3',
      state: 'pending',
      expires_at: '2026-06-01T00:00:00.000Z',
      version: 1,
      link_shown: false,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          school_id: 'org-1',
        }),
      }),
    );
  });
});
