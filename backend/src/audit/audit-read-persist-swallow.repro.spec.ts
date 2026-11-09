import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Repro for convergence module "audit", finding audit.service.ts:100 (cycles 1
 * and 2, high, INV-SEC-010). logAwait catches a failed audit_logs insert for
 * every action, including READ, and returns normally. The PHI caller
 * (health/health-profile.controller.ts:61-68) then releases the decrypted record
 * with no access row. INV-SEC-010: a delivery failure MUST NOT be swallowed as
 * if the audit record were written.
 */
describe('REPRO audit.service.ts:100 - READ access-audit persist failure is swallowed', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects when the READ audit insert fails, so PHI is not released unaudited', async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const create = jest.fn().mockRejectedValue(new Error('db down'));
    const module = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: { audit_logs: { create } } },
      ],
    }).compile();
    const service = module.get(AuditService);

    await expect(
      service.logAwait({
        tenantId: 'tenant-1',
        userId: 'user-1',
        action: 'READ',
        resourceType: 'HealthProfile',
        resourceId: 'student-1',
      }),
    ).rejects.toThrow('db down');
  });
});
