/**
 * Feature 31 FR-003 (BM-085, PROVISIONAL): publishing a school calendar writes
 * the `terms` rows the journeys read. The real routes, capability guard and SQL
 * over the replayed chain, with a grant-only school administrator; only session
 * authentication is stood in.
 */
import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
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
let sibling: string;
let admin: string;
let siblingAdmin: string;

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
  const own = await signUpSchool(prisma);
  tenantId = own.tenant;
  school = own.school;
  // Grant-only: a person with the grant and no role label.
  admin = await tenantPerson(prisma, tenantId, school);
  await grantSchoolAdministrator(prisma, {
    tenantId,
    schoolId: school,
    personId: admin,
    capability: CAPABILITY,
  });
  sibling = await siblingSchool(prisma, tenantId);
  siblingAdmin = await tenantPerson(prisma, tenantId, sibling);
  await grantSchoolAdministrator(prisma, {
    tenantId,
    schoolId: sibling,
    personId: siblingAdmin,
    capability: CAPABILITY,
  });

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
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );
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

async function year(name: string) {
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
) {
  acting = { sub: person, tenant_id: tenantId };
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
    expect(await derived(yearId)).toEqual(rows);
  });

  it('a later version updates the same rows and keeps a number it drops', async () => {
    const yearId = await year('Y-supersede');
    const first = await publish(admin, yearId, [term(1), term(2)]);
    const before = await derived(yearId);
    const second = await publish(
      admin,
      yearId,
      [term(1, 'Opening term')],
      first.versionId,
    );
    expect(second.answer.status).toBeLessThan(300);
    const after = await derived(yearId);
    expect(after.map((r) => [r.id, r.name])).toEqual([
      [before[0].id, 'Opening term'],
      [before[1].id, 'Term 2'],
    ]);
  });

  it.each([
    ['a typed term', null],
    ["another school's derived term", 'sibling'],
  ])('refuses the whole publish when %s holds a number', async (_, holder) => {
    const yearId = await year(`Y-held-${holder ?? 'typed'}`);
    if (holder === 'sibling') {
      const theirs = await publish(siblingAdmin, yearId, [term(2)]);
      expect(theirs.answer.status).toBeLessThan(300);
    } else {
      await prisma.terms.create({
        data: {
          tenant_id: tenantId,
          academic_year_id: yearId,
          name: 'Typed term',
          number: 2,
          start_date: day('2030-04-05'),
          end_date: day('2030-05-20'),
        },
      });
    }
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
