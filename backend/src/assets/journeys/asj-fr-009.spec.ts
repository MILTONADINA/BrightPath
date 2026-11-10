import { Prisma } from '@prisma/client';
import { advisoryFor } from './asj-acquisition.helper';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import { SCHOOL, TENANT, makeFakePrisma, writesTo } from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const item = (qty: string, min: string | null) => ({
  id: 'item-1',
  organization_id: SCHOOL,
  current_quantity: new Prisma.Decimal(qty),
  min_stock_level: min === null ? null : new Prisma.Decimal(min),
  unit: 'box',
  updated_at: new Date('2026-11-01T00:00:00Z'),
});

describe('FR-009 a threshold crossing creates only an advisory', () => {
  it('creates an advisory at or below the threshold', () => {
    expect(advisoryFor(item('3', '5'))).toMatchObject({ itemId: 'item-1', unit: 'box' });
    expect(advisoryFor(item('6', '5'))).toBeNull();
    expect(advisoryFor(item('0', null))).toBeNull();
  });

  it('keys the advisory by the source projection version so re-runs reconcile', () => {
    expect(advisoryFor(item('3', '5'))?.sourceVersion).toBe(advisoryFor(item('3', '5'))?.sourceVersion);
    expect(advisoryFor(item('2', '5'))?.sourceVersion).not.toBe(advisoryFor(item('3', '5'))?.sourceVersion);
  });

  it('the job writes advisories only, skipping duplicates, and never orders or pays', async () => {
    const prisma = makeFakePrisma();
    prisma.$queryRaw.mockResolvedValue([item('1', '5')]);
    prisma.stock_advisories.createMany.mockResolvedValue({ count: 1 });
    const service = new AssetJourneyAdvisoriesService(prisma as unknown as PrismaService);
    const out = await service.evaluateThresholds(TENANT, SCHOOL);
    expect(out).toEqual({ created: 1, nextCursor: null });
    expect(prisma.stock_advisories.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
    expect(writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(writesTo(prisma, 'purchase_commitments')).toBe(0);
    expect(writesTo(prisma, 'purchase_requisitions')).toBe(0);
  });

  it('exposes no ordering method', () => {
    const methods = Object.getOwnPropertyNames(AssetJourneyAdvisoriesService.prototype);
    expect(methods.filter((m) => /order|purchase|pay/i.test(m))).toEqual([]);
  });
});
