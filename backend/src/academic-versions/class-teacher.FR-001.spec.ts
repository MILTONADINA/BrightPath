/**
 * Feature 31 FR-001.c: naming the class teacher of a section by stored grant,
 * proven on the three routes and on the import route over the real guard chain,
 * with only the database and authentication replaced.
 */
import { Module, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { MiscStaffClassTeacherController } from '../misc/misc-staff-class-teacher.controller';
import { MiscStaffImportWriteService } from '../misc/misc-staff-import-write.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AcademicVersionsModule } from './academic-versions.module';

jest.setTimeout(300_000);

const id = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-00000000000${n}`;
const PAST = new Date('2020-01-01T00:00:00Z');
const BASE = '/academic/class-teachers';
const INTENT = '90000000-0000-4000-8000-000000000001';
const NEXT_INTENT = '90000000-0000-4000-8000-000000000002';
const put = (staff_id: string, intent_id = INTENT) => ({ staff_id, intent_id });
const cleared = (sectionId: string, intent = INTENT) =>
  `${BASE}/${sectionId}?intent_id=${intent}`;
const IMPORT = '/imports/staff/assign-class-teacher';

/** The application's validation, and the import route with its real guard. */
@Module({
  controllers: [MiscStaffClassTeacherController],
  providers: [
    MiscStaffImportWriteService,
    // No provider client is built: assigning a class teacher sends nothing.
    { provide: 'SUPABASE_CLIENT', useValue: {} },
    { provide: APP_PIPE, useFactory: () => new BrightPathValidationPipe() },
  ],
})
class ImportRoute {}

const AMINA = id('6', 1);
const SIBLING_STAFF = id('6', 5);
const member = (n: number, name: string, record: Row = {}): Row => ({
  id: id('6', n),
  tenant_id: (record.tenant_id as string | undefined) ?? TENANT,
  organization_id: SCHOOL,
  user_id: id('5', n),
  profile_id: id('5', n),
  profiles: { tenant_id: TENANT, full_name: name },
  employment_status: 'active',
  deleted_at: null,
  termination_date: null,
  resignation_date: null,
  contract_end_date: null,
  ...record,
});

/** Staff nobody at SCHOOL may be named: none of these is in the choices. */
const INELIGIBLE: [string, number][] = [
  ['terminated staff', 3],
  ['removed staff', 4],
  ['sibling-school staff', 5],
  ['another tenant staff', 6],
  ['staff whose contract ended', 7],
  ['resigned staff', 8],
  ['unknown staff', 9],
];

const section = (n: number, over: Row = {}, school: Row = {}): Row => ({
  id: id('c', n),
  tenant_id: TENANT,
  name: `Stream ${n}`,
  is_active: true,
  capacity: 40,
  class_teacher_id: null,
  classes: {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    name: 'Grade 4',
    academic_years: { name: '2027' },
    ...school,
  },
  programs: null,
  ...over,
});
const OWN = id('c', 1);
const SECOND = id('c', 2);
/** Sections a SCHOOL administrator may not touch. */
const CLOSED: [string, string][] = [
  ['a sibling-school section', id('c', 3)],
  ['an inactive section', id('c', 4)],
  ['another tenant section', id('c', 5)],
  ['an unknown section', id('c', 9)],
];

type Grant = (world: GrantWorld) => unknown;
const administrator =
  (over: Row = {}): Grant =>
  (world) =>
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      ...over,
    });

function schoolWorld(): GrantWorld {
  const world = grantWorld({
    staff: [
      member(1, 'Amina Otieno'),
      member(2, 'Brian Mwangi'),
      member(3, 'Chao Terminated', { termination_date: PAST }),
      member(4, 'Dalia Removed', { deleted_at: PAST }),
      member(5, 'Esi Sibling', { organization_id: SIBLING }),
      member(6, 'Femi Foreign', { tenant_id: OTHER_TENANT }),
      member(7, 'Gina Contract', { contract_end_date: PAST }),
      member(8, 'Haki Resigned', { employment_status: 'resigned' }),
    ],
    class_sections: [
      section(1),
      section(2),
      section(3, {}, { organization_id: SIBLING }),
      section(4, { is_active: false }),
      section(5, { tenant_id: OTHER_TENANT }, { tenant_id: OTHER_TENANT }),
    ],
    audit_logs: [],
    academic_effect_intents: [],
  });
  for (const n of [1, 2])
    world.rows('profiles').push({
      id: id('5', n),
      tenant_id: TENANT,
      full_name: n === 1 ? 'Amina Otieno' : 'Brian Mwangi',
    });
  Object.assign(world.rows('profiles')[0], { organization_id: SCHOOL });
  return world;
}

let app: INestApplication;
let world: GrantWorld;
const original = process.env.ENCRYPTION_KEY;
beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString('hex');
});
afterAll(() => {
  if (original === undefined) delete process.env.ENCRYPTION_KEY;
  else process.env.ENCRYPTION_KEY = original;
});
afterEach(() => app?.close());

async function server(grant: Grant = administrator(), user: Row = {}) {
  world = schoolWorld();
  grant(world);
  app = await moduleOver(
    world,
    [PrismaModule, AcademicVersionsModule, ImportRoute],
    user,
  );
  return request(app.getHttpServer());
}
const sectionRow = (sectionId: string) =>
  world.rows('class_sections').find((row) => row.id === sectionId) as Row;
const untouched = () => {
  expect(
    world.rows('class_sections').map((row) => row.class_teacher_id),
  ).toEqual([null, null, null, null, null]);
  expect(world.rows('audit_logs')).toEqual([]);
};

const calls: [
  string,
  (http: Awaited<ReturnType<typeof server>>) => request.Test,
][] = [
  ['list', (http) => http.get(BASE)],
  ['assign', (http) => http.put(`${BASE}/${OWN}`).send(put(AMINA))],
  ['clear', (http) => http.delete(cleared(OWN))],
  [
    'import',
    (http) =>
      http.post(IMPORT).send({ classSectionId: OWN, teacherId: id('5', 1) }),
  ],
];

const refused: [string, Grant][] = [
  ['no administrator grant', () => undefined],
  ['a grant at a sibling school', administrator({ organization_id: SIBLING })],
  ['a grant of another tenant', administrator({ tenant_id: OTHER_TENANT })],
  ['an ended grant', administrator({ effective_to: PAST })],
  ['a revoked grant', (w) => w.revoke(administrator()(w) as Row)],
];

describe.each(calls.slice(0, 3))('FR-001.c %s admission', (_name, call) => {
  it.each(refused)('refuses %s', async (_case, grant) => {
    const res = await call(await server(grant));
    expect(res.status).toBe(403);
    untouched();
  });

  it('refuses an impersonated session', async () => {
    const http = await server(administrator(), {
      impersonationSessionId: id('8', 1),
    });
    expect((await call(http)).status).toBe(403);
    untouched();
  });
});

describe('FR-001.c import admission', () => {
  const importing = calls[3][1];
  // A grant at another school is admitted to the route and finds no section.
  it.each(refused.filter(([name]) => !name.includes('sibling')))(
    'refuses %s',
    async (_case, grant) => {
      expect((await importing(await server(grant))).status).toBe(403);
      untouched();
    },
  );

  it('finds no section under a grant at a sibling school', async () => {
    const http = await server(administrator({ organization_id: SIBLING }));
    expect((await importing(http)).status).toBe(404);
    untouched();
  });

  it('refuses an impersonated session', async () => {
    const http = await server(administrator(), {
      impersonationSessionId: id('8', 1),
    });
    expect((await importing(http)).status).toBe(403);
    untouched();
  });
});

describe('FR-001.c list', () => {
  it('lists the active sections of the school with their teacher', async () => {
    const http = await server();
    sectionRow(SECOND).class_teacher_id = AMINA;
    const res = await http.get(BASE);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      pagination: 'LIVE_KEYSET',
      data: [
        {
          section_id: OWN,
          section_name: 'Stream 1',
          class_name: 'Grade 4',
          academic_year_name: '2027',
          teacher: null,
        },
        {
          section_id: SECOND,
          section_name: 'Stream 2',
          class_name: 'Grade 4',
          academic_year_name: '2027',
          teacher: { staff_id: AMINA, display_name: 'Amina Otieno' },
        },
      ],
      meta: { limit: 50, hasMore: false, nextCursor: null },
    });
  });

  it('pages with a cursor bound to the caller and school', async () => {
    const http = await server();
    const first = await http.get(`${BASE}?limit=1`);
    expect(first.body.meta.hasMore).toBe(true);
    const cursor = first.body.meta.nextCursor as string;
    const next = await http.get(`${BASE}?limit=1&cursor=${cursor}`);
    expect(next.body.data.map((row: Row) => row.section_id)).toEqual([SECOND]);

    // A well-formed cursor the server never minted.
    const [version, key] = cursor.split('.');
    const forged = await http.get(
      `${BASE}?cursor=${version}.${key}.${'A'.repeat(43)}`,
    );
    expect(forged.status).toBe(400);
  });

  it('refuses a cursor minted for another administrator', async () => {
    const first = await (await server()).get(`${BASE}?limit=1`);
    const cursor = first.body.meta.nextCursor as string;
    await app.close();
    const other = id('3', 7);
    const http = await server(administrator({ principal_id: other }), {
      sub: other,
    });
    world.rows('profiles').push({
      id: other,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
      archived_at: null,
    });
    const res = await http.get(`${BASE}?limit=1&cursor=${cursor}`);
    expect(res.status).toBe(400);
  });

  it.each(['limit=101', 'cursor=not-a-cursor', 'organization=x'])(
    'rejects %s',
    async (query) => {
      expect((await (await server()).get(`${BASE}?${query}`)).status).toBe(400);
    },
  );
});

describe('FR-001.c assign and clear', () => {
  it('names a live staff member of the school and records one audit fact', async () => {
    const http = await server();
    const before = { ...sectionRow(OWN) };
    const res = await http.put(`${BASE}/${OWN}`).send(put(AMINA));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ section_id: OWN, teacher_staff_id: AMINA });
    expect(sectionRow(OWN)).toEqual({ ...before, class_teacher_id: AMINA });
    expect(world.rows('audit_logs')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: PERSON,
        action: 'academic.class_teacher.assigned',
        resource_type: 'class_section',
        resource_id: OWN,
        changes: { previous_staff_id: null, staff_id: AMINA },
      }),
    ]);
  });

  it('clears the class teacher', async () => {
    const http = await server();
    sectionRow(OWN).class_teacher_id = AMINA;
    const res = await http.delete(cleared(OWN));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ section_id: OWN, teacher_staff_id: null });
    expect(sectionRow(OWN).class_teacher_id).toBeNull();
    expect(world.rows('audit_logs')).toEqual([
      expect.objectContaining({
        action: 'academic.class_teacher.cleared',
        changes: { previous_staff_id: AMINA, staff_id: null },
      }),
    ]);
  });

  it('answers every refused section and person the same way and writes nothing', async () => {
    const bodies: unknown[] = [];
    const http = await server();
    for (const [, sectionId] of CLOSED) {
      const named = await http.put(`${BASE}/${sectionId}`).send(put(AMINA));
      const emptied = await http.delete(cleared(sectionId));
      expect([named.status, emptied.status]).toEqual([404, 404]);
      bodies.push(named.body.message, emptied.body.message);
    }
    for (const [, n] of INELIGIBLE) {
      const named = await http.put(`${BASE}/${OWN}`).send(put(id('6', n)));
      expect(named.status).toBe(404);
      bodies.push(named.body.message);
    }
    expect(new Set(bodies).size).toBe(1);
    untouched();
  });

  it("a two-school administrator cannot name school B's staff on school A's section", async () => {
    const http = await server((w) => {
      administrator()(w);
      administrator({ organization_id: SIBLING })(w);
    });
    const res = await http.put(`${BASE}/${OWN}`).send(put(SIBLING_STAFF));
    expect(res.status).toBe(404);
    untouched();
  });

  it.each([
    {},
    { staff_id: 'x', intent_id: INTENT },
    { staff_id: AMINA },
    { staff_id: AMINA, intent_id: INTENT, name: 'x' },
  ])('rejects the body %j', async (body) => {
    const res = await (await server()).put(`${BASE}/${OWN}`).send(body);
    expect(res.status).toBe(400);
    untouched();
  });
});

describe('FR-001.c one intent, one effect', () => {
  it('answers the first result for the same intent and body and writes nothing', async () => {
    const http = await server();
    const first = await http.put(`${BASE}/${OWN}`).send(put(AMINA));
    sectionRow(OWN).class_teacher_id = null;
    const again = await http.put(`${BASE}/${OWN}`).send(put(AMINA));
    expect(again.status).toBe(200);
    expect(again.body).toEqual(first.body);
    expect(sectionRow(OWN).class_teacher_id).toBeNull();
    expect(world.rows('audit_logs')).toHaveLength(1);
    expect(world.rows('academic_effect_intents')).toHaveLength(1);
  });

  it.each([
    ['another person', OWN, id('6', 2)],
    ['another section', SECOND, AMINA],
  ])('refuses the same intent for %s', async (_case, sectionId, staffId) => {
    const http = await server();
    await http.put(`${BASE}/${OWN}`).send(put(AMINA));
    const reused = await http.put(`${BASE}/${sectionId}`).send(put(staffId));
    expect(reused.status).toBe(409);
    expect(sectionRow(OWN).class_teacher_id).toBe(AMINA);
    expect(sectionRow(SECOND).class_teacher_id).toBeNull();
    expect(world.rows('audit_logs')).toHaveLength(1);
  });

  it('clears once per intent and refuses it for another section', async () => {
    const http = await server();
    sectionRow(OWN).class_teacher_id = AMINA;
    await http.delete(cleared(OWN, NEXT_INTENT));
    const again = await http.delete(cleared(OWN, NEXT_INTENT));
    expect(again.body).toEqual({ section_id: OWN, teacher_staff_id: null });
    expect(world.rows('audit_logs')).toHaveLength(1);
    expect((await http.delete(cleared(SECOND, NEXT_INTENT))).status).toBe(409);
  });

  it('requires an intent to clear', async () => {
    const res = await (await server()).delete(`${BASE}/${OWN}`);
    expect(res.status).toBe(400);
    untouched();
  });
});

describe('FR-001.c the import route applies the same rules', () => {
  const send = (
    http: Awaited<ReturnType<typeof server>>,
    classSectionId: string,
    n: number,
  ) => http.post(IMPORT).send({ classSectionId, teacherId: id('5', n) });

  it('keeps its wire shape for an eligible teacher and audits', async () => {
    const res = await send(await server(), OWN, 1);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: OWN });
    expect(sectionRow(OWN).class_teacher_id).toBe(AMINA);
    expect(world.rows('audit_logs')).toHaveLength(1);
  });

  it.each(CLOSED)(
    'answers not found for %s, never an empty success',
    async (_case, sectionId) => {
      const res = await send(await server(), sectionId, 1);
      expect(res.status).toBe(404);
      untouched();
    },
  );

  it.each(INELIGIBLE)('answers not found for %s', async (_case, n) => {
    const res = await send(await server(), OWN, n);
    expect(res.status).toBe(404);
    untouched();
  });

  it("refuses school B's staff on school A's section for a two-school administrator", async () => {
    const http = await server((w) => {
      administrator()(w);
      administrator({ organization_id: SIBLING })(w);
    });
    expect((await send(http, OWN, 5)).status).toBe(404);
    untouched();
  });
});
