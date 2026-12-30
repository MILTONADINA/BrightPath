import { Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuditService, type AuditLogParams } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';

// Ledger entry attendance-11. The hypothesis says a failed audit persist from
// AuditService.log() becomes an error log line with no retry. The code path:
// log() -> logAwait() -> warn-logs 'Audit log failed' for a non-READ,
// non-money, non-strict producer and returns. The failure stays visible
// (warn level, not swallowed silently) and log() never throws.
describe('AuditService.log() on a failed non-security audit write (ledger attendance-11)', () => {
  let service: AuditService;
  const prisma = { audit_logs: { create: jest.fn() } };
  const params: AuditLogParams = {
    tenantId: 'tenant-1',
    userId: 'user-1',
    action: 'CREATE',
    resourceType: 'attendance',
    resourceId: 'att-1',
  };

  beforeEach(async () => {
    prisma.audit_logs.create.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [AuditService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get<AuditService>(AuditService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('keeps the failure visible as a warn line and never throws to the caller', async () => {
    prisma.audit_logs.create.mockRejectedValueOnce(new Error('db down'));
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const error = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    expect(() => service.log(params)).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));

    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith('Audit log failed: db down');
    expect(error).not.toHaveBeenCalled();
  });
});
