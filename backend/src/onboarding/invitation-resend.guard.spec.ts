import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  cancelPendingInvitation,
  rotatePendingInvitationForResend,
} from './invitation-resend.guard';

describe('invitation resend/cancel authorization', () => {
  const invitation = {
    id: 'invite-1',
    tenant_id: 'tenant-A',
    organization_id: null,
    school_id: null,
    email: 'owner@example.test',
    display_name: 'Owner',
    role: 'owner',
    invitation_token: 'token-1',
    status: 'pending',
    updated_at: new Date('2026-08-20T00:00:00.000Z'),
  };
  const prisma = {
    user_invitations_v2: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_invitations_v2.findFirst.mockResolvedValue(invitation);
    prisma.user_invitations_v2.updateMany.mockResolvedValue({ count: 1 });
    prisma.user_roles.findMany.mockImplementation((args) =>
      Promise.resolve(
        args.distinct
          ? [{ role: 'admin' }, { role: 'owner' }]
          : Array.from({ length: 100 }, () => ({ role: 'admin' })),
      ),
    );
  });

  it('INV-TRUTH-004: resend sees an owner grant beyond 100 role rows', async () => {
    await expect(
      rotatePendingInvitationForResend(
        prisma as unknown as PrismaService,
        'invite-1',
        'tenant-A',
        'actor-1',
        new Date('2026-09-20T00:00:00.000Z'),
        'new-token-hash',
      ),
    ).resolves.toEqual({
      id: 'invite-1',
      email: 'owner@example.test',
      displayName: 'Owner',
      role: 'owner',
    });
  });

  it('INV-TRUTH-004: cancellation sees an owner grant beyond 100 role rows', async () => {
    await expect(
      cancelPendingInvitation(
        prisma as unknown as PrismaService,
        'invite-1',
        'tenant-A',
        'actor-1',
      ),
    ).resolves.toBe('invite-1');
    expect(prisma.user_invitations_v2.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
  });

  it('preserves fail-closed behavior when the actor identity is absent', async () => {
    await expect(
      cancelPendingInvitation(
        prisma as unknown as PrismaService,
        'invite-1',
        'tenant-A',
        undefined,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });
});
