import type { PrismaService } from '../prisma/prisma.service';
import { resolveSchoolScopedClassPlacement } from './student-school-placement.helper';

/**
 * Regression spec, module students (INV-TRUTH-037). A class-to-student
 * placement must target an active section, in a fixed order. The section
 * lookup had no is_active predicate and no ordering, so an inactive row could
 * be chosen.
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

  it('positive control: a class with one active section still places into it', async () => {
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

  it('a class whose only section is inactive yields no section (the enrol caller refuses it)', async () => {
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
    expect(placed.section).toBeNull();
  });
});
