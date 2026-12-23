/**
 * The policy lifecycle's one audit write: the canonical writer, on the writing
 * transaction when one is given, and never acknowledged when it fails.
 */
import { prismaClientDouble } from '../../common/testing/prisma-double.spec-helper';
import { canonicalPolicyAudit } from './governed-policy-audit';

const params = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  schoolId: 'school-1',
  action: 'CREATE',
  resourceType: 'alumni.policy.receipt',
  resourceId: 'receipt-1',
  changes: { version: 1 },
};
const row = expect.objectContaining({
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  resource_type: 'alumni.policy.receipt',
  resource_id: 'receipt-1',
});

describe('alumni policy audit writer', () => {
  it('writes the row on the given transaction, not beside it', async () => {
    const outside = jest.fn(() => Promise.resolve({}));
    const inside = jest.fn(() => Promise.resolve({}));
    const audit = canonicalPolicyAudit(
      prismaClientDouble({ audit_logs: { create: outside } }),
    );
    await audit.logAwait(params, {
      tx: prismaClientDouble({ audit_logs: { create: inside } }),
    });
    expect(inside).toHaveBeenCalledWith({ data: row });
    expect(outside).not.toHaveBeenCalled();
  });

  it('writes a refusal on its own and surfaces a failed write', async () => {
    const create = jest.fn(() => Promise.reject(new Error('audit store down')));
    const audit = canonicalPolicyAudit(
      prismaClientDouble({ audit_logs: { create } }),
    );
    await expect(audit.logAwait(params, { failClosed: true })).rejects.toThrow(
      'audit store down',
    );
    expect(create).toHaveBeenCalledWith({ data: row });
  });
});
