/**
 * Feature 31 FR-003 (BM-085, PROVISIONAL): publishing a school calendar writes
 * the `terms` rows the journeys read. The real routes, capability guard and SQL
 * over the replayed chain, with a grant-only school administrator; only session
 * authentication is stood in.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { TermsService } from '../academic/terms.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { updateTermSafely } from '../academic/academic-term-write.helper';
import { deleteTermSafely } from '../academic/academic-delete-guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantSchoolAdministrator,
  signUpSchool,
  siblingSchool,
  startWholeChain,
  tenantPerson,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';

jest.setTimeout(240_000);

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const CAPABILITY = 'BP-ACADEMIC-CALENDAR-001';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let acting: { sub: string; tenant_id: string };
let tenantId: string;
let school: string;
let admin: string;

/** A signed-up standalone school with a grant-only calendar administrator. */
async function standalone() {
  const own = await signUpSchool(prisma);
  // Grant-only: a person with the grant and no role label.
  const person = await tenantPerson(prisma, own.tenant, own.school);
  await grantSchoolAdministrator(prisma, {
    tenantId: own.tenant,
    schoolId: own.school,
    personId: person,
    capability: CAPABILITY,
  });
  return { tenant: own.tenant, school: own.school, admin: person };
}

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
  ({ tenant: tenantId, school, admin } = await standalone());

  const module = await Test.createTestingModule({
    controllers: [AcademicCalendarVersionController],
    providers: [
      AcademicCalendarVersionService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...acting,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
});

// Terms carry no school, so a typed row left behind is visible to every later
// publish.
afterEach(() =>
  prisma.terms.deleteMany({
    where: { tenant_id: tenantId, source_calendar_organization_id: null },
  }),
);

async function year(name: string, tenant = tenantId) {
  const row = await prisma.academic_years.create({
    data: {
      tenant_id: tenant,
      name,
      start_date: day('2030-01-01'),
      end_date: day('2030-12-31'),
      status: 'active',
    },
  });
  return row.id;
}

const term = (term_no: number, label = `Term ${term_no}`) => ({
  term_no,
  label,
  starts_on: `2030-0${term_no * 3 - 2}-05`,
  ends_on: `2030-0${term_no * 3 - 1}-20`,
});

/** Draft then publish through the routes, as the named administrator. */
async function publish(
  person: string,
  yearId: string,
  terms: ReturnType<typeof term>[],
  supersedes?: string,
  tenant = tenantId,
) {
  acting = { sub: person, tenant_id: tenant };
  const server = app.getHttpServer();
  const draft = await request(server)
    .post('/academic/calendars')
    .send({ intent_id: randomUUID(), academic_year_id: yearId, terms });
  expect(draft.status).toBe(201);
  const body = {
    intent_id: randomUUID(),
    ...(supersedes ? { supersedes_version_id: supersedes } : {}),
  };
  const answer = await request(server)
    .post(`/academic/calendars/${draft.body.id}/publish`)
    .send(body);
  return { answer, versionId: draft.body.id as string, body };
}

const derived = (yearId: string) =>
  prisma.terms.findMany({
    where: { tenant_id: tenantId, academic_year_id: yearId },
    orderBy: { number: 'asc' },
    select: {
      id: true,
      number: true,
      name: true,
      source_calendar_organization_id: true,
      start_date: true,
    },
  });

const status = async (versionId: string) =>
  (
    await prisma.academic_calendar_versions.findFirst({
      where: { id: versionId, tenant_id: tenantId },
      select: { status: true },
    })
  )?.status;

describe('FR-003 a published calendar writes the term rows', () => {
  it('writes one term per published term, marked with the school', async () => {
    const yearId = await year('Y-publish');
    const { answer, versionId, body } = await publish(admin, yearId, [
      term(1),
      term(2),
    ]);
    expect(answer.status).toBeLessThan(300);
    expect(answer.body.legacy_terms).toBe('written');
    const rows = await derived(yearId);
    expect(
      rows.map((r) => [r.number, r.name, r.source_calendar_organization_id]),
    ).toEqual([
      [1, 'Term 1', school],
      [2, 'Term 2', school],
    ]);
    expect(rows[0].start_date).toEqual(day('2030-01-05'));
    // The same publish intent again changes nothing.
    const again = await request(app.getHttpServer())
      .post(`/academic/calendars/${versionId}/publish`)
      .send(body);
    expect(again.status).toBeLessThan(300);
    expect(again.body.legacy_terms).toBe('written');
    expect(await derived(yearId)).toEqual(rows);
  });

  // BM-230 (PROVISIONAL): a year's derived terms are what its version says.
  const long = { ...term(1, 'Opening term'), ends_on: '2030-05-01' };
  const retired = async (yearId: string) =>
    (
      await prisma.terms.findMany({
        where: { tenant_id: tenantId, academic_year_id: yearId },
        orderBy: { number: 'asc' },
        select: { retired_at: true },
      })
    ).map((r) => r.retired_at !== null);
  const listed = async (yearId: string) =>
    (await new TermsService(prisma).findAll(admin, yearId)).data.map(
      (r) => r.number,
    );

  it('retires a dropped number that nothing references, and revives it', async () => {
    const yearId = await year('Y-retire');
    const first = await publish(admin, yearId, [term(1), term(2)]);
    const before = await derived(yearId);
    const second = await publish(admin, yearId, [long], first.versionId);
    expect(second.answer.status).toBeLessThan(300);
    expect((await derived(yearId)).map((r) => [r.id, r.name])).toEqual([
      [before[0].id, 'Opening term'],
      [before[1].id, 'Term 2'],
    ]);
    expect(await retired(yearId)).toEqual([false, true]);
    expect(await listed(yearId)).toEqual([1]);
    const third = await publish(
      admin,
      yearId,
      [term(1), term(2)],
      second.versionId,
    );
    expect(third.answer.status).toBeLessThan(300);
    expect(await retired(yearId)).toEqual([false, false]);
    expect((await derived(yearId))[1].id).toBe(before[1].id);
  });

  it.each(['timetables', 'exam_sessions'] as const)(
    'refuses whole a publish that drops a number %s reference',
    async (model) => {
      const yearId = await year(`Y-used-${model}`);
      const first = await publish(admin, yearId, [term(1), term(2)]);
      const before = await derived(yearId);
      const shared = {
        tenant_id: tenantId,
        organization_id: school,
        academic_year_id: yearId,
        term_id: before[1].id,
        name: 'Uses term 2',
      };
      if (model === 'timetables')
        await prisma.timetables.create({
          data: { ...shared, type: 'class', effective_from: day('2030-04-05') },
        });
      else
        await prisma.exam_sessions.create({
          data: {
            ...shared,
            start_date: day('2030-04-05'),
            end_date: day('2030-04-06'),
            created_by: admin,
          },
        });
      const { answer, versionId } = await publish(
        admin,
        yearId,
        [long],
        first.versionId,
      );
      expect([answer.status, answer.body.code]).toEqual([
        409,
        'ACADEMIC.TERM_IN_USE',
      ]);
      expect(answer.body.message).toContain('Term 2');
      expect(await derived(yearId)).toEqual(before);
      expect(await retired(yearId)).toEqual([false, false]);
      expect(await status(versionId)).toBe('draft');
    },
  );

  it('refuses dates that overlap an active term another writer holds in the year', async () => {
    const yearId = await year('Y-kept');
    await prisma.terms.create({
      data: {
        tenant_id: tenantId,
        academic_year_id: yearId,
        name: 'Kept term',
        number: 7,
        start_date: day('2030-02-01'),
        end_date: day('2030-03-01'),
        source_calendar_organization_id: randomUUID(),
      },
    });
    const { answer } = await publish(admin, yearId, [term(1)]);
    expect([answer.status, answer.body.code]).toEqual([
      409,
      'ACADEMIC.TERM_COLLISION',
    ]);
    expect(answer.body.message).toContain('"Kept term"');
  });

  it.each([
    ['a typed term', null],
    // A row an earlier school of this tenant wrote before it was closed.
    ["another school's derived term", randomUUID()],
  ])('refuses the whole publish when %s holds a number', async (_, holder) => {
    const yearId = await year(`Y-held-${holder ? 'other' : 'typed'}`);
    await prisma.terms.create({
      data: {
        tenant_id: tenantId,
        academic_year_id: yearId,
        name: 'Held term',
        number: 2,
        start_date: day('2030-04-05'),
        end_date: day('2030-05-20'),
        source_calendar_organization_id: holder,
      },
    });
    const before = await derived(yearId);
    const { answer, versionId } = await publish(admin, yearId, [
      term(1),
      term(2),
    ]);
    expect([answer.status, answer.body.code]).toEqual([
      409,
      'ACADEMIC.TERM_COLLISION',
    ]);
    expect(answer.body.message).toContain(`Term 2`);
    expect(answer.body.message).toContain('Y-held-');
    expect(await derived(yearId)).toEqual(before);
    expect(await status(versionId)).toBe('draft');
  });

  // Any typed term of the tenant, in any year: every school's readers see it.
  it.each([
    ['inside a published term', '2030-05-01', '2030-06-10'],
    ['ending on the day one starts', '2030-03-01', '2030-04-05'],
  ])(
    'refuses the whole publish when a typed term lies %s',
    async (where, start, end) => {
      const yearId = await year(`Y-overlap ${where}`);
      await prisma.terms.create({
        data: {
          tenant_id: tenantId,
          academic_year_id: await year(`Y-typed ${where}`),
          name: 'Typed short term',
          number: 7,
          start_date: day(start),
          end_date: day(end),
        },
      });
      const { answer, versionId } = await publish(admin, yearId, [
        term(1),
        term(2),
      ]);
      expect([answer.status, answer.body.code]).toEqual([
        409,
        'ACADEMIC.TERM_COLLISION',
      ]);
      expect(answer.body.message).toContain('"Term 2"');
      expect(answer.body.message).toContain('"Typed short term"');
      expect(answer.body.message).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
      expect(await derived(yearId)).toEqual([]);
      expect(await status(versionId)).toBe('draft');
    },
  );

  it('publishes beside a typed term that ends before the first one starts', async () => {
    const yearId = await year('Y-clear');
    await prisma.terms.create({
      data: {
        tenant_id: tenantId,
        academic_year_id: await year('Y-typed clear'),
        name: 'Typed earlier',
        number: 7,
        start_date: day('2030-01-01'),
        end_date: day('2030-01-04'),
      },
    });
    const { answer } = await publish(admin, yearId, [term(1)]);
    expect(answer.status).toBeLessThan(300);
  });

  it('refuses a term name a term row cannot hold, without truncating', async () => {
    const yearId = await year('Y-long');
    const { answer, versionId } = await publish(admin, yearId, [
      term(1, 'x'.repeat(101)),
    ]);
    expect([answer.status, answer.body.code]).toEqual([
      422,
      'ACADEMIC.TERM_LABEL_TOO_LONG',
    ]);
    expect(await derived(yearId)).toEqual([]);
    expect(await status(versionId)).toBe('draft');
  });

  it('the label writers refuse to edit or delete a derived term', async () => {
    const yearId = await year('Y-label');
    await publish(admin, yearId, [term(1)]);
    const [row] = await derived(yearId);
    for (const write of [
      () => updateTermSafely(prisma, row.id, tenantId, { name: 'Edited' }),
      () => deleteTermSafely(prisma, row.id, tenantId),
    ])
      await expect(write()).rejects.toMatchObject({
        response: { code: 'ACADEMIC.ROW_DERIVED' },
      });
    expect((await derived(yearId))[0].name).toBe('Term 1');
  });
});

// BM-156: `terms` rows carry no school, so no publish writes them where a
// second school would read them.
describe('FR-003 a tenant with more than one school', () => {
  const NOT_WRITTEN = 'not_written_school_not_standalone';
  const all = (tenant: string) =>
    prisma.terms.findMany({
      where: { tenant_id: tenant },
      orderBy: [{ start_date: 'asc' }, { number: 'asc' }],
    });

  it('publishes, writes and checks no term row, and says so', async () => {
    const two = await standalone();
    await siblingSchool(prisma, two.tenant);
    const yearId = await year('Y-two', two.tenant);
    // Overlaps the calendar's dates and holds its number: neither refuses here.
    await prisma.terms.create({
      data: {
        tenant_id: two.tenant,
        academic_year_id: yearId,
        name: 'Typed by hand',
        number: 1,
        start_date: day('2030-01-08'),
        end_date: day('2030-02-10'),
      },
    });
    const before = await all(two.tenant);
    const { answer, versionId, body } = await publish(
      two.admin,
      yearId,
      [term(1), term(2)],
      undefined,
      two.tenant,
    );
    expect(answer.status).toBeLessThan(300);
    expect(answer.body).toMatchObject({
      status: 'published',
      legacy_terms: NOT_WRITTEN,
    });
    const again = await request(app.getHttpServer())
      .post(`/academic/calendars/${versionId}/publish`)
      .send(body);
    expect(again.body.legacy_terms).toBe(NOT_WRITTEN);
    expect(await all(two.tenant)).toEqual(before);
  });

  it('keeps the rows as written once a standalone school gains a second', async () => {
    const own = await standalone();
    const yearId = await year('Y-grows', own.tenant);
    const first = await publish(
      own.admin,
      yearId,
      [term(1)],
      undefined,
      own.tenant,
    );
    expect(first.answer.body.legacy_terms).toBe('written');
    const before = await all(own.tenant);
    await siblingSchool(prisma, own.tenant);
    const second = await publish(
      own.admin,
      yearId,
      [term(1, 'Renamed term')],
      first.versionId,
      own.tenant,
    );
    expect(second.answer.status).toBeLessThan(300);
    expect(second.answer.body.legacy_terms).toBe(NOT_WRITTEN);
    // A retry answers what its publish did, not what a publish would do now.
    const retried = await request(app.getHttpServer())
      .post(`/academic/calendars/${first.versionId}/publish`)
      .send(first.body);
    expect(retried.body.legacy_terms).toBe('written');
    expect(await all(own.tenant)).toEqual(before);
  });
});
