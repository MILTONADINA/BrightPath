/**
 * Feature 31 FR-001 (PROVISIONAL, BM-066): a teaching relation counts only
 * while the person's employment at that school is live (or a staff grant there
 * is), and every teaching path of the grade and report card reads decides it.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { assertLiveAssignment } from '../academic-publication/grade-target.helper';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  moduleOver,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { GradesModule } from '../grades/grades.module';
import type { PrismaService } from '../prisma/prisma.service';
import { TimetableModule } from '../timetable/timetable.module';
import {
  teachingSchoolsOf,
  type AssignmentReaderClient,
} from './teaching-assignee.helper';

jest.setTimeout(300_000);

const uuid = (tail: number) =>
  `70000000-0000-4000-8000-${String(tail).padStart(12, '0')}`;
const TEACHER = uuid(1);
const STAFF = uuid(2);
const SUBJECT = uuid(3);
const TERM = uuid(4);
const YEAR = uuid(6);
const PAST = new Date('2020-01-01T00:00:00Z');
const LATER = new Date('2099-01-01T00:00:00Z');
const YESTERDAY = new Date(
  `${new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`,
);

/** One class, section, learner and grade of one school. */
interface Site {
  school: string;
  classId: string;
  section: string;
  student: string;
  grade: string;
}
const site = (school: string, base: number): Site => ({
  school,
  classId: uuid(base + 1),
  section: uuid(base + 2),
  student: uuid(base + 3),
  grade: uuid(base + 4),
});
const HERE = site(SCHOOL, 100);
const THERE = site(SIBLING, 200);

describe('FR-001 a teaching relation counts only where employment is live', () => {
  let app: INestApplication | undefined;
  let world: GrantWorld;

  /** The joined rows one school's reads see. */
  const joined = (at: Site) => {
    const owner: Row = {
      id: at.classId,
      tenant_id: TENANT,
      organization_id: at.school,
      class_teacher_id: null,
      subject_assignments: [] as Row[],
    };
    const section: Row = {
      id: at.section,
      tenant_id: TENANT,
      class_id: at.classId,
      class_teacher_id: null,
      classes: owner,
      programs: null,
      timetable_entries: [] as Row[],
      class_subjects: [] as Row[],
    };
    return { owner, section };
  };
  const sectionOf = (at: Site) =>
    world.rows('class_sections').find((row) => row.id === at.section) as Row;
  const classOf = (at: Site) => sectionOf(at).classes as Row;

  /** The four ways a school's class can name the teacher. */
  const links: Record<string, (at: Site) => void> = {
    'the section homeroom': (at) => {
      sectionOf(at).class_teacher_id = STAFF;
    },
    'the class homeroom': (at) => {
      classOf(at).class_teacher_id = STAFF;
    },
    'a timetable entry': (at) => {
      const entry = {
        id: uuid(7),
        tenant_id: TENANT,
        teacher_id: STAFF,
        class_section_id: at.section,
        subject_id: SUBJECT,
        class_sections: sectionOf(at),
      };
      world.rows('timetable_entries').push(entry);
      (sectionOf(at).timetable_entries as Row[]).push(entry);
    },
    'a subject assignment': (at) => {
      const row = {
        id: uuid(8),
        tenant_id: TENANT,
        teacher_user_id: TEACHER,
        class_id: at.classId,
        academic_year_id: YEAR,
        is_active: true,
      };
      world.rows('subject_assignments').push(row);
      (classOf(at).subject_assignments as Row[]).push(row);
    },
    'a class subject': (at) => {
      const row = {
        id: uuid(9),
        tenant_id: TENANT,
        teacher_id: TEACHER,
        class_section_id: at.section,
        subject_id: SUBJECT,
        class_sections: sectionOf(at),
      };
      world.rows('class_subjects').push(row);
      (sectionOf(at).class_subjects as Row[]).push(row);
    },
  };

  const employed = (organizationId: string, overrides: Row = {}) => {
    const row: Row = {
      id: STAFF,
      tenant_id: TENANT,
      organization_id: organizationId,
      user_id: TEACHER,
      profile_id: null,
      deleted_at: null,
      employment_status: 'active',
      termination_date: null,
      resignation_date: null,
      contract_end_date: null,
      ...overrides,
    };
    world.rows('staff').push(row);
    return row;
  };
  const grantedAt = (organizationId: string) =>
    world.grant({
      principal_id: TEACHER,
      organization_id: organizationId,
      role: 'teacher',
      operations: [...ROLE_CAPABILITIES.teacher],
    });

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    const sites = [HERE, THERE].map((at) => ({ at, ...joined(at) }));
    world = grantWorld({
      classes: sites.map(({ owner }) => owner),
      class_sections: sites.map(({ section }) => section),
      subjects: [{ id: SUBJECT, tenant_id: TENANT, organization_id: SCHOOL }],
      students: sites.map(({ at }) => ({
        id: at.student,
        tenant_id: TENANT,
        organization_id: at.school,
        profile_id: null,
        deleted_at: null,
      })),
      student_enrollments: sites.map(({ at, section }) => ({
        id: at.student,
        tenant_id: TENANT,
        student_id: at.student,
        class_section_id: at.section,
        status: 'enrolled',
        academic_year_id: YEAR,
        deleted_at: null,
        class_sections: section,
      })),
      grades: sites.map(({ at }) => ({
        id: at.grade,
        tenant_id: TENANT,
        organization_id: at.school,
        student_id: at.student,
        class_section_id: at.section,
        subject_id: SUBJECT,
        status: 'released',
        deleted_at: null,
        students: { deleted_at: null },
        assessments: { deleted_at: null },
      })),
      class_subjects: [],
      terms: [{ id: TERM, tenant_id: TENANT, academic_year_id: YEAR }],
      // The role label stands at both schools; only employment or a grant says
      // where the person still teaches.
      user_roles: [SCHOOL, SIBLING].map((organization_id) => ({
        tenant_id: TENANT,
        user_id: TEACHER,
        role: 'teacher',
        organization_id,
      })),
    });
    world.rows('profiles').push({
      id: TEACHER,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const server = () => app!.getHttpServer() as Parameters<typeof request>[0];
  const asTeacher = async (module: unknown) => {
    await app?.close();
    app = await moduleOver(world, [module as typeof GradesModule], {
      sub: TEACHER,
      roles: ['teacher'],
    });
  };

  const readsGrades = async (at: Site) => {
    await asTeacher(GradesModule);
    return (await request(server()).get(`/grades/student/${at.student}`))
      .status;
  };
  const listedGrades = async () => {
    await asTeacher(GradesModule);
    const response = await request(server()).get('/grades');
    expect(response.status).toBe(200);
    return JSON.stringify(response.body);
  };
  const reportCard = async (at: Site) => {
    await asTeacher(ReportCardsModule);
    return (
      await request(server())
        .get(`/report-cards/student/${at.student}`)
        .query({ termId: TERM })
    ).status;
  };

  describe.each(Object.keys(links))('through %s', (link) => {
    it('reads the learner grades where employed, and no other school', async () => {
      employed(SCHOOL);
      links[link](THERE);
      await expect(readsGrades(THERE)).resolves.toBe(403);
      await expect(listedGrades()).resolves.not.toContain(THERE.grade);
      // The same link counts once a staff grant stands at that school.
      grantedAt(SIBLING);
      await expect(readsGrades(THERE)).resolves.toBe(200);
    });

    it('lists the grades of the school of employment', async () => {
      employed(SCHOOL);
      links[link](HERE);
      await expect(readsGrades(HERE)).resolves.toBe(200);
      // A homeroom or a section assignment is listed; a subject assignment
      // never fed the list.
      if (link !== 'a subject assignment') {
        await expect(listedGrades()).resolves.toContain(HERE.grade);
      }
    });

    it('opens the report card only where employed', async () => {
      employed(SCHOOL);
      links[link](HERE);
      links[link](THERE);
      await expect(reportCard(THERE)).resolves.toBe(403);
      await expect(reportCard(HERE)).resolves.not.toBe(403);
    });

    it.each([
      ['terminated', { employment_status: 'terminated' }],
      ['suspended', { employment_status: 'suspended' }],
    ])('refuses both reads to a %s member of staff', async (_state, ended) => {
      employed(SCHOOL, ended);
      links[link](HERE);
      await expect(readsGrades(HERE)).resolves.toBe(403);
      await expect(listedGrades()).resolves.not.toContain(HERE.grade);
      await expect(reportCard(HERE)).resolves.toBe(403);
    });
  });

  it('a subject assignment at one school gives nothing to a grant at another', async () => {
    grantedAt(SCHOOL);
    links['a subject assignment'](THERE);
    await expect(readsGrades(THERE)).resolves.toBe(403);
    await expect(reportCard(THERE)).resolves.toBe(403);
  });

  describe('a staff record at the school vetoes the grant', () => {
    /** The grade draft and submission check for the class and subject. */
    const mayWriteGrade = (at: Site) =>
      assertLiveAssignment(
        world.db as unknown as PrismaService,
        {
          tenantId: TENANT,
          organizationId: at.school,
          actorId: TEACHER,
        } as never,
        { classReferenceId: at.section, subjectId: SUBJECT } as never,
      );

    it.each([
      ['suspended', { employment_status: 'suspended' }],
      ['ended as of yesterday', { termination_date: YESTERDAY }],
    ])(
      'refuses grade read, grade write and report card to a %s grant holder',
      async (_state, ended) => {
        employed(SCHOOL, ended);
        grantedAt(SCHOOL);
        links['a class subject'](HERE);
        await expect(readsGrades(HERE)).resolves.toBe(403);
        await expect(reportCard(HERE)).resolves.toBe(403);
        await expect(mayWriteGrade(HERE)).rejects.toThrow(
          'You have no current assignment for this class and subject',
        );
      },
    );

    it('admits a grant holder with no staff record', async () => {
      grantedAt(SCHOOL);
      links['a class subject'](HERE);
      await expect(readsGrades(HERE)).resolves.toBe(200);
      await expect(reportCard(HERE)).resolves.not.toBe(403);
      await expect(mayWriteGrade(HERE)).resolves.toBeUndefined();
    });

    it('lets a record ended at one school veto only that school', async () => {
      employed(SIBLING, { employment_status: 'terminated' });
      grantedAt(SCHOOL);
      grantedAt(SIBLING);
      links['a class subject'](HERE);
      await expect(readsGrades(HERE)).resolves.toBe(200);
      await expect(mayWriteGrade(HERE)).resolves.toBeUndefined();
      await expect(
        teachingSchoolsOf(
          world.db as unknown as AssignmentReaderClient,
          TENANT,
          TEACHER,
        ),
      ).resolves.toEqual([SCHOOL]);
    });
  });

  describe('naming a teacher for a section', () => {
    beforeEach(() => {
      for (const school of [SCHOOL, SIBLING]) {
        world.grant({
          role: 'school_administrator',
          organization_id: school,
          operations: [...ROLE_CAPABILITIES.school_administrator],
        });
      }
      Object.assign(world.db.class_subjects as object, {
        upsert: ({ create }: { create: Row }) => {
          world.rows('class_subjects').push({ ...create });
          return Promise.resolve(create);
        },
      });
    });

    const assign = async () => {
      app = await moduleOver(world, [TimetableModule]);
      return (
        await request(server()).post('/timetables/assign-teacher').send({
          userId: TEACHER,
          classId: HERE.section,
          subjectId: SUBJECT,
        })
      ).status;
    };

    it.each([
      ['terminated', { employment_status: 'terminated' }],
      ['suspended', { employment_status: 'suspended' }],
      ['in a state the column does not list', { employment_status: 'retired' }],
      ['past the termination date', { termination_date: PAST }],
      ['past the resignation date', { resignation_date: PAST }],
      ['past the contract end', { contract_end_date: PAST }],
    ])('refuses a member of staff who is %s', async (_state, ended) => {
      employed(SCHOOL, ended);
      await expect(assign()).resolves.toBe(404);
      expect(world.rows('class_subjects')).toEqual([]);
    });

    it.each([
      ['active', {}],
      ['on probation', { employment_status: 'probation' }],
      ['on leave', { employment_status: 'on_leave' }],
      ['serving notice', { resignation_date: LATER }],
      ['inside a contract', { contract_end_date: LATER }],
    ])('names a member of staff who is %s', async (_state, live) => {
      employed(SCHOOL, live);
      await expect(assign()).resolves.toBe(201);
    });

    it.each([
      ['terminated', { employment_status: 'terminated' }],
      ['suspended', { employment_status: 'suspended' }],
      ['past the end date as of yesterday', { contract_end_date: YESTERDAY }],
    ])(
      'refuses a member of staff who is %s, whatever grant they hold',
      async (_state, ended) => {
        employed(SCHOOL, ended);
        grantedAt(SCHOOL);
        await expect(assign()).resolves.toBe(404);
        expect(world.rows('class_subjects')).toEqual([]);
      },
    );

    it('names a grant holder whose ended record is of another school', async () => {
      employed(SIBLING, { employment_status: 'terminated' });
      grantedAt(SCHOOL);
      await expect(assign()).resolves.toBe(201);
    });

    it('finds the staff record of this school among several', async () => {
      employed(SIBLING, { id: uuid(5) });
      employed(SCHOOL);
      await expect(assign()).resolves.toBe(201);
    });
  });

  it('ends employment on the school calendar, not the server one', async () => {
    const noon = new Date('2026-12-23T12:00:00Z');
    employed(SCHOOL, { termination_date: new Date('2026-12-23T00:00:00Z') });
    const schools = () =>
      teachingSchoolsOf(
        world.db as unknown as AssignmentReaderClient,
        TENANT,
        TEACHER,
        noon,
      );
    // The last day of employment still counts.
    await expect(schools()).resolves.toEqual([SCHOOL]);
    // East of the date line it is already the next day.
    world.rows('tenants')[0].timezone = 'Pacific/Kiritimati';
    await expect(schools()).resolves.toEqual([]);
  });
});
