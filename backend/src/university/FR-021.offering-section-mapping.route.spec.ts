/**
 * Feature 89 FR-021 (J086): the offering to class-section mapping, through the
 * real routes and the real guard. Only SupabaseGuard is replaced, to say who is
 * signed in; admission comes from stored named grants alone.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { UniversityModule } from './university.module';

const CAPABILITY = 'academic.timetable.manage';
const SESSION = { sessionId: '40000000-0000-4000-8000-000000000077' };
// SCHOOL is declared by the shared world; every route names it in the path.
const BASE = `/tertiary/offering-section-mappings/schools/${SCHOOL}`;
const id = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const OFFERING = id(1);
const OFFERING_SIBLING = id(2);
const OFFERING_RETIRED = id(3);
const OFFERING_FOREIGN = id(4);
const SECTION = id(11);
const SECTION_BY_PROGRAMME = id(12);
const SECTION_SIBLING = id(13);
const SECTION_FOREIGN = id(14);
const MAPPING = id(21);

const offering = (rowId: string, extra: Row = {}): Row => ({
  id: rowId,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  is_active: true,
  semester: 1,
  published_at: new Date('2026-12-01T00:00:00Z'),
  courses: { course_code: 'BIT101', course_name: 'Networks' },
  academic_years: { name: '2026/2027' },
  ...extra,
});

const section = (rowId: string, extra: Row = {}): Row => ({
  id: rowId,
  tenant_id: TENANT,
  is_active: true,
  name: `Section ${rowId.slice(-2)}`,
  classes: { organization_id: SCHOOL },
  programs: null,
  ...extra,
});

const mapping = (extra: Row = {}): Row => ({
  id: MAPPING,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  offering_id: OFFERING,
  class_section_id: SECTION,
  created_by: id(90),
  created_at: new Date('2026-12-01T00:00:00Z'),
  intent_id: 'seed-intent',
  ended_by: null,
  ended_at: null,
  end_intent_id: null,
  ...extra,
});

function world(mappings: Row[] = []): GrantWorld {
  const w = grantWorld({
    course_offerings: [
      offering(OFFERING),
      offering(OFFERING_SIBLING, { organization_id: SIBLING }),
      offering(OFFERING_RETIRED, { is_active: false }),
      offering(OFFERING_FOREIGN, { tenant_id: OTHER_TENANT }),
    ],
    class_sections: [
      section(SECTION),
      section(SECTION_BY_PROGRAMME, {
        classes: null,
        programs: { organization_id: SCHOOL },
      }),
      section(SECTION_SIBLING, { classes: { organization_id: SIBLING } }),
      section(SECTION_FOREIGN, { tenant_id: OTHER_TENANT }),
    ],
    tertiary_offering_section_mappings: mappings,
  });
  // The named grant needs a second factor: the provider session holds one.
  w.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: id(78),
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
      },
    ]);
  return w;
}

type Method = 'get' | 'post';
const ROUTES: [string, Method, string, Row | undefined, number][] = [
  ['list', 'get', `${BASE}`, undefined, 200],
  ['offering picker', 'get', `${BASE}/offerings`, undefined, 200],
  ['section picker', 'get', `${BASE}/class-sections`, undefined, 200],
  [
    'create',
    'post',
    BASE,
    {
      offering_id: OFFERING,
      class_section_id: SECTION_BY_PROGRAMME,
      intent_id: 'create-1',
    },
    201,
  ],
  ['end', 'post', `${BASE}/${MAPPING}/end`, { intent_id: 'end-1' }, 200],
];

describe('FR-021 offering to class-section mapping routes', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const call = async (
    w: GrantWorld,
    method: Method,
    url: string,
    body?: Row,
    user: Row = {},
  ) => {
    app = await moduleOver(w, [UniversityModule], { ...SESSION, ...user });
    const sent = request(app.getHttpServer())[method](url);
    const res = await (body ? sent.send(body) : sent);
    await app.close();
    app = undefined;
    return res;
  };

  describe.each(ROUTES)('%s', (_name, method, url, body, ok) => {
    it('refuses a holder without a second factor and writes nothing', async () => {
      const w = world([mapping()]);
      w.named(CAPABILITY);
      w.db.$queryRaw = () => Promise.resolve([]);
      const before = JSON.stringify(w.tables);
      const res = await call(w, method, url, body);
      expect(res.status).toBe(403);
      expect(JSON.stringify(w.tables)).toBe(before);
    });

    it('admits a stored named grant holder of the school', async () => {
      const w = world([mapping()]);
      w.named(CAPABILITY);
      const res = await call(w, method, url, body);
      expect(res.status).toBe(ok);
    });

    it.each(refusals(CAPABILITY))('refuses %s', async (_case, arrange) => {
      const w = world([mapping()]);
      arrange(w);
      const res = await call(w, method, url, body);
      expect([403, 404]).toContain(res.status);
      expect(w.rows('tertiary_offering_section_mappings')).toEqual([mapping()]);
    });

    it('refuses a support session even when the person holds it', async () => {
      const w = world([mapping()]);
      w.named(CAPABILITY);
      const res = await call(w, method, url, body, { actorSub: id(99) });
      expect(res.status).toBe(403);
      expect(w.rows('tertiary_offering_section_mappings')).toEqual([mapping()]);
    });
  });

  it.each(['TERTIARY_OFFERING_CREATE', 'timetable.draft'])(
    'FR-022-AC3 a grant of %s does not reach the mapping',
    async (other) => {
      const w = world([mapping()]);
      w.named(other);
      const res = await call(w, 'get', BASE);
      expect(res.status).toBe(403);
    },
  );

  const holder = (mappings: Row[] = []) => {
    const w = world(mappings);
    w.named(CAPABILITY);
    return w;
  };
  const create = (
    w: GrantWorld,
    offering_id: string,
    sectionId: string,
    intent_id = 'create-1',
  ) =>
    call(w, 'post', BASE, {
      offering_id,
      class_section_id: sectionId,
      intent_id,
    });
  it('answers not found for a school the holder does not hold', async () => {
    const w = holder();
    const url = `/tertiary/offering-section-mappings/schools/${SIBLING}`;
    const res = await call(w, 'get', url);
    expect(res.status).toBe(404);
  });

  const stored = (w: GrantWorld) =>
    w.rows('tertiary_offering_section_mappings');

  it('stores the pair once, with its author, and audits it', async () => {
    const w = holder();
    const first = await create(w, OFFERING, SECTION);
    const again = await create(w, OFFERING, SECTION);
    expect(first.status).toBe(201);
    expect(again.body.id).toBe(first.body.id);
    expect(stored(w)).toHaveLength(1);
    expect(stored(w)[0]).toMatchObject({
      tenant_id: TENANT,
      offering_id: OFFERING,
      class_section_id: SECTION,
    });
    expect(w.rows('audit_logs')).toHaveLength(1);
  });

  it('refuses a second intent for a pair in force, and an intent reused', async () => {
    const w = holder();
    await create(w, OFFERING, SECTION);
    const second = await create(w, OFFERING, SECTION, 'create-2');
    const reused = await create(w, OFFERING, SECTION_BY_PROGRAMME);
    expect([second.status, reused.status]).toEqual([409, 409]);
    expect(stored(w)).toHaveLength(1);
  });

  it.each([
    ['an offering of a sibling school', OFFERING_SIBLING, SECTION],
    ['a retired offering', OFFERING_RETIRED, SECTION],
    ['an offering of another tenant', OFFERING_FOREIGN, SECTION],
    ['a class section of a sibling school', OFFERING, SECTION_SIBLING],
    ['a class section of another tenant', OFFERING, SECTION_FOREIGN],
  ])('answers not found for %s', async (_case, offeringId, sectionId) => {
    const w = holder();
    const res = await create(w, offeringId, sectionId);
    expect(res.status).toBe(404);
    expect(stored(w)).toEqual([]);
  });

  it('ends a mapping once and keeps the row', async () => {
    const w = holder([mapping()]);
    const url = `${BASE}/${MAPPING}/end`;
    const body = { intent_id: 'end-1' };
    const first = await call(w, 'post', url, body);
    const again = await call(w, 'post', url, body);
    expect(first.body.ended_at).toEqual(expect.any(String));
    expect(again.body.ended_at).toBe(first.body.ended_at);
    expect(stored(w)).toHaveLength(1);
    expect(w.rows('audit_logs')).toHaveLength(1);
  });

  it('does not end a mapping of a sibling school', async () => {
    const w = holder([mapping({ organization_id: SIBLING })]);
    const res = await call(w, 'post', `${BASE}/${MAPPING}/end`, {
      intent_id: 'end-1',
    });
    expect(res.status).toBe(404);
    expect(stored(w)[0].ended_at).toBeNull();
  });

  it('lists only the mappings in force, by name, a page at a time', async () => {
    const w = holder([
      mapping(),
      mapping({
        id: id(22),
        class_section_id: SECTION_BY_PROGRAMME,
      }),
      mapping({ id: id(23), ended_at: new Date(), ended_by: id(90) }),
      mapping({ id: id(24), organization_id: SIBLING }),
    ]);
    const first = await call(w, 'get', `${BASE}?limit=1`);
    expect(first.body).toEqual({
      items: [
        {
          id: MAPPING,
          offering_id: OFFERING,
          offering_label: 'BIT101 Networks, 2026/2027, semester 1',
          class_section_id: SECTION,
          class_section_name: 'Section 11',
          created_at: '2026-12-01T00:00:00.000Z',
          ended_at: null,
          confirmed_at: null,
        },
      ],
      next_cursor: MAPPING,
      pagination: 'LIVE_KEYSET',
    });
    const rest = await call(w, 'get', `${BASE}?cursor=${MAPPING}`);
    expect(rest.body.items.map((row: Row) => row.id)).toEqual([id(22)]);
    expect(rest.body.next_cursor).toBeNull();
  });

  it('offers only active offerings and class sections of the school', async () => {
    const w = holder();
    const offerings = await call(w, 'get', `${BASE}/offerings`);
    const sections = await call(w, 'get', `${BASE}/class-sections`);
    expect(offerings.body.items.map((row: Row) => row.id)).toEqual([OFFERING]);
    expect(sections.body.items.map((row: Row) => row.id)).toEqual([
      SECTION,
      SECTION_BY_PROGRAMME,
    ]);
  });
});
