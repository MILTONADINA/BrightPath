/**
 * Feature 31 FR-003 (BM-085, PROVISIONAL): a row written from a published
 * record changes only by publishing. Every label route and the backup restore
 * that can reach `terms`, `grade_levels` or `subjects`, over the replayed chain
 * with the real role and capability guards; only session authentication and
 * release admission are stood in. The database guard under these writers is
 * proven in supabase/migrations/tests/derived_academic_row_guard.test.mjs.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { AcademicCalendarVersionController } from '../academic-versions/academic-calendar-version.controller';
import { AcademicCalendarVersionService } from '../academic-versions/academic-calendar-version.service';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { AcademicTermsController } from '../academic-terms.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BackupExportService } from '../backup/backup-export.service';
import { BackupProfileGuard } from '../backup/backup-profile.guard';
import { BackupRestoreService } from '../backup/backup-restore.service';
import { BackupController } from '../backup/backup.controller';
import { BackupService } from '../backup/backup.service';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { ClassesService } from '../classes/classes.service';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import {
  grantSchoolAdministrator,
  siblingSchool,
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { GradeLevelsService } from './grade-levels.service';
import { SubjectsAdminController } from './subjects-admin.controller';
import { TermsService } from './terms.service';

jest.setTimeout(240_000);

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const REFUSED = [409, 'ACADEMIC.ROW_DERIVED'];

type Founder = { person: string; tenant: string; school: string };

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let founder: Founder;
let acting: Founder;
let sibling: string;
let yearId: string;

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
  founder = await signUpSchool(prisma);
  acting = founder;
  sibling = await siblingSchool(prisma, founder.tenant);
  yearId = await academicYear(founder.tenant, '2030');

  const module = await Test.createTestingModule({
    controllers: [
      AcademicCalendarVersionController,
      AcademicTermsController,
      AcademicGradeLevelsController,
      ClassesGradeLevelsController,
      SubjectsAdminController,
      BackupController,
    ],
    providers: [
      AcademicCalendarVersionService,
      TermsService,
      GradeLevelsService,
      ClassesGradeLevelsService,
      ClassesService,
      BackupService,
      BackupRestoreService,
      BackupExportService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: acting.person,
          tenant_id: acting.tenant,
        };
        return true;
      },
    })
    .overrideGuard(BackupProfileGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
});

async function academicYear(tenantId: string, name: string) {
  const row = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name,
      start_date: day('2030-01-01'),
      end_date: day('2030-12-31'),
      status: 'active',
    },
  });
  return row.id;
}

const server = () => request(app.getHttpServer());

async function answered(call: request.Test) {
  const answer = await call;
  const body = answer.body as { code?: string; error?: { code?: string } };
  return [answer.status, body.error?.code ?? body.code];
}

const ok = async (call: request.Test) =>
  expect((await answered(call))[0]).toBeLessThan(300);

const refused = async (call: request.Test) =>
  expect(await answered(call)).toEqual(REFUSED);

let termNumber = 10;
const typedTerm = (tenantId = founder.tenant, year = yearId) => {
  termNumber += 1;
  return prisma.terms.create({
    data: {
      tenant_id: tenantId,
      academic_year_id: year,
      name: `Typed ${termNumber}`,
      number: termNumber,
      start_date: day('2030-09-02'),
      end_date: day('2030-09-03'),
    },
  });
};

const level = (derived: boolean) => {
  const code = `L${randomUUID().slice(0, 8)}`;
  return prisma.grade_levels.create({
    data: {
      tenant_id: founder.tenant,
      organization_id: founder.school,
      name: code,
      code,
      level: 1,
      ...(derived ? { source_record: 'academic_level_structure' } : {}),
    },
  });
};

const subject = (derived: boolean) => {
  const code = `S${randomUUID().slice(0, 8)}`;
  return prisma.subjects.create({
    data: {
      tenant_id: founder.tenant,
      name: code,
      code,
      ...(derived
        ? {
            source_subject_key: randomUUID(),
            source_organization_id: founder.school,
          }
        : {}),
    },
  });
};

// A typed row left by one case would overlap the next one's dates.
afterEach(() =>
  prisma.terms.deleteMany({
    where: { source_calendar_organization_id: null },
  }),
);

const stored = {
  term: (id: string) => prisma.terms.findFirst({ where: { id } }),
  level: (id: string) => prisma.grade_levels.findFirst({ where: { id } }),
  subject: (id: string) => prisma.subjects.findFirst({ where: { id } }),
};

// A standalone school of its own: only such a school's calendar writes terms.
describe('a term written by a published calendar', () => {
  let own: Founder;
  let ownYear: string;
  let derived: string;
  let publication: string;
  const calendar = [
    {
      term_no: 1,
      label: 'Term 1',
      starts_on: '2030-01-05',
      ends_on: '2030-02-20',
    },
  ];

  async function publish(supersedes?: string) {
    const draft = await server().post('/academic/calendars').send({
      intent_id: randomUUID(),
      academic_year_id: ownYear,
      terms: calendar,
    });
    expect(draft.status).toBe(201);
    const id = (draft.body as { id: string }).id;
    await ok(
      server()
        .post(`/academic/calendars/${id}/publish`)
        .send({
          intent_id: randomUUID(),
          ...(supersedes ? { supersedes_version_id: supersedes } : {}),
        }),
    );
    return id;
  }

  beforeAll(async () => {
    own = await signUpSchool(prisma);
    await grantSchoolAdministrator(prisma, {
      tenantId: own.tenant,
      schoolId: own.school,
      personId: own.person,
      capability: 'BP-ACADEMIC-CALENDAR-001',
    });
    ownYear = await academicYear(own.tenant, '2030');
    acting = own;
    publication = await publish();
    const row = await prisma.terms.findFirstOrThrow({
      where: { tenant_id: own.tenant, academic_year_id: ownYear },
    });
    derived = row.id;
  });

  it.each([
    ['rename', { name: 'Renamed by label route' }],
    ['renumber', { number: 7 }],
    ['move its start', { start_date: '2030-09-01' }],
    ['move its end', { end_date: '2030-09-10' }],
    ['set it current', { is_current: true }],
  ])('refuses to %s, and lets a typed term', async (_, body) => {
    const before = await stored.term(derived);
    await refused(server().patch(`/academic/terms/${derived}`).send(body));
    expect(await stored.term(derived)).toEqual(before);
    const typed = await typedTerm(own.tenant, ownYear);
    await ok(server().patch(`/academic/terms/${typed.id}`).send(body));
  });

  it('refuses to delete it, and deletes a typed term', async () => {
    await refused(server().delete(`/academic/terms/${derived}`));
    expect(await stored.term(derived)).not.toBeNull();
    const typed = await typedTerm(own.tenant, ownYear);
    await ok(server().delete(`/academic/terms/${typed.id}`));
    expect(await stored.term(typed.id)).toBeNull();
  });

  it('still lets a typed term be created current beside it', async () => {
    const before = await stored.term(derived);
    await ok(
      server().post('/academic/terms').send({
        academic_year_id: ownYear,
        name: 'Typed current',
        number: 9,
        start_date: '2030-11-04',
        end_date: '2030-11-29',
        is_current: true,
      }),
    );
    expect(await stored.term(derived)).toEqual(before);
  });

  it('republishes to exactly the term it wrote', async () => {
    publication = await publish(publication);
    const rows = await prisma.terms.findMany({
      where: {
        tenant_id: own.tenant,
        source_calendar_organization_id: { not: null },
      },
      select: { id: true, number: true, name: true },
    });
    expect(rows).toEqual([{ id: derived, number: 1, name: 'Term 1' }]);
  });
});

describe.each([['/academic/grade-levels'], ['/classes/grade-levels']])(
  'a derived grade level on %s',
  (route) => {
    const changes: [string, () => object][] = [
      ['rename', () => ({ name: 'Renamed' })],
      ['recode', () => ({ code: `R${randomUUID().slice(0, 8)}` })],
      ['reorder', () => ({ level: 9 })],
      ['restate', () => ({ education_level: 'secondary' })],
      ['move to another school', () => ({ organization_id: sibling })],
      ...(route.startsWith('/academic')
        ? ([['archive', () => ({ is_active: false })]] as [
            string,
            () => object,
          ][])
        : []),
    ];

    it.each(changes)(
      'refuses to %s, and lets a typed level',
      async (_, body) => {
        acting = founder;
        const derived = await level(true);
        const before = await stored.level(derived.id);
        await refused(server().patch(`${route}/${derived.id}`).send(body()));
        expect(await stored.level(derived.id)).toEqual(before);
        const typed = await level(false);
        await ok(server().patch(`${route}/${typed.id}`).send(body()));
      },
    );

    it('refuses to delete it, and deletes a typed level', async () => {
      const derived = await level(true);
      await refused(server().delete(`${route}/${derived.id}`));
      expect((await stored.level(derived.id))?.is_active).toBe(true);
      const typed = await level(false);
      await ok(server().delete(`${route}/${typed.id}`));
      // `/classes` deactivates the row, `/academic` removes it.
      expect((await stored.level(typed.id))?.is_active ?? false).toBe(false);
    });
  },
);

describe('a derived subject', () => {
  it.each([
    ['rename', { name: 'Renamed' }],
    ['recode', { code: 'RECODED' }],
    ['recategorise', { category: 'elective' }],
    ['describe', { description: 'Typed words' }],
    ['archive', { is_active: false }],
    ['restore', { is_active: true }],
  ])('refuses to %s, and lets a typed subject', async (_, body) => {
    acting = founder;
    const derived = await subject(true);
    const before = await stored.subject(derived.id);
    await refused(
      server().patch(`/academic/subjects/${derived.id}`).send(body),
    );
    expect(await stored.subject(derived.id)).toEqual(before);
    const typed = await subject(false);
    await ok(server().patch(`/academic/subjects/${typed.id}`).send(body));
    await prisma.subjects.deleteMany({ where: { id: typed.id } });
  });

  it('refuses to move it to a department, and moves a typed subject', async () => {
    const department = await prisma.departments.create({
      data: { tenant_id: founder.tenant, name: `D-${randomUUID()}` },
    });
    const body = { department_id: department.id };
    const derived = await subject(true);
    await refused(
      server().patch(`/academic/subjects/${derived.id}`).send(body),
    );
    expect((await stored.subject(derived.id))?.department_id).toBeNull();
    const typed = await subject(false);
    await ok(server().patch(`/academic/subjects/${typed.id}`).send(body));
    expect((await stored.subject(typed.id))?.department_id).toBe(department.id);
  });

  it('refuses to delete it, and deletes a typed subject', async () => {
    const derived = await subject(true);
    await refused(server().delete(`/academic/subjects/${derived.id}`));
    expect(await stored.subject(derived.id)).not.toBeNull();
    const typed = await subject(false);
    await ok(server().delete(`/academic/subjects/${typed.id}`));
    expect(await stored.subject(typed.id)).toBeNull();
  });
});

const restore = (tenantId: string, tables: Record<string, object[]>) =>
  server()
    .post('/backup/restore')
    .set('Idempotency-Key', randomUUID())
    .send({
      exportedAt: new Date().toISOString(),
      confirmation: 'RESTORE_TENANT_DATA',
      tenantId,
      tables,
      metadata: {
        version: '1.0',
        tableCount: Object.keys(tables).length,
        totalRecords: 1,
        complete: true,
      },
    });

describe('a backup restore', () => {
  const rows = (tenant: string, year: string) => ({
    terms: [
      {
        id: randomUUID(),
        academic_year_id: year,
        name: 'Restored',
        number: 3,
        start_date: '2030-09-02T00:00:00.000Z',
        end_date: '2030-09-27T00:00:00.000Z',
      },
    ],
    subjects: [{ id: randomUUID(), name: 'Restored', code: `${tenant}-R` }],
    academic_years: [
      {
        id: year,
        name: '2030',
        start_date: '2030-01-01T00:00:00.000Z',
        end_date: '2030-12-31T00:00:00.000Z',
        status: 'active',
      },
    ],
  });

  beforeAll(async () => {
    await prisma.terms.create({
      data: {
        tenant_id: founder.tenant,
        academic_year_id: await academicYear(founder.tenant, '2032'),
        name: 'Derived',
        number: 1,
        start_date: day('2030-01-05'),
        end_date: day('2030-02-20'),
        source_calendar_organization_id: founder.school,
      },
    });
  });

  it.each([
    [['terms']],
    [['subjects']],
    // `academic_years` alone is already refused: it would erase the terms.
    [['academic_years', 'terms']],
  ] as const)(
    'is refused when replacing %j would rewrite a derived row',
    async (tables) => {
      acting = founder;
      await subject(true);
      const count = () =>
        Promise.all([
          prisma.terms.count({
            where: { source_calendar_organization_id: { not: null } },
          }),
          prisma.subjects.count({
            where: { source_subject_key: { not: null } },
          }),
        ]);
      const before = await count();
      expect(before.every((held) => held > 0)).toBe(true);
      const all = rows(founder.tenant, yearId);
      await refused(
        restore(
          founder.tenant,
          Object.fromEntries(tables.map((table) => [table, all[table]])),
        ),
      );
      expect(await count()).toEqual(before);
    },
  );

  it('still replaces the typed rows of a tenant with none derived', async () => {
    const other = await signUpSchool(prisma);
    const year = await academicYear(other.tenant, '2030');
    await typedTerm(other.tenant, year);
    acting = other;
    await ok(restore(other.tenant, { terms: rows(other.tenant, year).terms }));
    const kept = await prisma.terms.findMany({
      where: { tenant_id: other.tenant },
      select: { name: true },
    });
    expect(kept).toEqual([{ name: 'Restored' }]);
  });
});
