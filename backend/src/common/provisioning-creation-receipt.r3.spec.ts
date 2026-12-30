import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from './provisioning-saga.helper';
import { receiptStore } from './provisioning-receipt.spec-helper';

async function fixture() {
  const receipts = receiptStore();
  const prisma = {
    security_audit_events: receipts,
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const begun = await beginBackendProvisioningSaga(
    prisma,
    {
      tenantId: 'tenant-b',
      operationId: 'receipt-race',
      email: 'new@example.test',
      role: 'teacher',
      organizationId: 'school-b',
      source: 'receipt-test',
      frontendUrl: '',
      expectedResources: ['staff'],
      effect: {},
    },
    'owner',
    new Date('2026-12-06T12:00:00.000Z'),
  );
  if (begun.status !== 'owned') throw new Error('Expected owned reservation');
  const user = {
    id: 'own-create-id',
    email: 'new@example.test',
    created_at: '2026-12-06T12:00:00.000Z',
    user_metadata: { provisioning_attempt_id: begun.saga.id },
  };
  const createUser = jest
    .fn()
    .mockResolvedValue({ data: { user }, error: null });
  const inviteUserByEmail = jest.fn(async () => {
    expect(receipts.current()?.metadata).toMatchObject({
      stage: 'auth_created',
      auth_user_id: user.id,
      auth_creation_user_id: user.id,
      auth_creation_attempt_id: begun.saga.id,
      auth_creation_operation: 'admin.createUser',
    });
    return { data: { user }, error: null };
  });
  const client = {
    auth: { admin: { createUser, inviteUserByEmail } },
  } as SupabaseClient;
  return {
    receipts,
    prisma,
    saga: begun.saga,
    user,
    client,
    createUser,
    inviteUserByEmail,
  };
}

describe('R3 exact create receipt and durable CAS', () => {
  it('holds a foreign invitation response even when that other identity is attached', async () => {
    const h = await fixture();
    h.prisma.profiles.findUnique.mockImplementation(
      ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === 'foreign-id' ? { id: 'foreign-id' } : null,
        ),
    );
    h.inviteUserByEmail.mockResolvedValueOnce({
      data: { user: { ...h.user, id: 'foreign-id' } },
      error: null,
    });
    await expect(
      inviteProvisionedIdentity(h.prisma, h.client, h.saga, {}),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(h.receipts.current()).toMatchObject({
      resolved: false,
      metadata: {
        stage: 'auth_created',
        auth_creation_user_id: h.user.id,
        auth_user_id: h.user.id,
      },
    });
  });
  it.each(['response lost', 'receipt write failed', 'receipt CAS lost'])(
    'holds the attempt without compensation when %s',
    async (failure) => {
      const h = await fixture();
      if (failure === 'response lost')
        h.createUser.mockRejectedValueOnce(new Error('response lost'));

      // Keep the dispatch write stateful even when injecting the subsequent failure.
      if (failure !== 'response lost') {
        const original = h.receipts.updateMany.getMockImplementation();
        h.receipts.updateMany.mockReset();
        h.receipts.updateMany.mockImplementation(async (args) => {
          if (args.data.metadata?.stage === 'auth_created') {
            if (failure === 'receipt write failed')
              throw new Error('receipt write failed');
            return { count: 0 };
          }
          if (!original) throw new Error('Missing stateful receipt store');
          return original(args);
        });
      }
      await expect(
        inviteProvisionedIdentity(h.prisma, h.client, h.saga, {}),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      const rollback = jest.fn();
      await expect(
        compensateBackendProvisioningSaga(h.prisma, h.saga, rollback),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(h.inviteUserByEmail).not.toHaveBeenCalled();
      expect(rollback).not.toHaveBeenCalled();
      expect(h.receipts.current()).toMatchObject({
        resolved: false,
        metadata: { stage: 'auth_indeterminate', auth_user_id: null },
      });
    },
  );

  it('the durable owner CAS prevents a stale create response from granting custody', async () => {
    const h = await fixture();
    h.createUser.mockImplementationOnce(async () => {
      const row = h.receipts.current();
      if (!row) throw new Error('Missing attempt');
      await h.receipts.updateMany({
        where: { id: row.id, resolved: false },
        data: { metadata: { ...row.metadata, owner_token: 'successor' } },
      });
      return { data: { user: h.user }, error: null };
    });
    await expect(
      inviteProvisionedIdentity(h.prisma, h.client, h.saga, {}),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
    expect(h.receipts.current()).toMatchObject({
      resolved: false,
      metadata: { owner_token: 'successor', auth_user_id: null },
    });
  });

  it('a genuinely fresh same-tick creation is compensated only after receipt persistence', async () => {
    const h = await fixture();
    await inviteProvisionedIdentity(h.prisma, h.client, h.saga, {});
    expect(h.createUser).toHaveBeenCalledWith({
      email: h.user.email,
      email_confirm: false,
      user_metadata: h.user.user_metadata,
    });
    expect(h.inviteUserByEmail).toHaveBeenCalledTimes(1);
    const rollback = jest.fn().mockResolvedValue(undefined);
    await compensateBackendProvisioningSaga(h.prisma, h.saga, rollback);
    expect(rollback).toHaveBeenCalledTimes(1);
    expect(h.receipts.current()).toMatchObject({
      resolved: true,
      metadata: { stage: 'failed', auth_creation_user_id: h.user.id },
    });
  });
});
