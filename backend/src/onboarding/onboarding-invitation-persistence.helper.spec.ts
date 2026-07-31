import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { persistCustomInvitation } from './onboarding-invitation-persistence.helper';

describe('persistCustomInvitation', () => {
  const prisma = {
    user_invitations_v2: {
      findFirst: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
  } as unknown as PrismaService;

  const input = {
    tenantId: 'tenant-1',
    invitedByUserId: 'owner-1',
    organizationId: 'org-1',
    email: 'new@example.com',
    phone: '+254700000001',
    role: 'org_admin',
    username: 'new.user',
    displayName: 'New User',
    token: 'new-token',
    expiresAt: new Date('2026-08-07T00:00:00.000Z'),
  };

  const existing = {
    id: 'inv-1',
    tenant_id: 'tenant-1',
    email: input.email,
    username: 'old.user',
    status: 'cancelled',
    invitation_token: 'old-token',
    expires_at: new Date('2026-07-01T00:00:00.000Z'),
    updated_at: new Date('2026-07-20T00:00:00.000Z'),
  };

  const p2002 = () =>
    new Prisma.PrismaClientKnownRequestError('unique collision', {
      code: 'P2002',
      clientVersion: 'test',
    });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_invitations_v2.findFirst = jest
      .fn()
      .mockResolvedValue(null) as never;
    prisma.user_invitations_v2.create = jest
      .fn()
      .mockResolvedValue({ id: 'created-1' }) as never;
    prisma.user_invitations_v2.updateMany = jest
      .fn()
      .mockResolvedValue({ count: 1 }) as never;
  });

  it('creates a tenant- and organization-bound pending invitation', async () => {
    await expect(persistCustomInvitation(prisma, input)).resolves.toEqual({
      id: 'created-1',
    });
    expect(prisma.user_invitations_v2.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        OR: [{ email: 'new@example.com' }, { username: 'new.user' }],
      },
    });
    expect(prisma.user_invitations_v2.create).toHaveBeenCalledWith({
      data: {
        email: 'new@example.com',
        phone: '+254700000001',
        role: 'org_admin',
        tenant_id: 'tenant-1',
        school_id: 'org-1',
        organization_id: 'org-1',
        invited_by: 'owner-1',
        invitation_token: 'new-token',
        username: 'new.user',
        display_name: 'New User',
        expires_at: input.expiresAt,
        status: 'pending',
      },
      select: { id: true },
    });
  });

  it.each(['pending', 'accepted'])(
    'does not replace a non-reissuable %s invitation',
    async (status) => {
      prisma.user_invitations_v2.findFirst = jest.fn().mockResolvedValue({
        ...existing,
        status,
        expires_at: new Date('2999-01-01T00:00:00.000Z'),
      }) as never;

      await expect(
        persistCustomInvitation(prisma, input),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
      expect(prisma.user_invitations_v2.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['cancelled', new Date('2999-01-01T00:00:00.000Z')],
    ['expired', new Date('2999-01-01T00:00:00.000Z')],
    ['pending', new Date('2000-01-01T00:00:00.000Z')],
  ])(
    'reissues an exact %s row instead of creating a duplicate',
    async (status, expiresAt) => {
      prisma.user_invitations_v2.findFirst = jest.fn().mockResolvedValue({
        ...existing,
        status,
        expires_at: expiresAt,
      }) as never;

      await expect(persistCustomInvitation(prisma, input)).resolves.toEqual({
        id: 'inv-1',
      });
      expect(prisma.user_invitations_v2.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          status,
          invitation_token: 'old-token',
          updated_at: existing.updated_at,
        },
        data: {
          invited_by: 'owner-1',
          school_id: 'org-1',
          organization_id: 'org-1',
          email: 'new@example.com',
          phone: '+254700000001',
          role: 'org_admin',
          username: 'new.user',
          display_name: 'New User',
          invitation_token: 'new-token',
          expires_at: input.expiresAt,
          status: 'pending',
          accepted_at: null,
          updated_at: expect.any(Date),
        },
      });
      expect(prisma.user_invitations_v2.create).not.toHaveBeenCalled();
    },
  );

  it('rejects a username owned by a different invitation email', async () => {
    prisma.user_invitations_v2.findFirst = jest.fn().mockResolvedValue({
      ...existing,
      email: 'someone-else@example.com',
      username: input.username,
    }) as never;

    await expect(persistCustomInvitation(prisma, input)).rejects.toThrow(
      'Invitation username is already in use',
    );
    expect(prisma.user_invitations_v2.updateMany).not.toHaveBeenCalled();
  });

  it('loses safely when another lifecycle write changes a reissued row', async () => {
    prisma.user_invitations_v2.findFirst = jest
      .fn()
      .mockResolvedValue(existing) as never;
    prisma.user_invitations_v2.updateMany = jest
      .fn()
      .mockResolvedValue({ count: 0 }) as never;

    await expect(persistCustomInvitation(prisma, input)).rejects.toThrow(
      'Invitation changed; reload and retry',
    );
    expect(prisma.user_invitations_v2.create).not.toHaveBeenCalled();
  });

  it.each(['create', 'updateMany'] as const)(
    'maps a concurrent P2002 from %s to a clean conflict',
    async (operation) => {
      if (operation === 'updateMany') {
        prisma.user_invitations_v2.findFirst = jest
          .fn()
          .mockResolvedValue(existing) as never;
      }
      prisma.user_invitations_v2[operation] = jest
        .fn()
        .mockRejectedValue(p2002()) as never;

      await expect(
        persistCustomInvitation(prisma, input),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('does not hide a non-unique persistence failure', async () => {
    const failure = new Error('database unavailable');
    prisma.user_invitations_v2.create = jest
      .fn()
      .mockRejectedValue(failure) as never;

    await expect(persistCustomInvitation(prisma, input)).rejects.toBe(failure);
  });
});
