// INV-TENANCY-001: the employment update carries the tenant predicate on the
// write itself (through the parent alumni, because the employment row's own
// tenant_id is nullable), so another tenant's employment id is never written
// even if the scope assertion before it were bypassed.
import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { updateAlumniEmployment } from './alumni-employment.helper';
import { assertEmploymentInScope } from './alumni-organization-scope.helper';

jest.mock('./alumni-organization-scope.helper', () => ({
  assertAlumniInScope: jest.fn(() => Promise.resolve()),
  assertEmploymentInScope: jest.fn(() => Promise.resolve()),
}));

function prismaWith(alumniTenant: string) {
  const store = scopedRowStore('alumni_employment', [
    {
      id: 'E1',
      tenant_id: null,
      job_title: 'old',
      alumni: { tenant_id: alumniTenant },
    },
  ]);
  return { store, prisma: { alumni_employment: store } as never };
}

describe('updateAlumniEmployment tenant predicate (INV-TENANCY-001)', () => {
  it('updates an employment row whose alumni belongs to the caller tenant', async () => {
    const { store, prisma } = prismaWith('tenant-a');
    await updateAlumniEmployment(
      prisma,
      'E1',
      'tenant-a',
      { job_title: 'new' },
      undefined,
    );
    expect(assertEmploymentInScope).toHaveBeenCalledWith(
      prisma,
      'tenant-a',
      'E1',
      undefined,
    );
    expect(store.update.mock.calls[0][0].where).toEqual({
      id: 'E1',
      alumni: { tenant_id: 'tenant-a' },
    });
    expect(store.rows[0].job_title).toBe('new');
  });

  it('never writes another tenant employment row with the same id', async () => {
    const { store, prisma } = prismaWith('tenant-b');
    await expect(
      updateAlumniEmployment(
        prisma,
        'E1',
        'tenant-a',
        { job_title: 'new' },
        undefined,
      ),
    ).rejects.toMatchObject({ code: 'P2025' });
    expect(store.rows[0].job_title).toBe('old');
  });
});
