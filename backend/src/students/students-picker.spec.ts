import { StudentsPickerService } from './students-picker.service';

process.env.ENCRYPTION_KEY = 'cd'.repeat(32);
const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-000000000002';
const uuid = (n: number) => `00000000-0000-4000-8000-00000000001${n}`;
const row = (n: number) => ({
  id: uuid(n),
  first_name: 'A',
  last_name: 'B',
  admission_number: `AD-${n}`,
});
const caller = {
  userId: uuid(9),
  tenantId: TENANT,
  grantedSchoolIds: [SCHOOL],
};

describe('FR-039 learner picker read', () => {
  it('FR-039-AC-PICKER-KEYSET searches inside the granted school and seeks past the last learner', async () => {
    const findMany = jest.fn().mockResolvedValue([row(1), row(2)]);
    const findFirst = jest.fn().mockResolvedValue({ admission_number: 'AD-1' });
    const service = new StudentsPickerService({
      students: { findMany, findFirst },
    } as never);
    const first = await service.list(caller, { search: ' am ', limit: 1 });
    expect(first.items).toEqual([row(1)]);
    const where = findMany.mock.calls[0][0].where as Record<string, unknown>;
    expect(where).toMatchObject({ tenant_id: TENANT, deleted_at: null });
    expect(JSON.stringify(where)).toContain(SCHOOL);
    expect(JSON.stringify(where)).toContain('"contains":"am"');
    await service.list(caller, {
      search: 'am',
      limit: 1,
      cursor: first.next_cursor!,
    });
    expect(JSON.stringify(findMany.mock.calls[1][0].where)).toContain(
      '{"gt":"AD-1"}',
    );
    expect(findMany.mock.calls[1][0]).not.toHaveProperty('skip');
    await expect(
      service.list(caller, { search: 'zz', cursor: first.next_cursor! }),
    ).rejects.toBeDefined();
  });
});
