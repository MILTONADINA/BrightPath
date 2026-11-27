import { persistAuditWrite } from './audit-dual-write.helper';
import { appendAuditFact } from './audit-fact-writer.helper';

jest.mock('./audit-fact-writer.helper', () => ({ appendAuditFact: jest.fn() }));

const params = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  action: 'read',
  resourceType: 'widget',
  resourceId: 'w-1',
};

describe('persistAuditWrite', () => {
  it('refuses a fact whose tenant differs from the legacy row', async () => {
    await expect(
      persistAuditWrite({} as never, params, {
        fact: { tenantId: 'other' } as never,
      }),
    ).rejects.toThrow('Audit fact tenant differs from the audit log tenant');
  });

  it('writes the legacy row and the fact on the caller transaction', async () => {
    const tx = { audit_logs: { create: jest.fn() } };
    const fact = { tenantId: 'tenant-1' };
    await persistAuditWrite({} as never, params, {
      tx: tx as never,
      fact: fact as never,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          action: 'read',
        }),
      }),
    );
    expect(appendAuditFact).toHaveBeenCalledWith(tx, fact);
  });
});
