import { BadRequestException } from '@nestjs/common';
import { assertRestoreFksInTenant } from './backup-restore-fk-guard';

describe('assertRestoreFksInTenant', () => {
  const makeTx = (present: Record<string, string[]>) => {
    const model = (rows: string[]) => ({
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          where.id.in.filter((id) => rows.includes(id)).map((id) => ({ id })),
        ),
      ),
    });
    return {
      schools: model(present.schools ?? []),
      organizations: model(present.organizations ?? []),
      staff: model(present.staff ?? []),
      academic_years: model(present.academic_years ?? []),
    } as never;
  };

  it('passes when every department FK belongs to the tenant', async () => {
    const tx = makeTx({
      schools: ['s1'],
      organizations: ['o1'],
      staff: ['h1'],
    });
    await expect(
      assertRestoreFksInTenant(
        tx,
        'departments',
        [
          {
            school_id: 's1',
            organization_id: 'o1',
            head_of_department_id: 'h1',
          },
        ],
        't1',
      ),
    ).resolves.toBeUndefined();
  });

  it('rejects a department whose school_id belongs to another tenant', async () => {
    const tx = makeTx({ schools: [] }); // s-foreign not in tenant
    await expect(
      assertRestoreFksInTenant(
        tx,
        'departments',
        [{ school_id: 's-foreign' }],
        't1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a term whose academic_year_id belongs to another tenant', async () => {
    const tx = makeTx({ academic_years: ['ay-mine'] });
    await expect(
      assertRestoreFksInTenant(
        tx,
        'terms',
        [{ academic_year_id: 'ay-mine' }, { academic_year_id: 'ay-foreign' }],
        't1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('ignores null/absent FK columns (no query, no throw)', async () => {
    const tx = makeTx({});
    await expect(
      assertRestoreFksInTenant(tx, 'departments', [{ name: 'X' }], 't1'),
    ).resolves.toBeUndefined();
  });

  it('is a no-op for a table with no cross-tenant FKs (subjects)', async () => {
    const tx = makeTx({});
    await expect(
      assertRestoreFksInTenant(tx, 'subjects', [{ code: 'MATH' }], 't1'),
    ).resolves.toBeUndefined();
  });
});
