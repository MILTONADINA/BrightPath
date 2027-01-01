/**
 * Feature 89 FR-021.6 to FR-021.9 (J086): an offering of a published course is
 * drafted by one person and published by another, and a section mapping takes
 * effect only when a second person confirms it. Real routes and guards; only
 * the database and SupabaseGuard are replaced.
 */
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  PERSON,
  refusals,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { TimetableModule } from '../timetable/timetable.module';
import { offeringAct } from './university-offering-act.helper';
import { offeringDraftReplay } from './university-offering-replay.helper';
import { UniversityModule } from './university.module';

const id = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SECOND = id(90);
const COURSE = id(1);
const COURSE_SIBLING = id(2);
const COURSE_RETIRED = id(3);
const YEAR = id(5);
const SECTION = id(11);
const STUDENT = id(12);
const PERIOD = id(40);
const VERSION = id(31);
const DRAFT = 'tertiary.course_offering.draft';
const PUBLISH = 'tertiary.course_offering.publish';
const MAP = 'academic.timetable.manage';
const MAPPINGS = `/tertiary/offering-section-mappings/schools/${SCHOOL}`;
const DRAFTS = '/university/course-offering-drafts';

const course = (rowId: string, org: string, extra: Row = {}): Row => ({
  id: rowId,
  tenant_id: TENANT,
  code: 'BIT101',
  name: 'Networks',
  retired_at: null,
  department_id: id(8),
  academic_departments: {
    tenant_id: TENANT,
    faculties: { tenant_id: TENANT, organization_id: org },
  },
  ...extra,
});

function world(): GrantWorld {
  const w = grantWorld({
    university_courses: [
      course(COURSE, SCHOOL),
      course(COURSE_SIBLING, SIBLING),
      course(COURSE_RETIRED, SCHOOL, { retired_at: new Date() }),
    ],
    academic_years: [{ id: YEAR, tenant_id: TENANT, name: '2027' }],
    class_sections: [
      {
        id: SECTION,
        tenant_id: TENANT,
        is_active: true,
        name: 'Year 1 A',
        classes: { organization_id: SCHOOL },
        programs: null,
      },
    ],
    profiles: [PERSON, SECOND].map((p) => ({
      id: p,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
      archived_at: null,
    })),
  });
  w.grant({
    principal_id: SECOND,
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
  // Both sessions hold a live second factor; $queryRaw also answers row locks.
  w.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: id(78),
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
        faculty_id: id(9),
        organization_id: SCHOOL,
      },
    ]);
  return w;
}

const draftBody = (extra: Row = {}) => ({
  organization_id: SCHOOL,
  university_course_id: COURSE,
  academic_year_id: YEAR,
  semester: 1,
  intent_id: 'draft-1',
  ...extra,
});

describe('FR-021 offering and mapping by two people', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const call = async (
    w: GrantWorld,
    sub: string,
    method: 'get' | 'post',
    url: string,
    body?: Row,
    user: Row = {},
  ) => {
    app = await moduleOver(w, [UniversityModule, TimetableModule], {
      sub,
      sessionId: id(77),
      ...user,
    });
    const sent = request(app.getHttpServer())[method](url);
    const res = await (body ? sent.send(body) : sent);
    await app.close();
    app = undefined;
    return res;
  };
  const drafter = (w: GrantWorld) => w.named(DRAFT);
  const publisher = (w: GrantWorld) =>
    w.named(PUBLISH, { principal_id: SECOND });
  const drafted = async (w: GrantWorld) => {
    drafter(w);
    publisher(w);
    const res = await call(
      w,
      PERSON,
      'post',
      '/university/course-offerings',
      draftBody(),
    );
    expect(res.status).toBe(201);
    return res.body.id as string;
  };
  const publish = (
    w: GrantWorld,
    sub: string,
    draftId: string,
    extra: Row = {},
  ) =>
    call(w, sub, 'post', `${DRAFTS}/${draftId}/publish`, {
      organization_id: SCHOOL,
      expected_revision: 1,
      intent_id: 'publish-1',
      ...extra,
    });
  const offerings = (w: GrantWorld) => w.rows('course_offerings');

  describe.each(refusals(DRAFT))('drafting with %s', (_case, arrange) => {
    it('is refused and writes nothing', async () => {
      const w = world();
      arrange(w);
      const res = await call(
        w,
        PERSON,
        'post',
        '/university/course-offerings',
        draftBody(),
      );
      expect([403, 404]).toContain(res.status);
      expect(w.rows('course_offering_drafts')).toEqual([]);
    });
  });

  /** A draft SECOND wrote and a mapping SECOND made, both awaiting PERSON. */
  const awaiting = async () => {
    const w = world();
    w.named(DRAFT, { principal_id: SECOND });
    const res = await call(
      w,
      SECOND,
      'post',
      '/university/course-offerings',
      draftBody(),
    );
    w.rows('course_offerings').push({
      id: id(60),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      university_course_id: COURSE,
      university_courses: w.rows('university_courses')[0],
      academic_year_id: YEAR,
      academic_years: { name: '2027' },
      semester: 2,
      is_active: true,
      published_at: new Date(),
    });
    w.rows('tertiary_offering_section_mappings').push({
      id: id(62),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offering_id: id(60),
      class_section_id: SECTION,
      created_by: SECOND,
      created_at: new Date(),
      ended_at: null,
      confirmed_at: null,
    });
    return { w, draftId: res.body.id as string };
  };
  const acts = [
    [
      'publishing',
      (w: GrantWorld, draftId: string, user: Row = {}, org = SCHOOL) =>
        call(
          w,
          PERSON,
          'post',
          `${DRAFTS}/${draftId}/publish`,
          { organization_id: org, expected_revision: 1, intent_id: 'p-1' },
          user,
        ),
      (w: GrantWorld) => offerings(w).length === 1,
    ],
    [
      'confirming',
      (w: GrantWorld, _draftId: string, user: Row = {}, org = SCHOOL) =>
        call(
          w,
          PERSON,
          'post',
          `${DRAFTS}/mappings/${id(62)}/confirm`,
          { organization_id: org, intent_id: 'c-1' },
          user,
        ),
      (w: GrantWorld) =>
        !w.rows('tertiary_offering_section_mappings')[0].confirmed_at,
    ],
  ] as const;

  describe.each(acts)('%s', (_name, act, untouched) => {
    it.each(refusals(PUBLISH))('is refused with %s', async (_case, arrange) => {
      const { w, draftId } = await awaiting();
      arrange(w);
      expect([403, 404]).toContain((await act(w, draftId)).status);
      expect(untouched(w)).toBe(true);
    });

    it('is refused in a support session and without a second factor', async () => {
      const { w, draftId } = await awaiting();
      w.named(PUBLISH);
      const support = await act(w, draftId, { actorSub: id(99) });
      const live = w.db.$queryRaw;
      w.db.$queryRaw = () => Promise.resolve([]);
      const noFactor = await act(w, draftId);
      expect([support.status, noFactor.status]).toEqual([403, 403]);
      expect(untouched(w)).toBe(true);
      w.db.$queryRaw = live;
      expect((await act(w, draftId)).status).toBe(200);
      expect(untouched(w)).toBe(false);
    });

    it('stays in the school the request names for a holder at two', async () => {
      const { w, draftId } = await awaiting();
      w.named(PUBLISH);
      w.named(PUBLISH, { organization_id: SIBLING });
      expect((await act(w, draftId, {}, SIBLING)).status).toBe(404);
      expect(untouched(w)).toBe(true);
    });
  });

  it('refuses a support session and a missing second factor', async () => {
    const w = world();
    drafter(w);
    const url = '/university/course-offerings';
    const support = await call(w, PERSON, 'post', url, draftBody(), {
      actorSub: id(99),
    });
    w.db.$queryRaw = () => Promise.resolve([]);
    const noFactor = await call(w, PERSON, 'post', url, draftBody());
    expect([support.status, noFactor.status]).toEqual([403, 403]);
    expect(w.rows('course_offering_drafts')).toEqual([]);
  });

  it.each([
    ['a course of another school', COURSE_SIBLING],
    ['a retired course', COURSE_RETIRED],
  ])('refuses %s', async (_case, courseId) => {
    const w = world();
    drafter(w);
    const res = await call(
      w,
      PERSON,
      'post',
      '/university/course-offerings',
      draftBody({ university_course_id: courseId }),
    );
    expect(res.status).toBe(404);
    expect(w.rows('course_offering_drafts')).toEqual([]);
  });

  it('keeps a draft out of the offerings and stores the intent once', async () => {
    const w = world();
    const first = await drafted(w);
    const url = '/university/course-offerings';
    const again = await call(w, PERSON, 'post', url, draftBody());
    const other = await call(
      w,
      PERSON,
      'post',
      url,
      draftBody({ semester: 2 }),
    );
    expect(again.body.id).toBe(first);
    expect(other.status).toBe(409);
    expect(w.rows('course_offering_drafts')).toHaveLength(1);
    expect(offerings(w)).toEqual([]);
  });

  it('never lets an author publish, also after changing another draft', async () => {
    const w = world();
    const draftId = await drafted(w);
    w.named(PUBLISH);
    const own = await publish(w, PERSON, draftId);
    expect(own.status).toBe(403);
    w.named(DRAFT, { principal_id: SECOND });
    const changed = await call(
      w,
      SECOND,
      'post',
      '/university/course-offerings',
      draftBody({ intent_id: 'draft-2', expected_revision: 1 }),
    );
    expect(changed.body.revision).toBe(2);
    const editor = await publish(w, SECOND, draftId, { expected_revision: 2 });
    expect(editor.status).toBe(403);
    expect(offerings(w)).toEqual([]);
  });

  it('refuses a revision other than the one reviewed', async () => {
    const w = world();
    const draftId = await drafted(w);
    const res = await publish(w, SECOND, draftId, { expected_revision: 2 });
    expect(res.status).toBe(409);
    expect(offerings(w)).toEqual([]);
  });

  it('writes nothing when the grant ends while the request waits', async () => {
    const w = world();
    const draftId = await drafted(w);
    const held = w.rows('access_grants').at(-1) as Row;
    w.db.$executeRaw = () => {
      w.revoke(held);
      return Promise.resolve(1);
    };
    const res = await publish(w, SECOND, draftId);
    expect(res.status).toBe(403);
    expect(offerings(w)).toEqual([]);
  });

  it('reads the second factor again behind the lock and leaves the request id free', async () => {
    const w = world();
    const draftId = await drafted(w);
    const live = w.db.$queryRaw;
    w.db.$executeRaw = () => {
      w.db.$queryRaw = () => Promise.resolve([]);
      return Promise.resolve(1);
    };
    expect((await publish(w, SECOND, draftId)).status).toBe(403);
    expect(offerings(w)).toEqual([]);
    w.db.$executeRaw = () => Promise.resolve(1);
    w.db.$queryRaw = live;
    expect((await publish(w, SECOND, draftId)).status).toBe(200);
  });

  it('says a refusal before the first write changed nothing', async () => {
    const w = world();
    const work = jest.fn();
    await expect(
      offeringAct(
        w.db as unknown as PrismaService,
        { tenantId: TENANT, userId: PERSON, sessionId: id(77) },
        {
          name: 'draft',
          duty: 'tertiary.course_offering.draft',
          organizationId: SCHOOL,
          intentId: 'none',
          content: [],
        },
        work,
      ),
    ).rejects.toMatchObject({ status: 403, provenNoEffect: true });
    expect(work).not.toHaveBeenCalled();
  });

  it('answers a stored draft only where the school is still held', async () => {
    const w = world();
    const draftId = await drafted(w);
    const replay = (organizationIds: string[], named?: string) =>
      offeringDraftReplay(
        w.db as unknown as PrismaService,
        TENANT,
        { id: draftId },
        {
          user: { sub: PERSON, tenant_id: TENANT },
          organizationScope: { tenantWide: false, organizationIds },
          body: { organization_id: named },
        } as unknown as Request,
      );
    await expect(replay([SCHOOL])).resolves.toMatchObject({ id: draftId });
    await expect(replay([SIBLING])).rejects.toMatchObject({ status: 404 });
    await expect(replay([SCHOOL, SIBLING], SIBLING)).rejects.toMatchObject({
      status: 404,
    });
  });

  it('gives a stored offering its course only by a draft that another person publishes', async () => {
    const w = world();
    w.rows('course_offerings').push({
      id: id(60),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: id(61),
      university_course_id: null,
      academic_year_id: YEAR,
      semester: 1,
      is_active: true,
    });
    drafter(w);
    publisher(w);
    const res = await call(
      w,
      PERSON,
      'post',
      '/university/course-offerings',
      draftBody({ target_offering_id: id(60) }),
    );
    expect(res.status).toBe(201);
    expect(offerings(w)[0].university_course_id).toBeNull();
    expect((await publish(w, SECOND, res.body.id as string)).status).toBe(200);
    expect(offerings(w)).toHaveLength(1);
    expect(offerings(w)[0]).toMatchObject({
      university_course_id: COURSE,
      published_by: SECOND,
    });
  });

  it('AC1 publishes, maps, confirms and shows the learner the section', async () => {
    const w = world();
    const draftId = await drafted(w);
    const published = await publish(w, SECOND, draftId);
    expect(published.status).toBe(200);
    expect(offerings(w)).toHaveLength(1);
    const offering = offerings(w)[0];
    expect(offering).toMatchObject({
      organization_id: SCHOOL,
      university_course_id: COURSE,
      published_by: SECOND,
    });
    // The in-memory client joins nothing: give the row its relations.
    Object.assign(offering, {
      university_courses: w.rows('university_courses')[0],
      academic_years: { name: '2027' },
    });

    w.rows('students').push({
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    w.rows('tertiary_course_enrolments').push({
      id: id(13),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      offering_id: offering.id,
    });
    w.rows('timetable_policy_versions').push({
      id: id(14),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      allocation_model: 'personal_registration',
      version: 1,
    });
    w.rows('timetable_publication_pointer').push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      period_id: PERIOD,
      version_id: VERSION,
    });
    w.rows('timetable_versions').push({
      id: VERSION,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      state: 'published',
      version_no: 1,
      school_timezone: 'Africa/Nairobi',
      published_at: new Date(),
      policy_versions: {
        policy_version_id: id(14),
        allocation_model: 'personal_registration',
      },
    });
    w.rows('timetable_version_slots').push({
      id: id(15),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_id: VERSION,
      slot_no: 1,
      offering_version_id: offering.id,
      class_section_id: SECTION,
      cohort_ids: [],
      local_day: 1,
      local_start: new Date('1970-01-01T08:00:00Z'),
      local_end: new Date('1970-01-01T09:00:00Z'),
      local_date_from: new Date('2027-01-04'),
      local_date_to: new Date('2027-04-01'),
    });
    w.named('timetable.view');
    const timetable = () =>
      call(
        w,
        PERSON,
        'get',
        `/timetables/student/${STUDENT}/projection?period_id=${PERIOD}`,
      );

    w.named(MAP);
    const mapped = await call(w, PERSON, 'post', MAPPINGS, {
      offering_id: offering.id,
      class_section_id: SECTION,
      intent_id: 'map-1',
    });
    expect(mapped.status).toBe(201);
    const pending = await timetable();
    expect(pending.body.section_notice).toBe('No section is mapped yet.');
    expect(pending.body.slots).toEqual([]);

    const confirm = (sub: string, intent_id: string) =>
      call(w, sub, 'post', `${DRAFTS}/mappings/${mapped.body.id}/confirm`, {
        organization_id: SCHOOL,
        intent_id,
      });
    w.named(PUBLISH);
    expect((await confirm(PERSON, 'confirm-own')).status).toBe(403);
    const confirmed = await confirm(SECOND, 'confirm-1');
    expect(confirmed.status).toBe(200);
    expect(confirmed.body.confirmed_at).toEqual(expect.any(String));

    const shown = await timetable();
    expect(shown.status).toBe(200);
    expect(shown.body.section_notice).toBeUndefined();
    expect(shown.body.slots).toHaveLength(1);
  });
});
