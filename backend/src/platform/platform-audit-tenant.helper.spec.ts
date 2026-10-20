import { Logger } from '@nestjs/common';
import { prototypeFixture } from '../../test/prototype-fixture';
import { PrismaService } from '../prisma/prisma.service';
import {
  findScheduledJobTenantId,
  findSupportTicketTenantId,
} from './platform-audit-tenant.helper';

const prismaWith = (queryRaw: jest.Mock) =>
  prototypeFixture(PrismaService, { $queryRaw: queryRaw });

describe.each([
  ['support ticket', findSupportTicketTenantId],
  ['scheduled job', findScheduledJobTenantId],
])('%s tenant lookup', (_name, find) => {
  it('returns the row tenant', async () => {
    const q = jest.fn().mockResolvedValue([{ tenant_id: 't-1' }]);
    await expect(find(prismaWith(q), 'id-1')).resolves.toBe('t-1');
  });

  it('returns null, never an empty string, for a missing row or tenant', async () => {
    await expect(
      find(prismaWith(jest.fn().mockResolvedValue([])), 'id-1'),
    ).resolves.toBeNull();
    await expect(
      find(
        prismaWith(jest.fn().mockResolvedValue([{ tenant_id: null }])),
        'id-1',
      ),
    ).resolves.toBeNull();
  });

  it('returns null when the optional table is absent', async () => {
    const q = jest.fn().mockRejectedValue(new Error('relation does not exist'));
    await expect(find(prismaWith(q), 'id-1')).resolves.toBeNull();
  });

  it('logs a non-missing-table DB failure at error level, not warn', async () => {
    const err = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const q = jest.fn().mockRejectedValue(new Error('connection reset'));
    await expect(find(prismaWith(q), 'id-1')).resolves.toBeNull();
    expect(err).toHaveBeenCalledWith(expect.stringContaining('is LOST'));
    err.mockRestore();
  });
});
