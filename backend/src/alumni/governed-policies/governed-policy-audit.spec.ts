/**
 * The policy lifecycle's one audit write does what AuditService.logAwait did
 * for it: the canonical row on the writing transaction when one is given, the
 * structured AUDIT line once per write, and no acknowledgement of a failure.
 */
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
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
const written = () => jest.fn(() => Promise.resolve({}));
const failing = (error: Error) => jest.fn(() => Promise.reject(error));
const over = (create: jest.Mock) =>
  prismaClientDouble({ audit_logs: { create } });

describe('alumni policy audit writer', () => {
  let lines: jest.SpyInstance;
  beforeEach(() => {
    lines = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  /** Each emitted line with the context it was logged under. */
  const emitted = () =>
    lines.mock.calls.map((call, i) => [
      (lines.mock.contexts[i] as { context?: string }).context,
      ...call,
    ]);

  it('writes the row on the given transaction, not beside it', async () => {
    const outside = written();
    const inside = written();
    await canonicalPolicyAudit(over(outside)).logAwait(params, {
      tx: over(inside),
    });
    expect(inside).toHaveBeenCalledWith({ data: row });
    expect(outside).not.toHaveBeenCalled();
  });

  it('emits the line AuditService emits, once for each write', async () => {
    await new AuditService(over(written())).logAwait(params, {
      failClosed: true,
    });
    const before = emitted();
    expect(before).toHaveLength(1);
    lines.mockClear();

    const audit = canonicalPolicyAudit(over(written()));
    await audit.logAwait(params, { failClosed: true });
    expect(emitted()).toEqual(before);
    await audit.logAwait(params, { tx: over(written()) });
    expect(emitted()).toEqual([...before, ...before]);
  });

  it('refuses to acknowledge a write that failed', async () => {
    const create = failing(new Error('audit store down'));
    const refusal = canonicalPolicyAudit(over(create)).logAwait(params, {
      failClosed: true,
    });
    await expect(refusal).rejects.toBeInstanceOf(InternalServerErrorException);
    await expect(refusal).rejects.toThrow('Audit record could not be written');
    expect(create).toHaveBeenCalledWith({ data: row });
  });

  it('passes a serialization conflict through for the caller to retry', async () => {
    const conflict = new Prisma.PrismaClientKnownRequestError('conflict', {
      code: 'P2034',
      clientVersion: 'test',
    });
    await expect(
      canonicalPolicyAudit(over(written())).logAwait(params, {
        tx: over(failing(conflict)),
      }),
    ).rejects.toBe(conflict);
  });
});
