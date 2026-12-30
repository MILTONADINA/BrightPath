import { Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from './provisioning-saga.helper';

async function harness() {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const prisma = {
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      updateMany,
      // The custody claim fence re-reads the held claim before rollback.
      findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
    },
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const begun = await beginBackendProvisioningSaga(
    prisma,
    {
      tenantId: 'tenant-b',
      operationId: 'attempt',
      email: 'victim@example.test',
      role: 'teacher',
      organizationId: 'school-b',
      source: 'test',
      frontendUrl: '',
      expectedResources: ['staff'],
      effect: {},
    },
    'owner',
    new Date('2026-12-06T12:00:00.000Z'),
  );
  if (begun.status !== 'owned') throw new Error('Expected fresh attempt');
  const user = {
    id: 'victim',
    email: 'victim@example.test',
    created_at: '2026-12-06T12:00:00.000Z',
    user_metadata: { provisioning_attempt_id: begun.saga.id },
  };
  const inviteUserByEmail = jest
    .fn()
    .mockResolvedValue({ data: { user }, error: null });
  const listUsers = jest.fn().mockResolvedValue({
    data: { users: [user], nextPage: null },
    error: null,
  });
  const client = {
    auth: {
      admin: {
        inviteUserByEmail,
        listUsers,
        createUser: jest
          .fn()
          .mockResolvedValue({ data: { user }, error: null }),
      },
    },
  } as SupabaseClient;
  return {
    prisma,
    updateMany,
    saga: begun.saga,
    user,
    client,
    inviteUserByEmail,
  };
}

describe('W2-03a ownership admission and rollback', () => {
  afterEach(() => jest.restoreAllMocks());
  it('W2-03a: a pre-effect attempt without a recorded identity cannot authorize a rollback callback', async () => {
    const h = await harness();
    const rollback = jest.fn().mockResolvedValue(undefined);
    await compensateBackendProvisioningSaga(h.prisma, h.saga, rollback);
    expect(rollback).not.toHaveBeenCalled();
    expect(h.saga.metadata.stage).toBe('failed');
  });
  it.each(['success', 'response-loss'])(
    'W2-03a: %s never records auth_created for an old identity even with this marker',
    async (path) => {
      const h = await harness();
      h.user.created_at = '2025-01-01T00:00:00.000Z';
      if (path === 'response-loss')
        h.inviteUserByEmail.mockRejectedValueOnce(new Error('response lost'));
      await expect(
        inviteProvisionedIdentity(h.prisma, h.client, h.saga, {}),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(h.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({ stage: 'auth_created' }),
          }),
        }),
      );
      expect(h.saga.metadata.stage).toBe('auth_indeterminate');
    },
  );

  it.each(['marker', 'created-at', 'email'])(
    'W2-03a: invite success without provider %s is not ownership proof',
    async (missing) => {
      const h = await harness();
      if (missing === 'marker')
        h.user.user_metadata.provisioning_attempt_id = 'another-attempt';
      if (missing === 'created-at') h.user.created_at = '';
      if (missing === 'email') h.user.email = 'other@example.test';
      await expect(
        inviteProvisionedIdentity(h.prisma, h.client, h.saga, {}),
      ).rejects.toBeInstanceOf(BackendProvisioningPending);
      expect(h.saga.metadata.auth_user_id).toBeNull();
    },
  );

  it('W2-03a: rollback refuses a legacy auth_created id without durable creation proof', async () => {
    const h = await harness();
    h.saga.metadata = {
      ...h.saga.metadata,
      stage: 'auth_created',
      auth_user_id: 'victim',
      identity_custody: 'verified',
    };
    const rollback = jest.fn().mockResolvedValue(undefined);
    const log = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    await expect(
      compensateBackendProvisioningSaga(h.prisma, h.saga, rollback),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(rollback).not.toHaveBeenCalled();
    expect(h.saga.metadata.stage).toBe('cleanup_pending');
    expect(log).toHaveBeenCalledWith(
      'Provisioning ownership unproven; manual review required',
    );
    expect(h.updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ resolved: true }),
      }),
    );
  });

  it('W2-03a: provider proof is durable before auth_created and remains bound to the attempt', async () => {
    const h = await harness();
    await inviteProvisionedIdentity(h.prisma, h.client, h.saga, {});
    expect(h.saga.metadata).toMatchObject({
      attempt_started_at: h.user.created_at,
      auth_created_at: h.user.created_at,
      auth_creation_attempt_id: h.saga.id,
    });
    const rollback = jest.fn().mockResolvedValue(undefined);
    await compensateBackendProvisioningSaga(h.prisma, h.saga, rollback);
    expect(rollback).toHaveBeenCalledTimes(1);
    expect(h.saga.metadata.stage).toBe('failed');
  });
});
