import { isStaffAssignedToSection } from './participation-assignment.helper';

/**
 * BM-259 / features/feature-63 FR-011: only an assignment that is current on the
 * tenant-local day counts. The fake applies the `where` it is given to stored
 * rows, so an exclusion passes only when the helper asks for it.
 */
describe('FR-011 staff assignment currency (BM-259)', () => {
  const TENANT = 'tenant-1';
  const ACTOR = 'user-1';
  const SECTION = 'sec-1';
  const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
  const YESTERDAY = day('2026-03-09');
  const TODAY = day('2026-03-10');
  const TOMORROW = day('2026-03-11');

  type Row = Record<string, unknown>;

  function matches(row: Row, where: Row): boolean {
    return Object.entries(where).every(([key, want]) => {
      if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
      const have = row[key];
      if (want === null || typeof want !== 'object') return have === want;
      const filter = want as Row;
      if ('is' in filter)
        return !!have && matches(have as Row, filter.is as Row);
      if ('gte' in filter || 'lte' in filter) {
        if (!(have instanceof Date)) return false;
        const { gte, lte } = filter as { gte?: Date; lte?: Date };
        return (!gte || have >= gte) && (!lte || have <= lte);
      }
      return !!have && matches(have as Row, filter);
    });
  }

  const table = (rows: Row[]) => ({
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
  });

  const subject = (over: Row = {}): Row => ({
    id: 'cs-1',
    tenant_id: TENANT,
    teacher_id: ACTOR,
    class_section_id: SECTION,
    effective_to: null,
    ...over,
  });
  const entry = (timetable: Row = {}): Row => ({
    id: 'tt-1',
    tenant_id: TENANT,
    teacher_id: 'staff-1',
    class_section_id: SECTION,
    timetables: {
      tenant_id: TENANT,
      is_active: true,
      effective_from: day('2026-01-05'),
      effective_to: null,
      ...timetable,
    },
  });
  const section = (over: Row = {}): Row => ({
    id: SECTION,
    tenant_id: TENANT,
    is_active: true,
    class_teacher_id: null,
    classes: { class_teacher_id: null },
    ...over,
  });

  function assigned(
    rows: { subjects?: Row[]; entries?: Row[]; sections?: Row[] },
    timezone = 'UTC',
  ) {
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone }) },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
      class_sections: table(rows.sections ?? []),
      timetable_entries: table(rows.entries ?? []),
      class_subjects: table(rows.subjects ?? []),
    };
    return isStaffAssignedToSection(prisma as never, TENANT, ACTOR, SECTION);
  }

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-03-10T12:00:00.000Z') });
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('BM-259 an ended subject assignment does not count', async () => {
    await expect(
      assigned({ subjects: [subject({ effective_to: YESTERDAY })] }),
    ).resolves.toBe(false);
  });

  it('BM-259 an entry of an ended timetable does not count', async () => {
    await expect(
      assigned({ entries: [entry({ effective_to: YESTERDAY })] }),
    ).resolves.toBe(false);
  });

  it('BM-259 an entry of a future-dated timetable does not count', async () => {
    await expect(
      assigned({ entries: [entry({ effective_from: TOMORROW })] }),
    ).resolves.toBe(false);
  });

  it('BM-259 an entry of a superseded (inactive) timetable does not count', async () => {
    await expect(
      assigned({ entries: [entry({ is_active: false })] }),
    ).resolves.toBe(false);
  });

  it('BM-259 the teacher of a superseded (inactive) section does not count', async () => {
    await expect(
      assigned({
        sections: [section({ is_active: false, class_teacher_id: 'staff-1' })],
      }),
    ).resolves.toBe(false);
    await expect(
      assigned({
        sections: [
          section({
            is_active: false,
            classes: { class_teacher_id: 'staff-1' },
          }),
        ],
      }),
    ).resolves.toBe(false);
  });

  it('BM-259 the day is the tenant-local day, not the server day', async () => {
    // 22:00Z on the 10th is already the 11th in Nairobi.
    jest.setSystemTime(new Date('2026-03-10T22:00:00.000Z'));
    await expect(
      assigned(
        { subjects: [subject({ effective_to: TODAY })] },
        'Africa/Nairobi',
      ),
    ).resolves.toBe(false);
  });

  it('BM-259 assignments current today count, both ends inclusive', async () => {
    await expect(
      assigned({ subjects: [subject({ effective_to: TODAY })] }),
    ).resolves.toBe(true);
    await expect(assigned({ subjects: [subject()] })).resolves.toBe(true);
    await expect(
      assigned({
        entries: [entry({ effective_from: TODAY, effective_to: TODAY })],
      }),
    ).resolves.toBe(true);
    await expect(
      assigned({ sections: [section({ class_teacher_id: 'staff-1' })] }),
    ).resolves.toBe(true);
    await expect(
      assigned({
        sections: [section({ classes: { class_teacher_id: 'staff-1' } })],
      }),
    ).resolves.toBe(true);
  });

  it('BM-259 another tenant assignment never counts', async () => {
    await expect(
      assigned({ subjects: [subject({ tenant_id: 'tenant-2' })] }),
    ).resolves.toBe(false);
  });
});
