import { createDurableProcessStore, injectFault } from './durable-process-store';

describe('durable process fault injection', () => {
  it('throws until the fault is cleared', async () => {
    const store = createDurableProcessStore({
      tenantRows: [{ id: 'tenant-1' }],
      organizationRows: [{ id: 'org-1', tenant_id: 'tenant-1' }],
    } as never);
    const clear = injectFault(store, 'job_queue', 'create', 'stop-write');
    await expect(store.db.job_queue.create({ data: { id: 'job-1' } })).rejects.toThrow('stop-write');
    clear();
    await expect(store.db.job_queue.create({ data: { id: 'job-1' } })).resolves.toBeDefined();
  });
});
