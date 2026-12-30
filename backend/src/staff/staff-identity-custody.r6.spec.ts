import { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  BackendProvisioningPending,
  type BackendProvisioningSaga,
  compensateBackendProvisioningSaga,
} from '../common/provisioning-saga.helper';
import { ProvisioningCleanupService } from '../queues/provisioning-cleanup.service';
import { createStaffIdentityRows } from './staff-identity-attachment.helper';

// INV-TENANCY-001: real application helpers with a stateful CAS/provider double.
function fixture() {
  const saga: BackendProvisioningSaga = {
    id: 'attempt',
    tenantId: 'tenant',
    metadata: {
      schema_version: 1,
      normalized_email: 'staff@example.test',
      role: 'teacher',
      frontend_url: 'https://portal.example.test',
      expected_resources: ['staff', 'profile', 'public_user'],
      effect_fingerprint: 'fingerprint',
      owner_token: 'owner',
      stage: 'auth_created',
      auth_user_id: 'identity',
      identity_custody: 'verified',
      attempt_started_at: new Date(0).toISOString(),
      auth_created_at: new Date(0).toISOString(),
      auth_creation_attempt_id: 'attempt',
      auth_creation_user_id: 'identity',
      auth_creation_operation: 'admin.createUser',
      updated_at: new Date(0).toISOString(),
    },
  };
  const event = {
    id: saga.id,
    tenant_id: saga.tenantId,
    event_type: 'provisioning_cleanup_required',
    metadata: { ...saga.metadata, resources: saga.metadata.expected_resources },
    resolved: false,
    provisioning_cleanup_claim: null as string | null,
    provisioning_identity_attached: false,
  };
  let occupied = false;
  let onPending = async () => {};
  const audit = {
    findMany: jest.fn(async () => [structuredClone(event)]),
    count: jest.fn(async () => Number(!event.resolved)),
    findFirst: jest.fn(
      async ({ where }: { where: Prisma.security_audit_eventsWhereInput }) =>
        where.provisioning_cleanup_claim === event.provisioning_cleanup_claim &&
        !event.provisioning_identity_attached &&
        !event.resolved
          ? structuredClone(event)
          : null,
    ),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Prisma.security_audit_eventsWhereInput;
        data: Partial<typeof event>;
      }) => {
        if (data.provisioning_cleanup_claim) {
          if (
            occupied ||
            event.provisioning_identity_attached ||
            event.provisioning_cleanup_claim
          )
            return { count: 0 };
        }
        if (data.provisioning_identity_attached) {
          if (
            where.provisioning_cleanup_claim === null &&
            event.provisioning_cleanup_claim
          )
            return { count: 0 };
        }
        Object.assign(event, structuredClone(data));
        if (data.metadata?.stage === 'cleanup_pending') await onPending();
        return { count: 1 };
      },
    ),
  };
  const identity = () => ({
    findUnique: jest.fn(async () => (occupied ? { id: 'identity' } : null)),
    create: jest.fn(async () => {
      occupied = true;
      return { id: 'identity' };
    }),
    deleteMany: jest.fn(async () => ({ count: 0 })),
  });
  const profiles = identity();
  const publicUsers = identity();
  const domainDelete = jest.fn(async () => ({ count: 0 }));
  const tx = {
    security_audit_events: audit,
    profiles,
    public_users: publicUsers,
    staff: { deleteMany: domainDelete },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(
      async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    ),
  } as PrismaService;
  const ban = jest.fn(async () => ({ error: null }));
  const deleteUser = jest.fn(async () => ({ error: null }));
  const client = {
    auth: { admin: { updateUserById: ban, deleteUser } },
  } as SupabaseClient;
  const getClient = jest.fn(() => client);
  const worker = new ProvisioningCleanupService(prisma, {
    getClient,
  } as SupabaseService);
  const attach = () =>
    createStaffIdentityRows(
      prisma,
      { fullName: 'Other Staff', email: 'other@example.test', role: 'teacher' },
      'identity',
      saga.tenantId,
      'other-school',
    );
  return {
    saga,
    event,
    prisma,
    worker,
    ban,
    deleteUser,
    domainDelete,
    profiles,
    getClient,
    attach,
    audit,
    occupied: () => occupied,
    onPending: (hook: () => Promise<void>) => {
      onPending = hook;
    },
  };
}

describe('R6 durable identity cleanup custody', () => {
  it.each([undefined, 2])(
    'R6 legacy: schema %s never authorizes destruction',
    async (version) => {
      const f = fixture();
      const metadata: Prisma.JsonObject = { ...f.event.metadata };
      if (version === undefined) delete metadata.schema_version;
      else metadata.schema_version = version;
      Object.assign(f.event, { metadata });
      await f.attach();
      const result = await f.worker.repairPending();
      expect(result).toEqual({ repaired: 0, failed: 1, remaining: 1 });
      expect(f.ban).not.toHaveBeenCalled();
      expect(f.deleteUser).not.toHaveBeenCalled();
      expect(f.domainDelete).not.toHaveBeenCalled();
      expect(f.event.resolved).toBe(false);
    },
  );

  it('R6 delayed ban: attachment cannot transfer custody while acknowledgement is pending', async () => {
    const f = fixture();
    let attachment: unknown;
    f.ban.mockImplementation(async () => {
      attachment = await f.attach().catch((error: unknown) => error);
      return { error: null };
    });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 1,
      failed: 0,
      remaining: 0,
    });
    expect(attachment).toBeInstanceOf(Error);
    expect(f.occupied()).toBe(false);
    expect(f.deleteUser).toHaveBeenCalledWith('identity');
  });

  it('R6 legacy empty: even an unoccupied schema-less receipt is indeterminate', async () => {
    const f = fixture();
    const metadata: Prisma.JsonObject = { ...f.event.metadata };
    delete metadata.schema_version;
    Object.assign(f.event, { metadata });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(f.ban).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
  });

  it('R6 lost preban claim: getClient cannot authorize ban after authority loss', async () => {
    const f = fixture();
    const client = f.getClient();
    f.getClient.mockImplementation(() => {
      f.event.provisioning_cleanup_claim = 'different-owner';
      return client;
    });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(f.ban).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.domainDelete).not.toHaveBeenCalled();
  });

  it('R6 lost delayed claim: pending ban acknowledgement cannot authorize later domain or Auth deletion', async () => {
    const f = fixture();
    f.ban.mockImplementation(async () => {
      f.event.provisioning_cleanup_claim = 'different-owner';
      return { error: null };
    });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(f.domainDelete).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.event.resolved).toBe(false);
  });

  it('R6 lost final claim: domain acknowledgement cannot authorize Auth deletion after authority loss', async () => {
    const f = fixture();
    f.domainDelete.mockImplementation(async () => {
      f.event.provisioning_cleanup_claim = 'different-owner';
      return { count: 0 };
    });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 0,
      failed: 1,
      remaining: 1,
    });
    expect(f.deleteUser).not.toHaveBeenCalled();
    expect(f.event.resolved).toBe(false);
  });

  it('R6 exclusivity: a second worker cannot reuse an in-flight cleanup claim', async () => {
    const f = fixture();
    f.ban.mockImplementation(async () => {
      await expect(f.worker.repairPending()).resolves.toEqual({
        repaired: 0,
        failed: 1,
        remaining: 1,
      });
      return { error: null };
    });
    await expect(f.worker.repairPending()).resolves.toEqual({
      repaired: 1,
      failed: 0,
      remaining: 0,
    });
    expect(f.ban).toHaveBeenCalledTimes(1);
    expect(f.deleteUser).toHaveBeenCalledTimes(1);
  });

  it('R6 lost claim acknowledgement: a persisted claim is not stolen on retry', async () => {
    const f = fixture();
    const update = f.audit.updateMany.getMockImplementation()!;
    f.audit.updateMany.mockImplementation(async (input) => {
      const result = await update(input);
      if (input.data.provisioning_cleanup_claim)
        throw new Error('claim acknowledgement lost');
      return result;
    });
    await f.worker.repairPending();
    expect(f.event.provisioning_cleanup_claim).not.toBeNull();
    await f.worker.repairPending();
    expect(f.ban).not.toHaveBeenCalled();
    expect(f.deleteUser).not.toHaveBeenCalled();
    await expect(f.attach()).rejects.toThrow('held for cleanup');
  });

  it('R6 preban: attachment between absence and getClient cannot take cleanup custody', async () => {
    const f = fixture();
    let attachment: Promise<unknown> = Promise.resolve();
    f.getClient.mockImplementation(() => {
      attachment = f.attach().catch((error: unknown) => error);
      return {
        auth: { admin: { updateUserById: f.ban, deleteUser: f.deleteUser } },
      } as SupabaseClient;
    });
    await f.worker.repairPending();
    expect(await attachment).toBeInstanceOf(Error);
    expect(f.occupied()).toBe(false);
    expect(f.event.resolved).toBe(true);
  });

  it('R6 foreground: custody acquired during cleanup_pending persistence prevents rollback', async () => {
    const f = fixture();
    f.event.event_type = 'account_provisioning_attempt';
    f.onPending(async () => {
      await f.attach();
    });
    const rollback = jest.fn(async () => {});
    const outcome: unknown = await compensateBackendProvisioningSaga(
      f.prisma,
      f.saga,
      rollback,
    ).catch((error: unknown) => error);
    expect(outcome).toBeInstanceOf(BackendProvisioningPending);
    expect(rollback).not.toHaveBeenCalled();
    expect(f.event.resolved).toBe(false);
  });
});
