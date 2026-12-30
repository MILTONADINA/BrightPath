import {
  findStaffDirectoryPage,
  findStaffDirectoryRecord,
  STAFF_DIRECTORY_FORBIDDEN_COLUMNS,
  STAFF_DIRECTORY_PROFILE_SELECT,
  STAFF_DIRECTORY_SELECT,
  STAFF_DIRECTORY_USER_SELECT,
  staffDirectoryWhere,
} from './staff-directory-select';
import { STAFF_RECORD_INCLUDE } from './staff-record-include';

/**
 * Feature 17 FR-014 (BP-EMPLOYMENT-DATA-PURPOSE-001,
 * BP-EMPLOYMENT-DATA-PURPOSE-AC-001): an ordinary manager reads assignment and
 * contact fields but cannot obtain accommodation, health, grievance, bank/tax
 * or safeguarding details through list/detail/export/search projections.
 */

const SENSITIVE_PROFILE_OR_USER_COLUMNS = [
  'phone',
  'gender',
  'password_hash',
  'two_factor_secret',
  'phone_verified_at',
  'consents',
];

const scope = { tenantWide: false, organizationIds: ['org-1'] };

function prismaMock() {
  return {
    staff: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
    },
  };
}

describe('FR-014 purpose-partitioned staff directory projection', () => {
  it('returns assignment and work-contact fields to a manager', () => {
    expect(STAFF_DIRECTORY_SELECT).toMatchObject({
      id: true,
      organization_id: true,
      profiles: { select: { full_name: true, email: true } },
      users: { select: { email: true } },
    });
  });

  it('never selects a health, grievance, bank/tax, safeguarding or identity column', () => {
    const select = STAFF_DIRECTORY_SELECT as Record<string, unknown>;
    for (const column of STAFF_DIRECTORY_FORBIDDEN_COLUMNS) {
      expect(select[column]).toBeUndefined();
    }
    for (const column of SENSITIVE_PROFILE_OR_USER_COLUMNS) {
      expect(
        (STAFF_DIRECTORY_USER_SELECT as Record<string, unknown>)[column],
      ).toBeUndefined();
      expect(
        (STAFF_DIRECTORY_PROFILE_SELECT as Record<string, unknown>)[column],
      ).toBeUndefined();
    }
  });

  it('list projection uses the explicit SELECT, never a whole-row include', async () => {
    const prisma = prismaMock();
    await findStaffDirectoryPage(prisma as never, {
      tenantId: 't-1',
      organizationScope: scope,
    });
    const args = prisma.staff.findMany.mock.calls[0][0];
    expect(args.include).toBeUndefined();
    expect(args.select).toBe(STAFF_DIRECTORY_SELECT);
  });

  it('detail projection uses the explicit SELECT with tenant and school predicates', async () => {
    const prisma = prismaMock();
    await findStaffDirectoryRecord(prisma as never, 's-1', 't-1', scope);
    const args = prisma.staff.findFirst.mock.calls[0][0];
    expect(args.select).toBe(STAFF_DIRECTORY_SELECT);
    expect(args.where.tenant_id).toBe('t-1');
    expect(JSON.stringify(args.where)).toContain(
      '"organization_id":{"in":["org-1"]}',
    );
  });

  it('search matches only projected fields, so a hit cannot disclose a hidden value', () => {
    const where = staffDirectoryWhere({
      tenantId: 't-1',
      search: 'x',
      organizationScope: scope,
    });
    const searched = JSON.stringify(where.OR);
    expect(searched).not.toContain('designation');
    for (const column of STAFF_DIRECTORY_FORBIDDEN_COLUMNS) {
      expect(searched).not.toContain(`"${column}"`);
    }
  });

  it('legacy include callers also get the section-5-safe identity joins', () => {
    const users = STAFF_RECORD_INCLUDE.users.select as Record<string, unknown>;
    const profiles = STAFF_RECORD_INCLUDE.profiles.select as Record<
      string,
      unknown
    >;
    expect(users.phone).toBeUndefined();
    expect(profiles.phone).toBeUndefined();
    expect(profiles.gender).toBeUndefined();
  });
});
