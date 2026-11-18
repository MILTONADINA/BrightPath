import { ConflictException, NotFoundException } from '@nestjs/common';
import { startPlacementOnce } from './tvet-placement-start.helper';

describe('startPlacementOnce', () => {
  const args = { id: 'pl-1', tenantId: 'tenant-1', actorId: 'actor-1', intentId: 'idem-test-1' };

  it('returns a stored start and refuses a missing or unapproved placement', async () => {
    const stored = { id: 'start-1' };
    const prisma = {
      placement_starts: { findFirst: jest.fn().mockResolvedValue(stored) },
      industry_attachments: { findFirst: jest.fn() },
    };
    await expect(startPlacementOnce(prisma as never, {} as never, args)).resolves.toBe(stored);

    prisma.placement_starts.findFirst.mockResolvedValue(null);
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    await expect(startPlacementOnce(prisma as never, {} as never, args)).rejects.toBeInstanceOf(NotFoundException);

    prisma.industry_attachments.findFirst.mockResolvedValue({ id: 'pl-1', status: 'proposed' });
    await expect(startPlacementOnce(prisma as never, {} as never, args)).rejects.toBeInstanceOf(ConflictException);
  });
});
