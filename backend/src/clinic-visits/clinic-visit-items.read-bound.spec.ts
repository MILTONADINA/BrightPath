import { PayloadTooLargeException } from '@nestjs/common';
import { readClinicVisitItems } from './clinic-visit-items.helper';

/**
 * US-07.1 / FR-001: items live one row per (visit, kind) - UNIQUE
 * (visit_id, kind) plus the kind CHECK - so a read of N visits can return at
 * most 3N rows. Any more is refused, never silently truncated.
 */
describe('readClinicVisitItems read bound', () => {
  const findMany = jest.fn();
  const prisma = { clinic_visit_items: { findMany } } as never;
  const row = (visit: string, kind: string) => ({
    visit_id: visit,
    kind,
    content: `${kind} of ${visit}`,
  });

  afterEach(() => jest.clearAllMocks());

  it('asks for one row past the three-per-visit bound', async () => {
    findMany.mockResolvedValue([]);
    await readClinicVisitItems(prisma, 'tenant-1', ['v1', 'v2']);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 7 }));
  });

  it('returns a set at exactly the bound', async () => {
    findMany.mockResolvedValue(
      ['diagnosis', 'treatment', 'prescription'].map((k) => row('v1', k)),
    );
    const byVisit = await readClinicVisitItems(prisma, 'tenant-1', ['v1']);
    expect(byVisit.get('v1')).toEqual({
      diagnosis: 'diagnosis of v1',
      treatment: 'treatment of v1',
      prescription: 'prescription of v1',
    });
  });

  it('refuses more rows than three per visit', async () => {
    findMany.mockResolvedValue([
      row('v1', 'diagnosis'),
      row('v1', 'treatment'),
      row('v1', 'prescription'),
      row('v1', 'diagnosis'),
    ]);
    await expect(
      readClinicVisitItems(prisma, 'tenant-1', ['v1']),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });
});
