import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformAuditJobsService } from './platform-audit-jobs.service';
import {
  readProviderAuthAudit,
  type ProviderAuthAuditReader,
} from './provider-auth-audit-reader.helper';

/** J083 is producer-premise closure only, not audit disclosure approval. */
describe('provider-owned auth audit read boundary (J083)', () => {
  function reader() {
    const findMany = jest.fn();
    const port: ProviderAuthAuditReader = { findMany };
    return { port, findMany };
  }

  it('returns populated provider history unchanged using only a read capability', async () => {
    const { port, findMany } = reader();
    const rows = [{ id: 'provider-event-1', payload: { action: 'login' } }];
    findMany.mockResolvedValue(rows);
    await expect(readProviderAuthAudit(port)).resolves.toBe(rows);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledWith({
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    expect(Object.keys(port)).toEqual(['findMany']);
  });

  it.each([
    [1, 1],
    [17, 17],
    [10000, 100],
    [-5, 1],
    [0, 100],
    [Number.NaN, 100],
  ])('preserves the existing limit contract for %s', async (input, take) => {
    const { port, findMany } = reader();
    findMany.mockResolvedValue([]);
    await expect(readProviderAuthAudit(port, input)).resolves.toEqual([]);
    expect(findMany).toHaveBeenCalledWith({
      orderBy: { created_at: 'desc' },
      take,
    });
  });

  it('does not turn denied or unavailable provider history into an empty success', async () => {
    const { port, findMany } = reader();
    const failure = new Error('provider audit read denied');
    findMany.mockRejectedValue(failure);
    await expect(readProviderAuthAudit(port, 10)).rejects.toBe(failure);
    expect(findMany).toHaveBeenCalledTimes(1);
  });

  it('keeps the platform service wired to the read-only boundary without writing application facts', async () => {
    const { port, findMany } = reader();
    const rows = [{ id: 'provider-event-2' }];
    findMany.mockResolvedValue(rows);
    const auditWrite = jest.fn();
    const providerWrite = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        PlatformAuditJobsService,
        {
          provide: PrismaService,
          useValue: {
            audit_log_entries: { ...port, create: providerWrite },
            audit_logs: { create: auditWrite },
          },
        },
      ],
    }).compile();
    try {
      const service = module.get(PlatformAuditJobsService);
      await expect(service.getAuditLogs(7)).resolves.toBe(rows);
      expect(findMany).toHaveBeenCalledWith({
        orderBy: { created_at: 'desc' },
        take: 7,
      });
      expect(providerWrite).not.toHaveBeenCalled();
      expect(auditWrite).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
