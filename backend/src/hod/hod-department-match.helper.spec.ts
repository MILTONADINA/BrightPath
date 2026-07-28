import {
  departmentStaffMatch,
  departmentStaffWhere,
} from './hod-department-match.helper';

const DEPT_ID = '11111111-1111-1111-1111-111111111111';

describe('hod-department-match.helper', () => {
  describe('departmentStaffMatch', () => {
    it('matches BOTH the department UUID (API create path) and the name (legacy importer)', () => {
      // staff/staff-core.service.ts writes createStaffDto.departmentId (a UUID)
      // into staff.department; misc-staff-import-write.service.ts writes the
      // name. A name-only predicate hides every API-created staff row.
      expect(departmentStaffMatch(DEPT_ID, 'Science')).toEqual({
        in: [DEPT_ID, 'Science'],
      });
    });

    it('dedupes when id and name are identical', () => {
      expect(departmentStaffMatch('Science', 'Science')).toEqual({
        in: ['Science'],
      });
    });

    it('drops null/undefined/empty keys', () => {
      expect(departmentStaffMatch(null, 'Science')).toEqual({
        in: ['Science'],
      });
      expect(departmentStaffMatch(DEPT_ID, undefined)).toEqual({
        in: [DEPT_ID],
      });
      expect(departmentStaffMatch(DEPT_ID, '')).toEqual({ in: [DEPT_ID] });
    });

    it('fails CLOSED (matches nothing) when neither key is usable', () => {
      // `{ in: [] }` must never degrade into "no filter", which would leak the
      // whole tenant's staff roster to the caller.
      expect(departmentStaffMatch(null, null)).toEqual({ in: [] });
      expect(departmentStaffMatch(undefined, undefined)).toEqual({ in: [] });
    });
  });

  describe('departmentStaffWhere', () => {
    it('always carries tenant_id + deleted_at alongside the membership match', () => {
      // Prisma runs as service_role and bypasses RLS — the explicit tenant_id
      // is the only isolation on this path.
      expect(departmentStaffWhere('tenant-1', DEPT_ID, 'Science')).toEqual({
        tenant_id: 'tenant-1',
        deleted_at: null,
        department: { in: [DEPT_ID, 'Science'] },
      });
    });
  });
});
