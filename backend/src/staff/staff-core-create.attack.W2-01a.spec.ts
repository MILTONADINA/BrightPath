import { ConflictException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { StaffCoreService } from './staff-core.service';
import * as context from './staff-provisioning-context.helper';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
function fixture(
  existing: 'foreign-tenant' | 'foreign-school' | 'public-only' | null,
) {
  const foreign = {
    id: 'identity-a',
    tenant_id: existing === 'foreign-school' ? 'tenant-b' : 'tenant-a',
    school_id: 'school-a',
    organization_id: 'school-a',
    status: 'suspended',
    deleted_at: new Date('2026-01-01'),
  };
  const original = { ...foreign };
  const profileUpsert = jest.fn().mockImplementation(({ update }) => {
    Object.assign(foreign, update);
    return Promise.resolve(foreign);
  });
  const publicUpsert = jest.fn().mockResolvedValue({});
  const staffCreate = jest
    .fn()
    .mockResolvedValue({ id: 'staff-b', user_id: 'identity-a' });
  const audit = {
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({}),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = {
    security_audit_events: audit,
    profiles: { create: profileUpsert, upsert: profileUpsert },
    public_users: { create: publicUpsert, upsert: publicUpsert },
    staff: { create: staffCreate },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    security_audit_events: audit,
    profiles: {
      findUnique: jest
        .fn()
        .mockResolvedValue(
          existing && existing !== 'public-only' ? foreign : null,
        ),
    },
    public_users: {
      findUnique: jest
        .fn()
        .mockResolvedValue(existing === 'public-only' ? foreign : null),
    },
    $transaction: jest.fn().mockImplementation((operation) => operation(tx)),
  } as PrismaService;
  const deleteUser = jest.fn().mockResolvedValue({ error: null });
  const supabase = {
    auth: {
      admin: {
        createUser: jest.fn(
          async ({
            email,
            user_metadata,
          }: {
            email: string;
            user_metadata: Record<string, unknown>;
          }) => ({
            data: {
              user: {
                id: 'identity-a',
                email,
                created_at: new Date().toISOString(),
                user_metadata,
              },
            },
            error: null,
          }),
        ),
        inviteUserByEmail: jest.fn().mockResolvedValue({
          data: {
            user: {
              id: 'identity-a',
              email: 'invitee@example.test',
              user_metadata: {},
            },
          },
          error: null,
        }),
        deleteUser,
        listUsers: jest.fn(),
      },
    },
  } as SupabaseClient;
  const seats = {
    holdOrCloseSaga: jest.fn().mockResolvedValue('seat-b'),
    guardEffect: jest
      .fn()
      .mockImplementation((_tenant, _seat, _saga, effect) => effect()),
    settleQuietly: jest.fn().mockResolvedValue(undefined),
  };
  const service = new StaffCoreService(prisma, supabase, null!, null!, seats);
  return {
    service,
    prisma,
    supabase,
    foreign,
    original,
    profileUpsert,
    publicUpsert,
    staffCreate,
    deleteUser,
  };
}

jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

describe('W2-01a staff identity custody', () => {
  beforeEach(() => {
    jest
      .spyOn(context, 'resolveAuthorizedStaffProvisioning')
      .mockResolvedValue({
        tenantId: 'tenant-b',
        organizationId: 'school-b',
      });
  });
  afterEach(() => jest.restoreAllMocks());

  const dto = {
    fullName: 'Invited Staff',
    email: 'invitee@example.test',
    role: 'teacher',
    hireDate: '2026-01-15',
  };

  it.each(['foreign-tenant', 'foreign-school', 'public-only'] as const)(
    'W2-01a: refuses an existing %s identity without writes or auth deletion',
    async (existing) => {
      const f = fixture(existing);
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toEqual(
        new ConflictException('Account provisioning is not permitted'),
      );
      expect(f.profileUpsert).not.toHaveBeenCalled();
      expect(f.publicUpsert).not.toHaveBeenCalled();
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.prisma.$transaction).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.foreign).toEqual(f.original);
    },
  );

  it('W2-01a: a genuinely new identity still provisions', async () => {
    const f = fixture(null);
    jest
      .spyOn(f.supabase.auth.admin, 'inviteUserByEmail')
      .mockImplementationOnce(
        async (email, options) =>
          ({
            data: {
              user: {
                id: 'identity-a',
                email,
                created_at: new Date().toISOString(),
                user_metadata: options?.data,
              },
            },
            error: null,
          }) as Awaited<
            ReturnType<typeof f.supabase.auth.admin.inviteUserByEmail>
          >,
      );
    await expect(f.service.create(dto, 'admin-b', 'tenant-b')).resolves.toEqual(
      {
        id: 'staff-b',
        user_id: 'identity-a',
      },
    );
    expect(f.profileUpsert).toHaveBeenCalledTimes(1);
    expect(f.publicUpsert).toHaveBeenCalledTimes(1);
    expect(f.staffCreate).toHaveBeenCalledTimes(1);
    expect(f.deleteUser).not.toHaveBeenCalled();
  });

  it.each(['profiles', 'public_users'] as const)(
    'W2-01a: %s lookup failure stays pending without writes or auth deletion',
    async (delegate) => {
      const f = fixture(null);
      jest
        .spyOn(f.prisma[delegate], 'findUnique')
        .mockRejectedValueOnce(new Error('lookup unavailable'));
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(f.prisma.$transaction).not.toHaveBeenCalled();
      expect(f.profileUpsert).not.toHaveBeenCalled();
      expect(f.publicUpsert).not.toHaveBeenCalled();
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
    },
  );

  it.each(['foreign-tenant', 'public-only'] as const)(
    'W2-01a: marker reconciliation cannot re-parent an existing %s identity',
    async (existing) => {
      const f = fixture(existing);
      jest
        .spyOn(f.supabase.auth.admin, 'inviteUserByEmail')
        .mockRejectedValueOnce(new Error('response lost'));
      jest
        .spyOn(f.supabase.auth.admin, 'listUsers')
        .mockImplementationOnce(async () => {
          const inserted = jest.mocked(f.prisma.security_audit_events.create)
            .mock.calls[0][0];
          const id = inserted.data.id;
          return {
            data: {
              users: [
                {
                  id: 'identity-a',
                  email: dto.email,
                  user_metadata: { provisioning_attempt_id: id },
                },
              ],
              nextPage: null,
            },
            error: null,
          } as Awaited<ReturnType<typeof f.supabase.auth.admin.listUsers>>;
        });
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toEqual(
        new ConflictException('Account provisioning is not permitted'),
      );
      expect(f.prisma.$transaction).not.toHaveBeenCalled();
      expect(f.profileUpsert).not.toHaveBeenCalled();
      expect(f.publicUpsert).not.toHaveBeenCalled();
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.foreign).toEqual(f.original);
    },
  );
});

// At the end so the line numbers the tenancy allowlist pins do not move; a
// root hook applies to every test in the file.
beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});
