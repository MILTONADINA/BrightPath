import { readClinicVisitItems } from './clinic-visit-items.helper';

describe('readClinicVisitItems', () => {
  it('returns an empty map without querying when there are no visits', async () => {
    const prisma = { clinic_visit_items: { findMany: jest.fn() } };
    expect(
      (await readClinicVisitItems(prisma as never, 't1', 'school-a', [])).size,
    ).toBe(0);
    expect(prisma.clinic_visit_items.findMany).not.toHaveBeenCalled();
  });

  it('is tenant- and leaf-school-predicated, bounded by visits x kinds, and groups items per visit', async () => {
    const prisma = {
      clinic_visit_items: {
        findMany: jest.fn().mockResolvedValue([
          { visit_id: 'v1', kind: 'diagnosis', content: 'flu' },
          { visit_id: 'v1', kind: 'treatment', content: 'rest' },
          { visit_id: 'v2', kind: 'prescription', content: null },
          { visit_id: 'v2', kind: 'unknown_kind', content: 'ignored' },
        ]),
      },
    };
    const out = await readClinicVisitItems(prisma as never, 't1', 'school-a', [
      'v1',
      'v2',
    ]);
    const call = prisma.clinic_visit_items.findMany.mock.calls[0][0];
    expect(call.where).toEqual({
      tenant_id: 't1',
      organization_id: 'school-a',
      visit_id: { in: ['v1', 'v2'] },
      kind: { in: ['diagnosis', 'treatment', 'prescription'] },
    });
    expect(call.take).toBe(6);
    expect(out.get('v1')).toEqual({ diagnosis: 'flu', treatment: 'rest' });
    expect(out.get('v2')).toEqual({ prescription: null });
    expect(out.has('v3')).toBe(false);
  });
});
