import { BadRequestException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { PrismaService } from '../prisma/prisma.service';
import { creationFromInviteFixture } from './provisioning-receipt.spec-helper';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  completeBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from './provisioning-saga.helper';

describe('backend account provisioning saga', () => {
  const create = jest.fn();
  const findFirst = jest.fn();
  const updateMany = jest.fn();
  const inviteUserByEmail = jest.fn();
  const listUsers = jest.fn();
  const prisma = {
    security_audit_events: { create, findFirst, updateMany },
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const supabase = {
    auth: {
      admin: {
        inviteUserByEmail,
        listUsers,
        createUser: creationFromInviteFixture(inviteUserByEmail),
      },
    },
  };
  function freshUser(id: string) {
    const attempt = create.mock.calls.at(-1)[0].data;
    return {
      id,
      email: attempt.metadata.normalized_email,
      created_at: new Date().toISOString(),
      user_metadata: { provisioning_attempt_id: attempt.id },
    };
  }
  const plan = {
    tenantId: '6dfe5e39-7937-4b99-bf6e-3053245730d3',
    operationId: 'bulk-import:staff:row-4',
    email: ' New.Staff@Example.Test ',
    role: 'teacher',
    organizationId: '172f5c3b-9325-4a41-84ad-d1a83a97d503',
    source: 'backend-staff-create',
    frontendUrl: 'https://portal.example.test',
    expectedResources: ['profile', 'public_user', 'role', 'staff'],
    effect: { fullName: 'New Staff', staffNumber: 'STF-004' },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    create.mockResolvedValue({});
    updateMany.mockResolvedValue({ count: 1 });
    findFirst.mockResolvedValue({ id: 'held-claim' });
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
      error: null,
    });
  });

  it('persists the payload-bound marker before Auth and embeds its ID', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-a',
      new Date(0),
    );
    expect(begun.status).toBe('owned');
    if (begun.status !== 'owned') return;
    inviteUserByEmail.mockResolvedValue({
      data: { user: freshUser('auth-a') },
      error: null,
    });

    const identity = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      { full_name: 'New Staff', tenant_id: plan.tenantId },
    );
    await completeBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      identity.delivery,
    );

    const inserted = create.mock.calls[0][0].data;
    expect(inserted.event_type).toBe('account_provisioning_attempt');
    expect(inserted.metadata).toEqual(
      expect.objectContaining({
        normalized_email: 'new.staff@example.test',
        effect_fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
        stage: 'reserved',
      }),
    );
    expect(create.mock.invocationCallOrder[0]).toBeLessThan(
      inviteUserByEmail.mock.invocationCallOrder[0],
    );
    expect(inviteUserByEmail).toHaveBeenCalledWith('new.staff@example.test', {
      data: expect.objectContaining({
        provisioning_attempt_id: inserted.id,
      }),
    });
    expect(
      updateMany.mock.calls.map((call) => call[0].data.metadata.stage),
    ).toEqual(['auth_dispatching', 'auth_created', 'completed']);
  });

  it('retains the exact receipted creation after a lost invitation response', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockRejectedValue(new Error('socket closed'));
    supabase.auth.admin.createUser.mockResolvedValueOnce({
      data: { user: freshUser('auth-recovered') },
      error: null,
    });
    listUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'auth-recovered',
            created_at: new Date().toISOString(),
            email: 'NEW.STAFF@example.test',
            user_metadata: { provisioning_attempt_id: begun.saga.id },
          },
        ],
        nextPage: null,
      },
      error: null,
    });

    const identity = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
    );
    const completion = await completeBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      identity.delivery,
    );

    expect(identity.user.id).toBe('auth-recovered');
    expect(identity.delivery).toBe('in_doubt');
    expect(completion).toEqual({
      provisioning_status: 'pending_reconciliation',
      reconciliation_id: begun.saga.id,
    });
    expect(updateMany.mock.calls.at(-1)?.[0].data).toEqual(
      expect.objectContaining({
        resolved: false,
        metadata: expect.objectContaining({ stage: 'setup_in_doubt' }),
      }),
    );
  });

  it('returns a typed durable identity when Auth remains ambiguous', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockRejectedValue(new Error('socket closed'));

    const error = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getStatus()).toBe(202);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        code: 'PROVISIONING_RECONCILIATION_REQUIRED',
        reconciliation_id: begun.saga.id,
        stage: 'auth_indeterminate',
      }),
    );
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it('never adopts a conflicting account at the normalized email', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockResolvedValue({
      data: { user: null },
      error: { message: 'email exists' },
    });
    listUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'auth-other',
            email: 'new.staff@example.test',
            user_metadata: {},
          },
        ],
        nextPage: null,
      },
      error: null,
    });

    await expect(
      inviteProvisionedIdentity(
        prisma as unknown as PrismaService,
        supabase as never,
        begun.saga,
        {},
      ),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(updateMany.mock.calls.at(-1)?.[0].data).toEqual(
      expect.objectContaining({
        resolved: false,
        metadata: expect.objectContaining({ stage: 'auth_indeterminate' }),
      }),
    );
  });

  it('records cleanup before compensation and closes only after rollback', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockResolvedValue({
      data: { user: freshUser('auth-cleanup') },
      error: null,
    });
    await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
    );
    const rollback = jest.fn().mockResolvedValue(undefined);

    await compensateBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      rollback,
    );

    const stages = updateMany.mock.calls.flatMap((call) =>
      call[0].data.metadata ? [call[0].data.metadata.stage] : [],
    );
    expect(stages).toEqual([
      'auth_dispatching',
      'auth_created',
      'cleanup_pending',
      'failed',
    ]);
    expect(updateMany.mock.invocationCallOrder[2]).toBeLessThan(
      rollback.mock.invocationCallOrder[0],
    );
    expect(rollback.mock.invocationCallOrder[0]).toBeLessThan(
      updateMany.mock.invocationCallOrder.at(-1)!,
    );
  });

  it('returns the deterministic identity when attempt persistence cannot be read back', async () => {
    create.mockRejectedValueOnce(new Error('insert acknowledgement lost'));
    findFirst.mockRejectedValueOnce(new Error('read unavailable'));

    const error = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        stage: 'reserved',
      }),
    );
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('keeps Auth-directory response loss typed and retryable', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockRejectedValue(new Error('socket closed'));
    listUsers.mockRejectedValue(new Error('directory unavailable'));

    const error = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: begun.saga.id,
        stage: 'auth_indeterminate',
      }),
    );
  });

  it('does not collapse a lost finalization write after domain commit', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockResolvedValue({
      data: { user: freshUser('auth-finalize') },
      error: null,
    });
    const identity = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
    );
    updateMany.mockRejectedValueOnce(new Error('commit response lost'));

    const error = await completeBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      identity.delivery,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: begun.saga.id,
        stage: 'auth_created',
      }),
    );
  });

  it('keeps failed compensation open at cleanup_pending', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    inviteUserByEmail.mockResolvedValue({
      data: { user: freshUser('auth-cleanup-failure') },
      error: null,
    });
    await inviteProvisionedIdentity(
      prisma as PrismaService,
      supabase as SupabaseClient,
      begun.saga,
      {},
    );
    const rollback = jest.fn().mockRejectedValue(new Error('delete denied'));

    const error = await compensateBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      rollback,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: begun.saga.id,
        stage: 'cleanup_pending',
      }),
    );
    // The custody claim is its own CAS update; the last stage transition is
    // the last update that carries metadata.
    expect(
      updateMany.mock.calls
        .map((call) => call[0].data)
        .filter((data) => data.metadata !== undefined)
        .at(-1),
    ).toEqual(
      expect.objectContaining({
        resolved: false,
        metadata: expect.objectContaining({ stage: 'cleanup_pending' }),
      }),
    );
  });

  it('rejects a blank operation identity before persistence', async () => {
    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, {
        ...plan,
        operationId: '   ',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps corrupt recovered metadata pending under the deterministic ID', async () => {
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({ metadata: null, resolved: false });
    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
  });

  it('refuses operation-key reuse for changed provisioning intent', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: { ...inserted.metadata, effect_fingerprint: 'changed' },
      resolved: false,
    });

    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).rejects.toThrow('different provisioning intent');
  });

  it('replays only a completed account from a resolved attempt', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: {
        ...inserted.metadata,
        stage: 'completed',
        auth_user_id: 'auth-completed',
      },
      resolved: true,
    });

    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).resolves.toEqual({
      status: 'completed',
      accountId: 'auth-completed',
      reconciliationId: inserted.id,
    });
  });

  it('does not replay a resolved failed operation', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: { ...inserted.metadata, stage: 'failed' },
      resolved: true,
    });
    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).rejects.toThrow('already failed');
  });

  it('recognizes an attempt after it is delegated to the cleanup worker', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: {
        ...inserted.metadata,
        stage: 'cleanup_pending',
        auth_user_id: 'auth-cleanup',
      },
      resolved: true,
    });

    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).rejects.toThrow('already failed');
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: inserted.id, tenant_id: plan.tenantId },
      select: { metadata: true, resolved: true },
    });
  });

  it('claims only an unresolved pre-effect reservation', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: inserted.metadata,
      resolved: false,
    });

    const result = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-successor',
    );
    expect(result.status).toBe('owned');
    if (result.status === 'owned') {
      expect(result.saga.metadata.owner_token).toBe('owner-successor');
    }
  });

  it('returns pending when a reservation claim loses its compare-and-set', async () => {
    await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
      'owner-original',
    );
    const inserted = create.mock.calls[0][0].data;
    create.mockRejectedValueOnce(new Error('duplicate'));
    findFirst.mockResolvedValueOnce({
      metadata: inserted.metadata,
      resolved: false,
    });
    updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      beginBackendProvisioningSaga(prisma as unknown as PrismaService, plan),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
  });

  it('returns pending when a stage compare-and-set loses ownership', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      inviteProvisionedIdentity(
        prisma as unknown as PrismaService,
        supabase as never,
        begun.saga,
        {},
      ),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(inviteUserByEmail).not.toHaveBeenCalled();
  });
});
