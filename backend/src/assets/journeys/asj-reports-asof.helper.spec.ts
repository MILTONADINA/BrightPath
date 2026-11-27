import { asOfStatuses } from './asj-reports-asof.helper';
import { makeFakePrisma } from './asj-test-fixtures.spec-helper';

/** FR-013 as-of register: state reconstructed from append-only journey records. */
describe('asOfStatuses', () => {
  const where = { tenant_id: 't1', organization_id: 'o1' };
  const asOf = new Date('2026-06-01T00:00:00Z');

  it('returns an empty map without reading when there are no rows', async () => {
    const prisma = makeFakePrisma();
    await expect(
      asOfStatuses(prisma as never, where, [], asOf),
    ).resolves.toEqual(new Map());
    expect(prisma.asset_disposals.findMany).not.toHaveBeenCalled();
  });

  it('reconstructs disposal, reversal, loss/return and out-of-service as of the date', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findMany.mockResolvedValue([
      { id: 'd1', asset_id: 'a1' }, // evidenced, not reversed -> disposed
      { id: 'd2', asset_id: 'a2' }, // evidenced then reversed -> back in use
      { id: 'd3', asset_id: 'a3' }, // no evidence yet at asOf -> keeps status
    ]);
    prisma.asset_disposal_evidence.findMany.mockResolvedValue([
      { disposal_id: 'd1' },
      { disposal_id: 'd2' },
    ]);
    prisma.asset_disposal_corrections.findMany.mockResolvedValue([
      { disposal_id: 'd2' },
    ]);
    prisma.asset_assignment_transitions.findMany.mockResolvedValue([
      { asset_id: 'a4', kind: 'LOST' },
      { asset_id: 'a5', kind: 'LOST' },
      { asset_id: 'a5', kind: 'RETURN' },
      { asset_id: 'a6', kind: 'OTHER' },
      { asset_id: 'a7', kind: 'RETURN' },
    ]);
    prisma.maintenance_out_of_service.findMany.mockResolvedValue([
      { asset_id: 'a6' },
    ]);
    const rows = [
      { id: 'a1', status: 'in_use' },
      { id: 'a2', status: 'disposed' },
      { id: 'a3', status: 'in_use' },
      { id: 'a4', status: 'in_use' },
      { id: 'a5', status: 'lost' },
      { id: 'a6', status: 'in_use' },
      { id: 'a7', status: 'stored' },
    ];
    const out = await asOfStatuses(prisma as never, where, rows, asOf);
    expect(Object.fromEntries(out)).toEqual({
      a1: { status: 'disposed', outOfService: false },
      a2: { status: 'in_use', outOfService: false },
      a3: { status: 'in_use', outOfService: false },
      a4: { status: 'lost', outOfService: false },
      a5: { status: 'in_use', outOfService: false },
      a6: { status: 'in_use', outOfService: true },
      a7: { status: 'stored', outOfService: false },
    });
    const ev = prisma.asset_disposal_evidence.findMany.mock.calls[0][0];
    expect(ev.where).toEqual({
      ...where,
      disposal_id: { in: ['d1', 'd2', 'd3'] },
      created_at: { lte: asOf },
    });
    expect(
      prisma.maintenance_out_of_service.findMany.mock.calls[0][0].where
        .tenant_id,
    ).toBe('t1');
  });

  it('skips evidence reads when no disposal exists; a pending disposal of a disposed row restores in_use', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_disposals.findMany.mockResolvedValueOnce([]);
    prisma.asset_assignment_transitions.findMany.mockResolvedValue([]);
    prisma.maintenance_out_of_service.findMany.mockResolvedValue([]);
    const out = await asOfStatuses(
      prisma as never,
      where,
      [{ id: 'a1', status: null }],
      asOf,
    );
    expect(out.get('a1')).toEqual({ status: null, outOfService: false });
    expect(prisma.asset_disposal_evidence.findMany).not.toHaveBeenCalled();

    prisma.asset_disposals.findMany.mockResolvedValueOnce([
      { id: 'd9', asset_id: 'a9' },
    ]);
    prisma.asset_disposal_evidence.findMany.mockResolvedValue([]);
    prisma.asset_disposal_corrections.findMany.mockResolvedValue([]);
    const later = await asOfStatuses(
      prisma as never,
      where,
      [{ id: 'a9', status: 'disposed' }],
      asOf,
    );
    expect(later.get('a9')!.status).toBe('in_use');
  });
});
