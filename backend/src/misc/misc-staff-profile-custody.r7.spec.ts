import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { ProvisioningAttemptReconciliationService } from '../queues/provisioning-attempt-reconciliation.service';
import { creationFromInviteFixture } from '../common/provisioning-receipt.spec-helper';
import { provisionImportedStaffProfile } from './misc-staff-profile-provisioning.helper';

interface Receipt {
  id: string;
  tenant_id: string;
  event_type: string;
  metadata: Prisma.JsonValue | null;
  resolved: boolean;
  provisioning_cleanup_claim: string | null;
  provisioning_identity_attached: boolean;
}

function fixture() {
  let receipt: Receipt | null = null;
  let occupied = false;
  const metadata = () => {
    const value = receipt?.metadata;
    return value && typeof value === 'object' && !Array.isArray(value)
      ? value
      : {};
  };
  const audit = {
    findMany: jest.fn(async () => (receipt ? [structuredClone(receipt)] : [])),
    count: jest.fn(async () => Number(receipt !== null && !receipt.resolved)),
    create: jest.fn(
      async ({
        data,
      }: {
        data: Omit<
          Receipt,
          'provisioning_cleanup_claim' | 'provisioning_identity_attached'
        >;
      }) => {
        receipt = {
          ...data,
          provisioning_cleanup_claim: null,
          provisioning_identity_attached: false,
        };
        return receipt;
      },
    ),
    findFirst: jest.fn(
      async ({ where }: { where: Prisma.security_audit_eventsWhereInput }) =>
        receipt &&
        !receipt.resolved &&
        !receipt.provisioning_identity_attached &&
        where.provisioning_cleanup_claim === receipt.provisioning_cleanup_claim
          ? structuredClone(receipt)
          : null,
    ),
    updateMany: jest.fn(async ({ data }: { data: Partial<Receipt> }) => {
      if (!receipt || receipt.resolved) return { count: 0 };
      if (
        data.provisioning_cleanup_claim &&
        (occupied ||
          receipt.provisioning_cleanup_claim ||
          receipt.provisioning_identity_attached)
      )
        return { count: 0 };
      Object.assign(receipt, structuredClone(data));
      return { count: 1 };
    }),
  };
  const prisma = {
    profiles: {
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === 'actor'
          ? { tenant_id: 'tenant', school_id: 'school' }
          : occupied
            ? { id: 'identity' }
            : null,
      ),
      upsert: jest.fn(),
    },
    public_users: {
      findUnique: jest.fn(async () => (occupied ? { id: 'identity' } : null)),
      upsert: jest.fn(),
    },
    organizations: { findFirst: jest.fn(async () => ({ id: 'school' })) },
    user_roles: {
      findMany: jest.fn(async () => [{ role: 'admin', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    security_audit_events: audit,
    $transaction: jest.fn(async () => {
      throw new Error('employment transaction aborted');
    }),
  };
  const deleteUser = jest.fn(async () => ({ error: null }));
  const inviteUserByEmail = jest.fn(async () => ({
    data: {
      user: {
        id: 'identity',
        email: 'staff@example.test',
        created_at: new Date().toISOString(),
        user_metadata: { provisioning_attempt_id: receipt?.id },
      },
    },
    error: null,
  }));
  const listUsers = jest.fn(async () => ({
    data: {
      users: [
        {
          id: 'identity',
          email: 'staff@example.test',
          user_metadata: { provisioning_attempt_id: receipt?.id },
        },
      ],
      nextPage: null,
    },
    error: null,
  }));
  const createUser = creationFromInviteFixture(inviteUserByEmail);
  const client = {
    auth: { admin: { createUser, inviteUserByEmail, deleteUser, listUsers } },
  } as SupabaseClient;
  const worker = new ProvisioningAttemptReconciliationService(
    prisma as PrismaService,
    { getClient: () => client } as SupabaseService,
    new ConfigService({}),
    {
      assertRedirectAllowed: async (target: string) => target,
    } as RedirectAllowlistService,
  );
  const run = () =>
    provisionImportedStaffProfile(prisma as PrismaService, client, 'actor', {
      full_name: 'Imported Staff',
      email: 'staff@example.test',
    });
  return {
    run,
    audit,
    prisma,
    deleteUser,
    inviteUserByEmail,
    listUsers,
    worker,
    metadata,
    receipt: () => receipt,
    attach: () => {
      occupied = true;
    },
  };
}

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('INV-TENANCY-001 R7 imported-staff rollback custody', () => {
  it('R7 attached identity: a transaction failure never destroys another principal', async () => {
    const f = fixture();
    f.prisma.$transaction.mockImplementation(async () => {
      f.attach();
      throw new Error('concurrent attachment won');
    });
    await expect(f.run()).rejects.toThrow();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.receipt()).toMatchObject({ resolved: false });
    expect(f.metadata()).toMatchObject({
      auth_user_id: 'identity',
      identity_custody: 'verified',
    });
  });

  it('R7 missing create receipt: failed persistence leaves a durable indeterminate attempt and no deletion', async () => {
    const f = fixture();
    const update = f.audit.updateMany.getMockImplementation()!;
    f.audit.updateMany.mockImplementation(async (input) => {
      const value = input.data.metadata;
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        value.stage === 'auth_created'
      ) {
        throw new Error('create receipt persistence unavailable');
      }
      return update(input);
    });
    await expect(f.run()).rejects.toThrow();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
    expect(f.receipt()).toMatchObject({ resolved: false });
    expect(f.metadata()).toMatchObject({
      stage: 'auth_indeterminate',
      identity_custody: 'unknown',
    });
  });

  it('R7 claim refusal: an attachment between the absence check and cleanup CAS prevents deletion', async () => {
    const f = fixture();
    const update = f.audit.updateMany.getMockImplementation()!;
    f.audit.updateMany.mockImplementation(async (input) => {
      const result = await update(input);
      const value = input.data.metadata;
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        value.stage === 'cleanup_pending'
      )
        f.attach();
      return result;
    });
    await expect(f.run()).rejects.toThrow();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.metadata()).toMatchObject({ stage: 'cleanup_pending' });
    expect(f.receipt()).toMatchObject({
      resolved: false,
      provisioning_cleanup_claim: null,
    });
  });

  it('R7 marker-only recovery: a lost provider acknowledgement cannot manufacture a create receipt', async () => {
    const f = fixture();
    f.inviteUserByEmail.mockRejectedValue(
      new Error('provider acknowledgement lost'),
    );
    await expect(f.run()).rejects.toThrow();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
    expect(f.metadata()).toMatchObject({
      stage: 'auth_indeterminate',
      identity_custody: 'unknown',
    });
    expect(f.receipt()).toMatchObject({ resolved: false });
  });

  it('R7 operator quarantine: the worker cannot promote a marker-only imported attempt into destructive cleanup', async () => {
    const f = fixture();
    const update = f.audit.updateMany.getMockImplementation()!;
    f.audit.updateMany.mockImplementation(async (input) => {
      const value = input.data.metadata;
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        value.stage === 'auth_created'
      )
        throw new Error('create receipt persistence unavailable');
      return update(input);
    });
    await expect(f.run()).rejects.toThrow();
    await expect(f.worker.reconcilePending()).resolves.toEqual({
      reconciled: 0,
      failed: 1,
      remaining: 1,
    });
    expect(f.listUsers).not.toHaveBeenCalled();
    expect(f.metadata()).toMatchObject({
      stage: 'auth_indeterminate',
      identity_custody: 'unknown',
    });
    expect(f.receipt()).toMatchObject({
      event_type: 'account_provisioning_attempt',
      resolved: false,
    });
    expect(f.deleteUser).not.toHaveBeenCalled();
  });

  it('R7 claim loss: rechecks persisted custody immediately before deletion', async () => {
    const f = fixture();
    f.audit.findFirst.mockResolvedValue(null);
    await expect(f.run()).rejects.toThrow();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.receipt()).toMatchObject({
      resolved: false,
      provisioning_cleanup_claim: expect.any(String),
    });
  });

  it('R7 legitimate rollback: a persisted create receipt and exclusive claim authorize exactly one deletion', async () => {
    const f = fixture();
    f.deleteUser.mockImplementation(async () => {
      expect(f.metadata()).toMatchObject({
        stage: 'cleanup_pending',
        auth_user_id: 'identity',
        identity_custody: 'verified',
      });
      expect(f.receipt()).toMatchObject({
        resolved: false,
        provisioning_cleanup_claim: expect.any(String),
      });
      expect(f.audit.findFirst).toHaveBeenCalled();
      return { error: null };
    });
    await expect(f.run()).rejects.toThrow(
      'Failed to create imported staff profile',
    );
    expect(f.deleteUser).toHaveBeenCalledTimes(1);
    expect(f.deleteUser).toHaveBeenCalledWith('identity');
    expect(f.receipt()).toMatchObject({ resolved: true });
    expect(f.metadata()).toMatchObject({ stage: 'failed' });
  });
});
