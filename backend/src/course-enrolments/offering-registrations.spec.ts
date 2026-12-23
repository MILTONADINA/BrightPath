import { asPrisma, type Row } from '../common/testing/in-memory-where';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
import {
  exceptedPairs,
  learnerCohorts,
  learnerRegistrations,
} from '../timetable/timetable-version-projection.helper';
import { TimetableVersionProjectionService } from '../timetable/timetable-version-projection.service';
import { SLOT } from '../timetable/timetable-version.spec-helper';
import { offeringRegistrations } from './offering-registrations';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const LEARNER = 'learner-1';

const own = { tenant_id: TENANT, organization_id: SCHOOL };

function enrol(db: TertiaryMemoryDb, offering: string, over: Row = {}): string {
  const row = db.seed('tertiary_course_enrolments', {
    id: `enrolment-${db.rows('tertiary_course_enrolments').length + 1}`,
    ...own,
    student_id: LEARNER,
    offering_id: offering,
    ...over,
  });
  return String(row.id);
}

function end(db: TertiaryMemoryDb, enrolment: string, over: Row = {}): void {
  db.seed('tertiary_course_enrolment_ends', {
    ...own,
    enrolment_id: enrolment,
    ...over,
  });
}

const read = (db: TertiaryMemoryDb) =>
  offeringRegistrations(asPrisma(db.prisma()), TENANT, SCHOOL, LEARNER);

/**
 * A database client that only reads. Each table answers its read methods with
 * the rows given for it, whatever the WHERE (the filtering is proved below).
 * Any other call (every write method of every table, raw SQL, a transaction) is
 * recorded and thrown, so a write the code swallows is still seen.
 */
function readsOnly(tables: Record<string, Row[]>) {
  const refused: string[] = [];
  const refuse = (call: string) => () => {
    refused.push(call);
    throw new Error(`${call} is not a read`);
  };
  const table = (name: string) => {
    const rows = tables[name] ?? [];
    const first = () => Promise.resolve(rows[0] ?? null);
    const reads: Record<string, () => Promise<unknown>> = {
      findMany: () => Promise.resolve(rows),
      findFirst: first,
      findUnique: first,
      count: () => Promise.resolve(rows.length),
    };
    return new Proxy(reads, {
      get: (target, method: string) =>
        target[method] ?? refuse(`${name}.${method}`),
    });
  };
  const client = new Proxy(
    {},
    {
      get: (_target, name: string) =>
        name.startsWith('$') ? refuse(name) : table(name),
    },
  );
  return { prisma: asPrisma(client), refused };
}

/** A published timetable in which the learner has something on every read path. */
function published(allocationModel: string): Record<string, Row[]> {
  return {
    profiles: [{ tenant_id: TENANT, organization_id: SCHOOL }],
    organizations: [{ id: SCHOOL }],
    students: [{ id: LEARNER }],
    timetable_policy_versions: [
      { id: 'policy-1', allocation_model: allocationModel },
    ],
    timetable_publication_pointer: [{ version_id: 'version-1' }],
    timetable_versions: [
      {
        id: 'version-1',
        published_at: new Date('2026-09-02T09:00:00Z'),
        policy_versions: {
          policy_version_id: 'policy-1',
          allocation_model: allocationModel,
        },
        source_draft_id: 'draft-1',
      },
    ],
    course_enrollments: [
      { section_id: 'section-1', course_sections: { updated_at: null } },
    ],
    tertiary_course_enrolments: [
      { id: 'enrolment-1', offering_id: 'offering-1' },
    ],
    student_enrollments: [{ class_section_id: 'cohort-1' }],
    timetable_version_slots: [SLOT, { ...SLOT, slot_no: 2 }],
    timetable_clash_exceptions: [{ slot_no_a: 1, slot_no_b: 2 }],
  };
}

describe('FR-020 forward-only: the code of this requirement writes nothing', () => {
  // The read paths of every production file the requirement added or changed
  // run against a client that refuses all else. Enrolments are written by the
  // database from the new seat alone (see the repo contract).
  it('AC5 offering-registrations.ts only reads', async () => {
    const some = readsOnly({
      tertiary_course_enrolments: [
        { id: 'enrolment-1', offering_id: 'kept' },
        { id: 'enrolment-2', offering_id: 'dropped' },
      ],
      tertiary_course_enrolment_ends: [{ enrolment_id: 'enrolment-2' }],
    });
    const none = readsOnly({});
    expect(
      await offeringRegistrations(some.prisma, TENANT, SCHOOL, LEARNER),
    ).toEqual(['kept']);
    expect(
      await offeringRegistrations(none.prisma, TENANT, SCHOOL, LEARNER),
    ).toEqual([]);
    expect([...some.refused, ...none.refused]).toEqual([]);
  });

  it('AC5 ../timetable/timetable-version-projection.helper.ts only reads', async () => {
    const some = readsOnly(published('personal_registration'));
    const none = readsOnly({});
    const scope = [TENANT, SCHOOL, LEARNER] as const;
    expect((await learnerRegistrations(some.prisma, ...scope)).ids).toEqual([
      'section-1',
      'offering-1',
    ]);
    expect((await learnerCohorts(some.prisma, ...scope)).ids).toEqual([
      'cohort-1',
    ]);
    expect((await learnerCohorts(none.prisma, ...scope)).ids).toEqual([]);
    expect(await exceptedPairs(some.prisma, TENANT, SCHOOL, 'draft-1')).toEqual(
      new Set(['1-2']),
    );
    expect(await exceptedPairs(none.prisma, TENANT, SCHOOL, null)).toEqual(
      new Set(),
    );
    expect([...some.refused, ...none.refused]).toEqual([]);
  });

  it('AC5 ../timetable/timetable-version-projection.service.ts only reads', async () => {
    const refused: string[][] = [];
    const project = (tables: Record<string, Row[]>) => {
      const db = readsOnly(tables);
      refused.push(db.refused);
      return new TimetableVersionProjectionService(db.prisma).project(
        'actor-1',
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL] },
        LEARNER,
        'period-1',
      );
    };
    const personal = published('personal_registration');
    expect((await project(personal)).slots).toMatchObject([
      { slot_no: 1, clash: true, clash_excepted: true },
      { slot_no: 2, clash: true, clash_excepted: true },
    ]);
    expect((await project(published('fixed_cohort'))).slots).toHaveLength(2);
    const nothingRegistered = {
      ...personal,
      course_enrollments: [],
      tertiary_course_enrolments: [],
    };
    expect((await project(nothingRegistered)).slots).toEqual([]);
    for (const missing of ['students', 'timetable_publication_pointer']) {
      await expect(project({ ...personal, [missing]: [] })).rejects.toThrow(
        'No timetable is published',
      );
    }
    await expect(
      project({ ...personal, timetable_policy_versions: [] }),
    ).rejects.toThrow('No timetable policy is configured');
    expect(refused.flat()).toEqual([]);
  });
});

describe('FR-020 the offerings of the course enrolments in force', () => {
  it('AC3 returns the offerings enrolled and not ended, each once', async () => {
    const db = new TertiaryMemoryDb();
    enrol(db, 'kept');
    end(db, enrol(db, 'dropped'));
    end(db, enrol(db, 'taken-again'));
    enrol(db, 'taken-again');
    expect(await read(db)).toEqual(['kept', 'taken-again']);
  });

  it('AC3 an offering with two enrolments in force is listed once', async () => {
    const db = new TertiaryMemoryDb();
    enrol(db, 'twice');
    enrol(db, 'twice');
    expect(await read(db)).toEqual(['twice']);
  });

  it('AC3 a learner with no enrolment reads no end facts', async () => {
    const db = new TertiaryMemoryDb();
    const ends = jest.fn();
    const prisma = {
      tertiary_course_enrolments: db.delegate('tertiary_course_enrolments'),
      tertiary_course_enrolment_ends: { findMany: ends },
    };
    expect(
      await offeringRegistrations(asPrisma(prisma), TENANT, SCHOOL, LEARNER),
    ).toEqual([]);
    expect(ends).not.toHaveBeenCalled();
  });

  it('AC3 an ended enrolment past the first page is still left out, and no live one is lost', async () => {
    const db = new TertiaryMemoryDb();
    for (let i = 0; i < 501; i += 1) end(db, enrol(db, `old-${i}`));
    enrol(db, 'live');
    expect(await read(db)).toEqual(['live']);
  });

  it.each([
    ['tenant', { tenant_id: 'tenant-2' }],
    ['school', { organization_id: 'school-b' }],
    ['learner', { student_id: 'learner-2' }],
  ])('AC4 an enrolment of another %s is never read', async (_name, differs) => {
    const db = new TertiaryMemoryDb();
    enrol(db, 'mine');
    enrol(db, 'theirs', differs);
    expect(await read(db)).toEqual(['mine']);
  });

  it.each([
    ['tenant', { tenant_id: 'tenant-2' }],
    ['school', { organization_id: 'school-b' }],
  ])(
    'AC4 an end fact of another %s does not end the own enrolment',
    async (_name, differs) => {
      const db = new TertiaryMemoryDb();
      end(db, enrol(db, 'mine'), differs);
      expect(await read(db)).toEqual(['mine']);
    },
  );

  it('AC4 only the ends of the learner enrolments are read', async () => {
    const db = new TertiaryMemoryDb();
    // Other learners of the school ended theirs first.
    for (const n of [1, 2]) {
      end(db, enrol(db, `other-${n}`, { student_id: 'learner-2' }));
    }
    enrol(db, 'kept');
    end(db, enrol(db, 'dropped'));
    expect(await read(db)).toEqual(['kept']);
  });
});
