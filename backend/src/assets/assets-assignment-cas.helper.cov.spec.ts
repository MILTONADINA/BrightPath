import {
  assignAssetCas,
  unassignAssetCas,
} from './assets-assignment-cas.helper';
import type { PrismaService } from '../prisma/prisma.service';

const current = {
  organization_id: 'sch',
  assigned_to: 'holder',
  status: 'assigned',
  updated_at: new Date('2026-01-01T00:00:00.000Z'),
};

describe('assignment compare-and-set short circuits', () => {
  it('returns the row when it is already assigned to that person', async () => {
    const prisma = { assets: { updateMany: jest.fn() } };
    await expect(
      assignAssetCas(
        prisma as unknown as PrismaService,
        't',
        'a',
        current,
        'holder',
      ),
    ).resolves.toBe(current);
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('returns the row when it is already unassigned', async () => {
    const open = { ...current, assigned_to: null };
    const prisma = { assets: { updateMany: jest.fn() } };
    await expect(
      unassignAssetCas(prisma as unknown as PrismaService, 't', 'a', open),
    ).resolves.toBe(open);
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });
});
