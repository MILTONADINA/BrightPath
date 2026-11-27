import { StaffCoreService } from './staff-core.service';
import { StaffByUserService } from './staff-by-user.service';
import {
  STAFF_DIRECTORY_FORBIDDEN_COLUMNS,
  STAFF_DIRECTORY_SELECT,
} from './staff-directory-select';
import { heldPartitions } from './employment-relationships-partition.helper';
import { MANAGER_FORBIDDEN_PARTITIONS } from '../common/capabilities/employment-relationships.capabilities';

/**
 * US-17.3 "Staff data is partitioned by purpose"
 * (BP-EMPLOYMENT-DATA-PURPOSE-AC-001): an ordinary manager (principal, deputy,
 * HOD) reads assignment/contact fields through the live /staff module but
 * cannot obtain accommodation, health, grievance, bank/tax or safeguarding
 * details from it; those live only in hr/* partitions behind their own
 * capabilities, which no manager role holds by default.
 */

const STORED = {
  id: 'staff-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  user_id: 'user-1',
  profile_id: null,
  staff_number: 'STF-1',
  address: 'home',
  emergency_contact_phone: '+2547',
  bank_account_number: '9',
  tax_pin: 'P',
  salary: '1.00',
  qualifications: { degree: 'x' },
};

function selectingPrisma() {
  const pick = (args: { select: Record<string, unknown> }) =>
    Object.fromEntries(
      Object.keys(args.select)
        .filter((k) => k in STORED)
        .map((k) => [k, (STORED as Record<string, unknown>)[k]]),
    );
  return {
    staff: {
      findMany: jest.fn(async (args) => [pick(args)]),
      findFirst: jest.fn(async (args) => pick(args)),
      count: jest.fn(async () => 1),
    },
  };
}

describe('US-17.3 manager projection over the live staff module', () => {
  const managerScope = { tenantWide: false, organizationIds: ['org-1'] };

  it('principal list and detail reads carry no partitioned column', async () => {
    const prisma = selectingPrisma();
    const core = new StaffCoreService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const page = await core.findAll({
      tenantId: 'tenant-1',
      organizationScope: managerScope,
    });
    const one = await core.findOne('staff-1', 'tenant-1', managerScope);
    for (const record of [page.data[0], one]) {
      for (const column of STAFF_DIRECTORY_FORBIDDEN_COLUMNS) {
        expect(record).not.toHaveProperty(column);
      }
      expect(record).toHaveProperty('organization_id', 'org-1');
    }
  });

  it('teacher/HOD self lookup returns the same minimized projection', async () => {
    const prisma = selectingPrisma();
    await new StaffByUserService(prisma as never).findByUserId(
      'user-1',
      'tenant-1',
    );
    expect(prisma.staff.findFirst.mock.calls[0][0].select).toBe(
      STAFF_DIRECTORY_SELECT,
    );
  });

  it.each(['principal', 'deputy_principal', 'hod', 'admin'])(
    '%s holds no forbidden partition by default',
    (role) => {
      const held = heldPartitions([role]);
      expect(Array.from(MANAGER_FORBIDDEN_PARTITIONS).length).toBeGreaterThan(
        0,
      );
      for (const partition of MANAGER_FORBIDDEN_PARTITIONS) {
        expect(held.has(partition)).toBe(false);
      }
    },
  );
});
