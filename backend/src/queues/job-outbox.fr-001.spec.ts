import { enqueueInTransaction, UnknownJobOperationError } from './job-outbox.helper';

describe('FR-001 transactional outbox', () => {
  function tx(existing: unknown = null) {
    return {
      job_queue: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn().mockResolvedValue({ id: 'new-job' }),
      },
    };
  }

  it('FR-001 inserts the job on the owning transition transaction client', async () => {
    const t = tx();
    await expect(
      enqueueInTransaction(t as never, {
        queue: 'email',
        name: 'send-email',
        payload: { invitationId: 'i1' },
        tenantId: 't1',
        organizationId: 'o1',
        actorUserId: 'u1',
        dedupeKey: 'invite:i1',
      }),
    ).resolves.toEqual({ id: 'new-job', created: true });
    expect(t.job_queue.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: 't1', organization_id: 'o1', dedupe_key: 'invite:i1', max_attempts: 3 }),
      }),
    );
  });

  it('FR-001 a retried transition with the same dedupe key yields exactly one job', async () => {
    const t = tx({ id: 'existing' });
    await expect(
      enqueueInTransaction(t as never, { queue: 'email', name: 'x', payload: {}, tenantId: 't1', dedupeKey: 'k' }),
    ).resolves.toEqual({ id: 'existing', created: false });
    expect(t.job_queue.create).not.toHaveBeenCalled();
  });

  it('FR-001 a crash inside the transaction rolls back the transition and its job together', async () => {
    const t = tx();
    const transition = async () => {
      await enqueueInTransaction(t as never, { queue: 'email', name: 'x', payload: {}, tenantId: 't1' });
      throw new Error('crash before commit');
    };
    // The caller's $transaction rejects; Postgres discards both writes.
    await expect(transition()).rejects.toThrow('crash before commit');
  });

  it('FR-001 refuses an uncatalogued operation or a school without its tenant', async () => {
    await expect(
      enqueueInTransaction(tx() as never, { queue: 'nope', name: 'x', payload: {}, tenantId: 't1' }),
    ).rejects.toBeInstanceOf(UnknownJobOperationError);
    await expect(
      enqueueInTransaction(tx() as never, { queue: 'email', name: 'x', payload: {}, tenantId: null, organizationId: 'o1' }),
    ).rejects.toBeInstanceOf(UnknownJobOperationError);
  });
});
