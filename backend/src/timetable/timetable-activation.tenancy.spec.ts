// INV-TENANCY-001: the timetable field write names the tenant and the school
// on the update itself, so a foreign tenant's or sibling school's timetable id
// is never written by this path.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { TimetableActivationService } from './timetable-activation.service';

function service(rowTenant: string, rowSchool: string) {
  const store = scopedRowStore('timetables', [
    {
      id: 'TT1',
      tenant_id: rowTenant,
      organization_id: rowSchool,
      name: 'old',
    },
  ]);
  const svc = new TimetableActivationService({ timetables: store } as never);
  return { store, svc };
}

describe('TimetableActivationService.applyUpdate predicate (INV-TENANCY-001)', () => {
  it('writes the caller tenant and school timetable', async () => {
    const { store, svc } = service('tenant-a', 'school-a');
    await svc.applyUpdate('TT1', 'tenant-a', 'school-a', { name: 'new' });
    expect(store.update.mock.calls[0][0].where).toEqual({
      id: 'TT1',
      tenant_id: 'tenant-a',
      organization_id: 'school-a',
    });
    expect(store.rows[0].name).toBe('new');
  });

  it.each([
    ['another tenant', 'tenant-b', 'school-a'],
    ['a sibling school', 'tenant-a', 'school-b'],
  ])('never writes %s timetable with the same id', async (_l, t, s) => {
    const { store, svc } = service(t, s);
    await expect(
      svc.applyUpdate('TT1', 'tenant-a', 'school-a', { name: 'new' }),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].name).toBe('old');
  });
});
