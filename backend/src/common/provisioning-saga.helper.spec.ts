import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  BackendProvisioningPending,
  beginBackendProvisioningSaga,
  compensateBackendProvisioningSaga,
  completeBackendProvisioningSaga,
  inviteProvisionedIdentity,
} from './provisioning-saga.helper';
import { double } from '../../test/support/test-double';

describe('backend account provisioning saga', () => {
  const create = jest.fn();
  const findFirst = jest.fn();
  const updateMany = jest.fn();
  const createUser = jest.fn();
  const setup = { issueAndSend: jest.fn() };
  const listUsers = jest.fn();
  const prisma = {
    security_audit_events: { create, findFirst, updateMany },
  };
  const supabase = {
    auth: { admin: { createUser, listUsers } },
  };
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
    setup.issueAndSend.mockResolvedValue('SENT');
    create.mockResolvedValue({});
    updateMany.mockResolvedValue({ count: 1 });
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
    createUser.mockResolvedValue({
      data: { user: { id: 'auth-a' } },
      error: null,
    });

    const identity = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      { full_name: 'New Staff', tenant_id: plan.tenantId },
      setup,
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
      createUser.mock.invocationCallOrder[0],
    );
    // INV-SEC-030/031: no provider mail; the identity is created unconfirmed.
    expect(createUser).toHaveBeenCalledWith({
      email: 'new.staff@example.test',
      email_confirm: false,
      user_metadata: expect.objectContaining({
        provisioning_attempt_id: inserted.id,
      }),
    });
    expect(setup.issueAndSend).toHaveBeenCalledWith({
      userId: 'auth-a',
      email: 'new.staff@example.test',
      role: 'teacher',
      recipientName: 'New Staff',
    });
    expect(createUser.mock.invocationCallOrder[0]).toBeLessThan(
      setup.issueAndSend.mock.invocationCallOrder[0],
    );
    expect(identity.delivery).toBe('confirmed');
    expect(
      updateMany.mock.calls.map((call) => call[0].data.metadata.stage),
    ).toEqual(['auth_dispatching', 'auth_created', 'completed']);
  });

  it.each(['IN_DOUBT', 'UNDELIVERABLE'] as const)(
    'never confirms delivery while the setup link is %s',
    async (outcome) => {
      const begun = await beginBackendProvisioningSaga(
        double<PrismaService>(prisma),
        plan,
      );
      if (begun.status !== 'owned') throw new Error('not owned');
      createUser.mockResolvedValue({
        data: { user: { id: 'auth-b' } },
        error: null,
      });
      setup.issueAndSend.mockResolvedValue(outcome);

      const identity = await inviteProvisionedIdentity(
        double<PrismaService>(prisma),
        supabase as never,
        begun.saga,
        {},
        setup,
      );
      const completion = await completeBackendProvisioningSaga(
        double<PrismaService>(prisma),
        begun.saga,
        identity.delivery,
      );

      // The identity exists, but the saga stays an outbox for the queue.
      expect(identity.delivery).toBe('in_doubt');
      expect(setup.issueAndSend).toHaveBeenCalledWith(
        expect.objectContaining({ recipientName: null }),
      );
      expect(completion.provisioning_status).toBe('pending_reconciliation');
    },
  );

  it('recovers a lost invite response only from email plus the exact marker', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    createUser.mockRejectedValue(new Error('socket closed'));
    listUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'auth-recovered',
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
      setup,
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
    createUser.mockRejectedValue(new Error('socket closed'));

    const error = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
      setup,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getStatus()).toBe(202);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        code: 'PROVISIONING_RECONCILIATION_REQUIRED',
        reconciliation_id: begun.saga.id,
        stage: 'auth_dispatching',
      }),
    );
    expect(updateMany).toHaveBeenCalledTimes(1);
  });

  it('never adopts a conflicting account at the normalized email', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    createUser.mockResolvedValue({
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
        setup,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMany.mock.calls.at(-1)?.[0].data).toEqual(
      expect.objectContaining({
        resolved: true,
        metadata: expect.objectContaining({ stage: 'failed' }),
      }),
    );
  });

  it('records cleanup before compensation and closes only after rollback', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    createUser.mockResolvedValue({
      data: { user: { id: 'auth-cleanup' } },
      error: null,
    });
    await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
      setup,
    );
    const rollback = jest.fn().mockResolvedValue(undefined);

    await compensateBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      begun.saga,
      rollback,
    );

    const stages = updateMany.mock.calls.map(
      (call) => call[0].data.metadata.stage,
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
      updateMany.mock.invocationCallOrder[3],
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
    expect(createUser).not.toHaveBeenCalled();
  });

  it('keeps Auth-directory response loss typed and retryable', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    createUser.mockRejectedValue(new Error('socket closed'));
    listUsers.mockRejectedValue(new Error('directory unavailable'));

    const error = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
      setup,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BackendProvisioningPending);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        reconciliation_id: begun.saga.id,
        stage: 'auth_dispatching',
      }),
    );
  });

  it('does not collapse a lost finalization write after domain commit', async () => {
    const begun = await beginBackendProvisioningSaga(
      prisma as unknown as PrismaService,
      plan,
    );
    if (begun.status !== 'owned') throw new Error('not owned');
    createUser.mockResolvedValue({
      data: { user: { id: 'auth-finalize' } },
      error: null,
    });
    const identity = await inviteProvisionedIdentity(
      prisma as unknown as PrismaService,
      supabase as never,
      begun.saga,
      {},
      setup,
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
    expect(updateMany.mock.calls.at(-1)?.[0].data).toEqual(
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
        setup,
      ),
    ).rejects.toBeInstanceOf(BackendProvisioningPending);
    expect(createUser).not.toHaveBeenCalled();
  });
});
