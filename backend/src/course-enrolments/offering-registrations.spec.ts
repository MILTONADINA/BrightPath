import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asPrisma, type Row } from '../common/testing/in-memory-where';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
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

describe('FR-020 forward-only: the code of this requirement writes nothing', () => {
  // Every production file the requirement added or changed. Enrolments are
  // written by the database from the new seat alone (see the repo contract).
  it.each([
    'offering-registrations.ts',
    '../timetable/timetable-version-projection.helper.ts',
    '../timetable/timetable-version-projection.service.ts',
  ])('AC5 %s only reads', (file) => {
    const source = readFileSync(join(__dirname, file), 'utf8');
    expect(source).toContain('prisma');
    expect(source).not.toMatch(
      /\.(create|createMany|createManyAndReturn|update|updateMany|upsert|delete|deleteMany)\(|\$(execute|query)Raw/,
    );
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
