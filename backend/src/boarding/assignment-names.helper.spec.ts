import { StaffMemoryDb } from '../staff/staff-memory-prisma.spec-helper';
import { staffNamesByAccount, staffNamesById } from './assignment-names.helper';

const tenantId = '10000000-0000-4000-8000-000000000001';
const schoolId = '10000000-0000-4000-8000-000000000002';
const sibling = '10000000-0000-4000-8000-000000000003';
const staffId = '10000000-0000-4000-8000-000000000004';
const userId = '10000000-0000-4000-8000-000000000005';

/** AS-BA-AC12: a name is read only through a staff record of the path school. */
describe('AS-BA-AC12 assignment names stay inside the school', () => {
  function world(staffSchool: string) {
    const db = new StaffMemoryDb();
    db.seed('staff', {
      id: staffId,
      tenant_id: tenantId,
      organization_id: staffSchool,
      user_id: userId,
      staff_number: 'S-1',
    });
    db.seed('profiles', {
      id: userId,
      tenant_id: tenantId,
      full_name: 'Proof Subject',
    });
    return db.client();
  }
  const school = { tenantId, schoolId };

  it('names a staff member of the school, by account and by record', async () => {
    const prisma = world(schoolId);
    await expect(
      staffNamesByAccount(prisma, school, [userId]),
    ).resolves.toEqual(new Map([[userId, 'Proof Subject']]));
    await expect(staffNamesById(prisma, school, [staffId])).resolves.toEqual(
      new Map([[staffId, 'Proof Subject']]),
    );
  });

  it('gives no name for a person whose staff record is at a sibling school', async () => {
    const prisma = world(sibling);
    await expect(
      staffNamesByAccount(prisma, school, [userId]),
    ).resolves.toEqual(new Map());
    await expect(staffNamesById(prisma, school, [staffId])).resolves.toEqual(
      new Map(),
    );
  });
});
