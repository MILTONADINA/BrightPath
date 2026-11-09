import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Repro for convergence module "audit", finding audit.service.ts:46 (cycles 1
 * and 2, medium detector rating raised to high: money path, INV-SEC-010).
 * log() attaches a .catch that logs at error level, but logAwait already
 * swallows DB failures (audit.service.ts:100-101), so for a persist failure the
 * .catch never runs and only a warn line is written. Money callers
 * (finance/payments-write.service.ts:67, payment-reversal.service.ts:34,
 * refunds-workflow.service.ts:31) get no error-level signal and no retry path.
 * INV-SEC-010: a delivery failure MUST remain visible or retryable.
 */
describe('REPRO audit.service.ts:46 - money-event audit persist failure never reaches the error path', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reports a failed Payment CREATE audit at error level', async () => {
    const errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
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

    service.log({
      tenantId: 'tenant-1',
      userId: 'user-1',
      action: 'CREATE',
      resourceType: 'Payment',
      resourceId: 'payment-1',
    });
    await new Promise((resolve) => setImmediate(resolve));

    expect(create).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Audit log not persisted'),
    );
  });
});
