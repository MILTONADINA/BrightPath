import { BadRequestException } from '@nestjs/common';
import { assertRestoreFksInTenant } from './backup-restore-fk-guard';

describe('assertRestoreFksInTenant', () => {
  /**
   * Tagged fixture. `org-1` exists ONLY in organizations and `school-1` ONLY in
   * schools, so a guard that queries the wrong parent table cannot accidentally
   * pass: departments.school_id is the legacy alias of organization_id (the
   * compatibility migration backfills school_id = organization_id and
   * DepartmentsService dual-writes organization_id: data.school_id), so it must
   * resolve against organizations and must NOT accept a real schools.id.
   */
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

  const tenantFixture = () =>
    makeTx({
      // school-1 is a real, in-tenant schools row whose organization is org-1.
      schools: ['school-1'],
      organizations: ['org-1'],
      staff: ['h1'],
      academic_years: ['ay-mine'],
    });

  // ── F0647 ──
  it('R-F0647: accepts the organization UUID the dual-write puts in school_id', async () => {
    // Pre-fix this queried `schools`, so a valid department backup produced by
    // the current contract was rejected with 400 and could not be restored.
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'departments',
        [
          {
            school_id: 'org-1',
            organization_id: 'org-1',
            head_of_department_id: 'h1',
          },
        ],
        't1',
      ),
    ).resolves.toBeUndefined();
  });

  it('P-alias-optional: accepts school_id alone when organization_id is absent', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'departments',
        [{ school_id: 'org-1' }],
        't1',
      ),
    ).resolves.toBeUndefined();
  });

  it('R-F0647: rejects a real in-tenant schools.id in school_id', async () => {
    // Pre-fix this passed, and every downstream reader interpreted the stored
    // school_id as an organizations.id.
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'departments',
        [{ school_id: 'school-1' }],
        't1',
      ),
    ).rejects.toThrow(/organizations record does not belong to your tenant/);
  });

  it('R-F0647: rejects a row whose two aliases disagree', async () => {
    await expect(
      assertRestoreFksInTenant(
        makeTx({ organizations: ['org-1', 'org-2'] }),
        'departments',
        [{ school_id: 'org-1', organization_id: 'org-2' }],
        't1',
      ),
    ).rejects.toThrow(/same organization under two names/);
  });

  // ── preservation ──
  it('P-cross-tenant: rejects a department whose organization is foreign', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'departments',
        [{ school_id: 'org-foreign' }],
        't1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('P-cross-tenant: rejects a foreign head_of_department_id', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'departments',
        [{ head_of_department_id: 'h-foreign' }],
        't1',
      ),
    ).rejects.toThrow(/staff record does not belong to your tenant/);
  });

  it('P-terms: rejects a term whose academic_year_id belongs to another tenant', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'terms',
        [{ academic_year_id: 'ay-mine' }, { academic_year_id: 'ay-foreign' }],
        't1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('P-terms: accepts an in-tenant academic_year_id', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'terms',
        [{ academic_year_id: 'ay-mine' }],
        't1',
      ),
    ).resolves.toBeUndefined();
  });

  it('P-null: ignores null/absent FK columns (no query, no throw)', async () => {
    const tx = makeTx({});
    await expect(
      assertRestoreFksInTenant(tx, 'departments', [{ name: 'X' }], 't1'),
    ).resolves.toBeUndefined();
    expect(
      (tx as unknown as { organizations: { findMany: jest.Mock } })
        .organizations.findMany,
    ).not.toHaveBeenCalled();
  });

  it('P-noop: is a no-op for a table with no cross-tenant FKs (subjects)', async () => {
    await expect(
      assertRestoreFksInTenant(
        tenantFixture(),
        'subjects',
        [{ code: 'MATH' }],
        't1',
      ),
    ).resolves.toBeUndefined();
  });

  it('P-scoping: every lookup is scoped to the caller tenant', async () => {
    const tx = tenantFixture();
    await assertRestoreFksInTenant(
      tx,
      'departments',
      [{ school_id: 'org-1' }],
      'tenant-under-test',
    );
    const orgs = (tx as unknown as { organizations: { findMany: jest.Mock } })
      .organizations;
    expect(orgs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['org-1'] }, tenant_id: 'tenant-under-test' },
      }),
    );
  });
});
