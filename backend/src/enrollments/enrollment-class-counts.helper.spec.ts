import { matches, type Row } from '../common/testing/in-memory-where';
import { classEnrollmentStats } from './enrollment-class-counts.helper';

/**
 * INV-TENANCY-013 — the capacity lookup carries the caller's school in its own
 * query: a sibling-school section's capacity is never returned, whatever route
 * guard sits in front of it.
 */
const T = 'tenant-a';
const sections: Row[] = [
  {
    id: 'sec-1',
    tenant_id: T,
    capacity: 30,
    classes: { tenant_id: T, organization_id: 'school-1' },
  },
  {
    id: 'sec-2',
    tenant_id: T,
    capacity: 45,
    classes: { tenant_id: T, organization_id: 'school-2' },
  },
];

function prisma() {
  return {
    student_enrollments: { count: jest.fn().mockResolvedValue(0) },
    class_sections: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          sections.find((row) => matches(row, where)) ?? null,
      ),
    },
  };
}
const school1 = { organization_id: { in: ['school-1'] } };

describe('classEnrollmentStats capacity lookup', () => {
  it('returns the capacity of a section in the caller school', async () => {
    const stats = await classEnrollmentStats(
      prisma() as never,
      T,
      school1,
      'sec-1',
    );
    expect(stats.capacity).toBe(30);
  });

  it('does not disclose the capacity of a sibling-school section', async () => {
    const stats = await classEnrollmentStats(
      prisma() as never,
      T,
      school1,
      'sec-2',
    );
    expect(stats.capacity).toBeUndefined();
  });

  it('adds no school for a tenant-wide or guardian reader', async () => {
    const stats = await classEnrollmentStats(prisma() as never, T, {}, 'sec-2');
    expect(stats.capacity).toBe(45);
  });

  it('matches nothing for a filter shape it cannot mirror', async () => {
    const stats = await classEnrollmentStats(
      prisma() as never,
      T,
      { organization_id: { not: 'school-2' } },
      'sec-1',
    );
    expect(stats.capacity).toBeUndefined();
  });

  it('matches nothing for a teacher-shaped scope that carries no organization_id', async () => {
    const stats = await classEnrollmentStats(
      prisma() as never,
      T,
      { AND: [{ OR: [{ organization_id: 'school-1' }] }] },
      'sec-1',
    );
    expect(stats.capacity).toBeUndefined();
  });
});
