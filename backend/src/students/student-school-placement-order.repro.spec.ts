import type { PrismaService } from '../prisma/prisma.service';
import { resolveSchoolScopedClassPlacement } from './student-school-placement.helper';

/**
 * Convergence repro, module students (cycle 2). A class-to-student placement
 * must target an active section. The section lookup has no is_active predicate
 * and no ordering, so an inactive row can be chosen.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === null) return row[key] === null || row[key] === undefined;
    if (want && typeof want === 'object') {
      if ('in' in want)
        return ((want as { in: unknown[] }).in ?? []).includes(row[key]);
      return true;
    }
    return row[key] === want;
  });
}

const T = 'tenant-1';
const SCHOOL_A = 'school-a';

describe('students repro: placement targets an active section (INV-TENANCY-013 / NEW-CLAUSE placement)', () => {
  it('the placement section is active, not the first row returned', async () => {
    const tables: Record<string, Row[]> = {
      students: [
        {
          id: 'stu-a',
          profile_id: 'prof-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          deleted_at: null,
        },
      ],
      classes: [
        {
          id: 'class-a',
          tenant_id: T,
          organization_id: SCHOOL_A,
          grade_level_id: 'g',
          academic_year_id: 'ay',
        },
      ],
      class_sections: [
        {
          id: 'sec-inactive',
          class_id: 'class-a',
          tenant_id: T,
          is_active: false,
        },
        { id: 'sec-open', class_id: 'class-a', tenant_id: T, is_active: true },
      ],
    };
    const prisma = {
      students: {
        findFirst: async (a: { where: Where }) =>
          tables.students.find((r) => matches(r, a.where)) ?? null,
      },
      classes: {
        findFirst: async (a: { where: Where }) =>
          tables.classes.find((r) => matches(r, a.where)) ?? null,
      },
      class_sections: {
        findFirst: async (a: { where: Where }) =>
          tables.class_sections.find((r) => matches(r, a.where)) ?? null,
      },
    };
    const placed = await resolveSchoolScopedClassPlacement(
      prisma as never as PrismaService,
      T,
      'prof-a',
      'class-a',
      { tenantWide: false, organizationIds: [SCHOOL_A] },
    );
    expect(placed.section?.id).toBe('sec-open');
  });
});
