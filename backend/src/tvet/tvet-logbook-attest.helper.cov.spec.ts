import { NotFoundException } from '@nestjs/common';
import { attestLogbookEntry } from './tvet-logbook-attest.helper';

describe('attestLogbookEntry', () => {
  it('404s when the entry is outside the caller scope', async () => {
    const prisma = { attachment_logbooks: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(
      attestLogbookEntry(prisma as never, {} as never, {
        entryId: 'entry-1',
        tenantId: 'tenant-1',
        ctx: { tenantId: 'tenant-1', userId: 'user-1', userRoles: ['student'] } as never,
        input: { intent_id: 'idem-test-1' } as never,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.attachment_logbooks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 'entry-1', tenant_id: 'tenant-1' }) }),
    );
  });
});
