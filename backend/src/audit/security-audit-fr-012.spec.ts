import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PlatformPaginationQueryDto } from '../platform/dto/platform-tenants-query.dto';
import { PlatformRevenueService } from '../platform/platform-revenue.service';
import { readAuditChainPage } from './audit-chain.helper';
import { AUDIT_STREAM_PAGE } from './audit-export-stream.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-012: interactive audit reads page at 100 or fewer, vocabulary reads
 * are bounded, exports stream in bounded pages, and every statement
 * predicates the tenant explicitly.
 */
describe('FR-012 bounded, tenant-predicated audit reads', () => {
  it('validates the platform audit-log limit (no unvalidated limit)', async () => {
    const tooBig = plainToInstance(PlatformPaginationQueryDto, {
      limit: '5000',
    });
    expect((await validate(tooBig)).length).toBeGreaterThan(0);
    const ok = plainToInstance(PlatformPaginationQueryDto, { limit: '50' });
    expect(await validate(ok)).toHaveLength(0);
  });

  it('bounds the distinct vocabulary reads and returns no counts', async () => {
    const findMany = jest.fn().mockResolvedValue([{ action: 'CREATE' }]);
    const service = Object.create(
      PlatformRevenueService.prototype,
    ) as PlatformRevenueService;
    (service as unknown as { prisma: unknown }).prisma = {
      audit_logs: { findMany },
    };
    expect(await service.getAuditActions()).toEqual(['CREATE']);
    expect(findMany.mock.calls[0][0].take).toBeLessThanOrEqual(100);
    findMany.mockResolvedValue([{ resource_type: 'invoice' }]);
    await service.getAuditEntityTypes();
    expect(findMany.mock.calls[1][0].take).toBeLessThanOrEqual(100);
  });

  it('streams exports in bounded keyset pages predicated on tenant and chain scope', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    await readAuditChainPage(
      { audit_logs: { findMany } } as unknown as PrismaService,
      't-1',
      1,
      10,
      AUDIT_STREAM_PAGE,
    );
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 't-1', chain_scope: 't-1' },
      orderBy: { sequence: 'asc' },
      take: AUDIT_STREAM_PAGE,
    });
    expect(AUDIT_STREAM_PAGE).toBeLessThanOrEqual(1000);
  });
});
