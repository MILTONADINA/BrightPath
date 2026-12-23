import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import { ProvisioningAttemptReconciliationService } from '../queues/provisioning-attempt-reconciliation.service';
import { ProvisioningCleanupService } from '../queues/provisioning-cleanup.service';
import { StaffCoreService } from './staff-core.service';
import * as context from './staff-provisioning-context.helper';

jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

const dto = {
  fullName: 'Invited Staff',
  email: 'invitee@example.test',
  role: 'teacher',
  hireDate: '2026-01-15',
};

type Event = {
  id: string;
  tenant_id: string;
  event_type: string;
  metadata: Prisma.JsonObject;
  resolved: boolean;
};
type IdentityRow = {
  id: string;
  tenant_id: string;
  school_id: string;
  status: string;
};

function fixture(delegate: 'profiles' | 'public_users', late: boolean) {
  let event: Event;
  const foreign: IdentityRow = {
    id: 'identity-a',
    tenant_id: 'tenant-a',
    school_id: 'school-a',
    status: 'suspended',
  };
  const rows = new Map<string, IdentityRow>();
  if (!late) rows.set(delegate, foreign);
  const uniqueError = () =>
    new Prisma.PrismaClientKnownRequestError('Identity already attached', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target: ['id'] },
    });
  const identityDelegate = (name: string) => ({
    findUnique: jest.fn(async () => rows.get(name) ?? null),
    create: jest.fn(async ({ data }: { data: IdentityRow }) => {
      if (rows.has(name)) throw uniqueError();
      rows.set(name, data);
      return data;
    }),
    upsert: jest.fn(
      async ({
        create,
        update,
      }: {
        create: IdentityRow;
        update: Partial<IdentityRow>;
      }) => {
        const row = rows.get(name);
        if (row) Object.assign(row, update);
        else rows.set(name, create);
        return rows.get(name);
      },
    ),
    deleteMany: jest.fn(async () => ({ count: 0 })),
  });
  const audit = {
    findFirst: jest.fn(async () => event),
    create: jest.fn(async ({ data }: { data: Event }) => {
      event = structuredClone(data);
      return event;
    }),
    updateMany: jest.fn(async ({ data }: { data: Partial<Event> }) => {
      Object.assign(event, structuredClone(data));
      return { count: 1 };
    }),
    findMany: jest.fn(async ({ where }: { where: { event_type: string } }) =>
      !event.resolved && event.event_type === where.event_type ? [event] : [],
    ),
    count: jest.fn(async ({ where }: { where: { event_type: string } }) =>
      Number(!event.resolved && event.event_type === where.event_type),
    ),
  };
  const profiles = identityDelegate('profiles');
  const publicUsers = identityDelegate('public_users');
  const staffCreate = jest.fn(async () => ({ id: 'staff-b' }));
  const staffDelete = jest.fn(async () => ({ count: 0 }));
  const tx = {
    profiles,
    public_users: publicUsers,
    staff: { create: staffCreate, deleteMany: staffDelete },
    audit_logs: { create: jest.fn(async () => ({})) },
    security_audit_events: audit,
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(
      async (operation: (client: typeof tx) => Promise<unknown>) => {
        if (late) rows.set(delegate, foreign);
        const snapshot = structuredClone(rows);
        try {
          return await operation(tx);
        } catch (error) {
          rows.clear();
          for (const [key, value] of snapshot) rows.set(key, value);
          throw error;
        }
      },
    ),
  } as PrismaService;
  const deleteUser = jest.fn(async () => ({ error: null }));
  const updateUserById = jest.fn(async () => ({ error: null }));
  const providerUser = () => ({
    id: foreign.id,
    created_at: new Date().toISOString(),
    email: dto.email,
    user_metadata: { provisioning_attempt_id: event.id },
  });
  const supabase = {
    auth: {
      admin: {
        createUser: jest.fn(async () => ({
          data: { user: providerUser() },
          error: null,
        })),
        inviteUserByEmail: jest.fn(async () => ({
          data: { user: providerUser() },
          error: null,
        })),
        listUsers: jest.fn(async () => ({
          data: { users: [providerUser()], nextPage: null },
          error: null,
        })),
        deleteUser,
        updateUserById,
      },
    },
  } as SupabaseClient;
  const seats = {
    holdOrCloseSaga: jest.fn(async () => 'seat-b'),
    guardEffect: jest.fn(
      (
        _tenant: string,
        _seat: string,
        _saga: string,
        effect: () => Promise<unknown>,
      ) => effect(),
    ),
    settleQuietly: jest.fn(async () => undefined),
  };
  const service = new StaffCoreService(prisma, supabase, null!, null!, seats);
  const provider = { getClient: () => supabase } as SupabaseService;
  const worker = new ProvisioningAttemptReconciliationService(
    prisma,
    provider,
    new ConfigService(),
    {} as RedirectAllowlistService,
  );
  const cleanup = new ProvisioningCleanupService(prisma, provider);
  return {
    service,
    worker,
    cleanup,
    profiles,
    publicUsers,
    rows,
    foreign,
    deleteUser,
    updateUserById,
    staffCreate,
    audit,
    event: () => event,
  };
}

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('R5 staff transactional attachment and delayed custody', () => {
  beforeEach(() => {
    jest
      .spyOn(context, 'resolveAuthorizedStaffProvisioning')
      .mockResolvedValue({
        tenantId: 'tenant-b',
        organizationId: 'school-b',
      });
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(['school-a', 'school-b'])(
    'R5 refusal: an existing same-tenant identity in %s has the same opaque refusal',
    async (schoolId) => {
      const f = fixture('profiles', false);
      f.foreign.tenant_id = 'tenant-b';
      f.foreign.school_id = schoolId;
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toEqual(
        new ConflictException('Account provisioning is not permitted'),
      );
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.updateUserById).not.toHaveBeenCalled();
      expect(f.foreign.school_id).toBe(schoolId);
    },
  );

  it.each(['profiles', 'public_users'] as const)(
    'R5 race: a late %s collision is refused without reparenting or deleting auth',
    async (delegate) => {
      const f = fixture(delegate, true);
      const result: unknown = await f.service
        .create(dto, 'admin-b', 'tenant-b')
        .catch((error: unknown) => error);
      await f.worker.reconcilePending();
      await f.cleanup.repairPending();
      expect(f.rows.get(delegate)).toEqual(f.foreign);
      expect(f.rows.get(delegate)?.tenant_id).toBe('tenant-a');
      expect(f.rows.get(delegate)?.school_id).toBe('school-a');
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.updateUserById).not.toHaveBeenCalled();
      expect(result).toEqual(
        new ConflictException('Account provisioning is not permitted'),
      );
      expect(f.event().metadata.identity_custody).toBe('conflict');
    },
  );

  it.each(['profiles', 'public_users'] as const)(
    'R5 delayed: failed %s verification never becomes marker-only destructive cleanup',
    async (delegate) => {
      const f = fixture(delegate, false);
      const lookup = delegate === 'profiles' ? f.profiles : f.publicUsers;
      lookup.findUnique.mockRejectedValueOnce(new Error('lookup unavailable'));
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      const persistedCustody = f.event().metadata.identity_custody;
      await f.worker.reconcilePending();
      await f.cleanup.repairPending();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.updateUserById).not.toHaveBeenCalled();
      expect(f.staffCreate).not.toHaveBeenCalled();
      expect(f.rows.get(delegate)?.tenant_id).toBe('tenant-a');
      expect(f.event().event_type).toBe('account_provisioning_attempt');
      expect(f.event().resolved).toBe(false);
      expect(persistedCustody).toBe('unknown');
    },
  );

  it.each(['unknown', 'verified'])(
    'R5 cleanup: a delegated %s custody record cannot delete an occupied identity',
    async (custody) => {
      const f = fixture('profiles', false);
      f.profiles.findUnique.mockRejectedValueOnce(
        new Error('lookup unavailable'),
      );
      await expect(
        f.service.create(dto, 'admin-b', 'tenant-b'),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      const event = f.event();
      event.event_type = 'provisioning_cleanup_required';
      event.metadata.auth_user_id = 'identity-a';
      event.metadata.identity_custody = custody;
      event.metadata.resources = ['staff', 'profile', 'public_user'];
      await f.cleanup.repairPending();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.updateUserById).not.toHaveBeenCalled();
      expect(event.resolved).toBe(false);
    },
  );

  it('R5 race: lost quarantine persistence remains safe in the delayed worker', async () => {
    const f = fixture('profiles', true);
    f.audit.updateMany.mockImplementation(async ({ data }) => {
      if (data.metadata?.identity_custody === 'conflict')
        throw new Error('quarantine unavailable');
      Object.assign(f.event(), structuredClone(data));
      return { count: 1 };
    });
    await expect(
      f.service.create(dto, 'admin-b', 'tenant-b'),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    await f.worker.reconcilePending();
    await f.cleanup.repairPending();
    expect(f.event().resolved).toBe(false);
    expect(f.rows.get('profiles')?.tenant_id).toBe('tenant-a');
    expect(f.staffCreate).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.updateUserById).not.toHaveBeenCalled();
  });

  it('R5 recovery: absence verification cannot manufacture a missing creation receipt', async () => {
    const f = fixture('profiles', false);
    f.rows.clear();
    f.profiles.findUnique.mockRejectedValueOnce(
      new Error('lookup unavailable'),
    );
    await expect(
      f.service.create(dto, 'admin-b', 'tenant-b'),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(f.event().metadata.identity_custody).toBe('unknown');
    await f.worker.reconcilePending();
    expect(f.event().metadata.identity_custody).toBe('unknown');
    await f.cleanup.repairPending();
    expect(f.deleteUser).not.toHaveBeenCalledWith('identity-a');
    expect(f.updateUserById).not.toHaveBeenCalledWith('identity-a', {
      ban_duration: '876000h',
    });
    expect(f.event().resolved).toBe(false);
  });

  it('R5 compensation: a non-unique write failure cannot delete a late foreign identity', async () => {
    const f = fixture('profiles', true);
    f.profiles.create.mockRejectedValueOnce(new Error('write unavailable'));
    await expect(
      f.service.create(dto, 'admin-b', 'tenant-b'),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    await f.worker.reconcilePending();
    await f.cleanup.repairPending();
    expect(f.rows.get('profiles')?.tenant_id).toBe('tenant-a');
    expect(f.staffCreate).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.updateUserById).not.toHaveBeenCalled();
  });
});
