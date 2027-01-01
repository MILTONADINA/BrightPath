/**
 * Feature 96 FR-013 round 3: each finding of the check of 9a1d3ef275, over
 * HTTP with the replay interceptor mounted.
 */
import { randomUUID } from 'node:crypto';
import { approverOperation } from '../approver-grants/approver-families';
import {
  seedCohort,
  seedSchool,
  seedStudent,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';
import {
  startLinkWorld,
  type LinkWorld,
} from './section-link-http.spec-helper';

const DAY = 86_400_000;

describe('BP-ENROLMENT-CREATE-001 FR-013 round 3: seats, authority and replay', () => {
  let w: LinkWorld;

  beforeAll(async () => {
    w = await startLinkWorld();
  }, 600_000);
  afterAll(() => w.stop());

  const base = (s: SeededSchool) =>
    `/enrolment/schools/${s.schoolId}/cohort-section-links`;
  const code = (res: { body: { error?: { code?: string } } }) =>
    res.body.error?.code;

  /** A school with a drafting admin, a named approver and an open cohort. */
  async function scene(capacity: number | null = null) {
    const s = await seedSchool(w.prisma, w.tenantId);
    await w.prisma.schools.updateMany({
      where: { tenant_id: w.tenantId, organization_id: s.schoolId },
      data: { level: 'primary' },
    });
    await w.prisma.academic_years.update({
      where: { id: s.yearId },
      data: { end_date: new Date(Date.now() + 365 * DAY) },
    });
    await w.prisma.class_sections.update({
      where: { id: s.sectionId },
      data: { capacity },
    });
    const admin = await w.admin(s.schoolId);
    const approver = await w.approver(s.schoolId);
    const cohort = await seedCohort(w.prisma, s);
    return { s, admin, approver, cohort };
  }
  type Scene = Awaited<ReturnType<typeof scene>>;

  const draftLink = async (x: Scene, cohort = x.cohort, by = x.admin) =>
    (
      await w
        .post(
          base(x.s),
          { cohort_version_id: cohort, class_section_id: x.s.sectionId },
          by,
        )
        .expect(201)
    ).body as { id: string; version_no: number };

  const publish = (
    x: Scene,
    linkId: string,
    by = x.approver,
    intent?: string,
  ) => w.post(`${base(x.s)}/${linkId}/publication`, {}, by, intent);

  const end = (x: Scene, linkId: string, by = x.approver, intent?: string) =>
    w.post(
      `${base(x.s)}/${linkId}/end`,
      { reason: 'Wrong section' },
      by,
      intent,
    );

  /** A published prerequisite policy, then one learner ready to be placed. */
  async function prepare(x: Scene, existing?: string) {
    const cohort = x.cohort;
    const scope = { organization_id: x.s.schoolId };
    const policies = '/enrolment-prerequisite-policies';
    const has = await w.prisma.enrolment_prerequisite_policy_versions.count({
      where: { tenant_id: w.tenantId, organization_id: x.s.schoolId },
    });
    if (!has) {
      const policy = await w
        .post(
          policies,
          { ...scope, prerequisite_kinds: ['EXISTING_LEARNER'] },
          x.admin,
        )
        .expect(201);
      await w
        .post(`${policies}/${policy.body.id}/publish`, scope, x.admin)
        .expect(201);
    }
    const learner_id = existing ?? (await seedStudent(w.prisma, x.s));
    const record = await w
      .post(
        '/enrolment-prerequisites',
        { ...scope, learner_id, prerequisite_kind: 'EXISTING_LEARNER' },
        x.admin,
      )
      .expect(201);
    return {
      ...scope,
      learner_id,
      cohort_version_id: cohort,
      effective_from: '2026-01-19',
      prerequisite_record_id: record.body.id as string,
    };
  }

  const place = (x: Scene, body: object, intent?: string, by = x.admin) =>
    w.post('/enrolment-memberships', body, by, intent);

  async function legacyRow(x: Scene) {
    const student_id = await seedStudent(w.prisma, x.s);
    await w.prisma.student_enrollments.create({
      data: {
        tenant_id: w.tenantId,
        student_id,
        academic_year_id: x.s.yearId,
        class_section_id: x.s.sectionId,
        grade_level_id: x.s.gradeLevelId,
        enrollment_date: new Date('2026-01-10T00:00:00Z'),
        status: 'enrolled',
      },
    });
    return student_id;
  }

  const memberships = (x: Scene) =>
    w.prisma.enrolment_memberships.count({
      where: { tenant_id: w.tenantId, organization_id: x.s.schoolId },
    });
  const links = (x: Scene) =>
    w.prisma.cohort_section_link_versions.count({
      where: { tenant_id: w.tenantId, organization_id: x.s.schoolId },
    });

  it('AC1 a legacy row and a membership fill a section of two; the same request works after a withdrawal', async () => {
    const x = await scene(2);
    const link = await draftLink(x);
    await publish(x, link.id).expect(201);
    await legacyRow(x);
    const first = await place(x, await prepare(x)).expect(201);
    const next = await prepare(x);
    const intent = randomUUID();
    const refused = await place(x, next, intent).expect(409);
    expect(code(refused)).toBe('ENROLMENT_SECTION_FULL');
    await expect(memberships(x)).resolves.toBe(1);
    await w
      .post(
        `/enrollments/${first.body.id}/withdraw`,
        { effective_at: '2026-03-01T06:00:00Z', reason_code: 'VOLUNTARY' },
        x.admin,
      )
      .expect(200);
    const placed = await place(x, next, intent).expect(201);
    const replay = await place(x, next, intent).expect(201);
    expect(replay.body.id).toBe(placed.body.id);
    await expect(memberships(x)).resolves.toBe(2);
  });

  it('AC1 publishing a link that would overfill its section is refused, and works once a seat is free', async () => {
    const x = await scene(1);
    const seated = await legacyRow(x);
    await place(x, await prepare(x)).expect(201);
    const link = await draftLink(x);
    const intent = randomUUID();
    const refused = await publish(x, link.id, x.approver, intent).expect(409);
    expect(code(refused)).toBe('ENROLMENT_SECTION_FULL');
    await w.prisma.student_enrollments.updateMany({
      where: { tenant_id: w.tenantId, student_id: seated },
      data: { status: 'withdrawn' },
    });
    await publish(x, link.id, x.approver, intent).expect(201);
  });

  it('a learner who holds a legacy row and a membership takes one seat', async () => {
    const x = await scene(1);
    const learner = await legacyRow(x);
    await place(x, await prepare(x, learner)).expect(201);
    const link = await draftLink(x);
    await publish(x, link.id).expect(201);
  });

  it('a revoked approver reads no stored publication or end', async () => {
    const x = await scene();
    const approver = await w.person();
    await w.grant(approver, x.s.schoolId, 'teacher', [
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    const nomination = await w.grant(approver, x.s.schoolId, null, [
      approverOperation('cohort_section_link'),
    ]);
    const link = await draftLink(x);
    const [published, ended] = [randomUUID(), randomUUID()];
    await publish(x, link.id, approver, published).expect(201);
    await end(x, link.id, approver, ended).expect(201);
    await publish(x, link.id, approver, published).expect(201);
    await w.revoke(nomination, x.s.schoolId);
    for (const res of [
      await publish(x, link.id, approver, published),
      await end(x, link.id, approver, ended),
    ]) {
      expect(res.status).toBe(403);
      expect(code(res)).toBe('ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED');
      expect(JSON.stringify(res.body)).not.toContain('Wrong section');
    }
  });

  it('a named approver needs the second factor, also for a stored answer', async () => {
    const x = await scene();
    const approver = await w.approver(x.s.schoolId, false);
    const link = await draftLink(x);
    const [published, ended] = [randomUUID(), randomUUID()];
    const refused = await publish(x, link.id, approver, published).expect(403);
    expect(code(refused)).toBe('SECURITY.STEP_UP.REQUIRED');
    await w.elevate(approver);
    await publish(x, link.id, approver, published).expect(201);
    await w.dropFactor(approver);
    await publish(x, link.id, approver, published).expect(403);
    await end(x, link.id, approver, ended).expect(403);
    await w.elevate(approver);
    await end(x, link.id, approver, ended).expect(201);
    await w.dropFactor(approver);
    await end(x, link.id, approver, ended).expect(403);
  });

  it('an unnamed person who is named later ends with the same intent', async () => {
    const x = await scene();
    const later = await w.person();
    await w.grant(later, x.s.schoolId, 'teacher', ['BP-ATTENDANCE-COMMIT-001']);
    const link = await draftLink(x);
    await publish(x, link.id).expect(201);
    const intent = randomUUID();
    await end(x, link.id, later, intent).expect(403);
    await w.grant(later, x.s.schoolId, null, [
      approverOperation('cohort_section_link'),
    ]);
    await end(x, link.id, later, intent).expect(201);
  });

  it('an end refused because the link is not published yet works once it is', async () => {
    const x = await scene();
    const link = await draftLink(x);
    const intent = randomUUID();
    const early = await end(x, link.id, x.approver, intent).expect(409);
    expect(code(early)).toBe('ENROLMENT_SECTION_LINK_NOT_PUBLISHED');
    await publish(x, link.id).expect(201);
    await end(x, link.id, x.approver, intent).expect(201);
  });

  /** Runs `change` after the guards, just before the next transaction. */
  function beforeTransaction(change: () => Promise<unknown>) {
    const target = w.prisma as unknown as Record<string, unknown>;
    const real = (target.$transaction as (...a: unknown[]) => unknown).bind(
      w.prisma,
    );
    const own = Object.getOwnPropertyDescriptor(target, '$transaction');
    target.$transaction = async (...args: unknown[]) => {
      if (own) Object.defineProperty(target, '$transaction', own);
      else delete target.$transaction;
      await change();
      return real(...args);
    };
  }

  it('a draft or placement whose grant or factor ends before the write stores nothing', async () => {
    for (const lose of ['grant', 'factor'] as const) {
      const x = await scene();
      const holder = await w.person();
      const held = await w.grant(holder, x.s.schoolId, 'school_administrator', [
        'BP-ENROLMENT-CREATE-001',
      ]);
      const body = await prepare(x);
      const drop = () =>
        lose === 'grant' ? w.revoke(held, x.s.schoolId) : w.dropFactor(holder);
      const draftBody = {
        cohort_version_id: x.cohort,
        class_section_id: x.s.sectionId,
      };
      const draftIntent = randomUUID();
      beforeTransaction(drop);
      await w.post(base(x.s), draftBody, holder, draftIntent).expect(403);
      await expect(links(x)).resolves.toBe(0);
      const placeIntent = randomUUID();
      if (lose === 'factor') await w.elevate(holder);
      beforeTransaction(drop);
      await place(x, body, placeIntent, holder).expect(403);
      await expect(memberships(x)).resolves.toBe(0);
      if (lose === 'factor') {
        await w.elevate(holder);
        await w.post(base(x.s), draftBody, holder, draftIntent).expect(201);
        await place(x, body, placeIntent, holder).expect(201);
      }
    }
  });

  it('a publication whose factor ends before the write stores nothing and frees the request', async () => {
    const x = await scene();
    const link = await draftLink(x);
    const intent = randomUUID();
    beforeTransaction(() => w.dropFactor(x.approver));
    const refused = await publish(x, link.id, x.approver, intent).expect(403);
    expect(code(refused)).toBe('SECURITY.STEP_UP.REQUIRED');
    await w.elevate(x.approver);
    await publish(x, link.id, x.approver, intent).expect(201);
  });

  it('only the newest draft is published, and the list offers no older one', async () => {
    const x = await scene();
    const other = await w.admin(x.s.schoolId);
    const older = await draftLink(x);
    const newer = await draftLink(x, x.cohort, other);
    expect(newer.version_no).toBeGreaterThan(older.version_no);
    const offered = async () =>
      (
        (await w.get(base(x.s), x.admin).expect(200)).body.data as {
          id: string;
          publishable: boolean;
        }[]
      )
        .filter((row) => row.publishable)
        .map((row) => row.id);
    await expect(offered()).resolves.toEqual([newer.id]);
    await publish(x, newer.id).expect(201);
    const stale = await publish(x, older.id).expect(409);
    expect(code(stale)).toBe('ENROLMENT_SECTION_LINK_SUPERSEDED');
    await expect(offered()).resolves.toEqual([]);
    // A repeated draft by the older drafter is a new, publishable version.
    const again = await draftLink(x);
    expect(again.id).not.toBe(older.id);
    await expect(offered()).resolves.toEqual([again.id]);
  });

  it('the list names an ender only while the school may read them', async () => {
    const x = await scene();
    const link = await draftLink(x);
    await publish(x, link.id).expect(201);
    await end(x, link.id).expect(201);
    await w.prisma.profiles.update({
      where: { id: x.approver },
      data: { full_name: 'Head Teacher' },
    });
    const name = async () =>
      (await w.get(base(x.s), x.admin).expect(200)).body.data[0].ended_by_name;
    await expect(name()).resolves.toBe('Head Teacher');
    const roles = await w.prisma.access_grants.findMany({
      where: {
        tenant_id: w.tenantId,
        principal_id: x.approver,
        role: { not: null },
      },
      select: { id: true },
    });
    for (const grant of roles) await w.revoke(grant.id, x.s.schoolId);
    await w.prisma.profiles.update({
      where: { id: x.approver },
      data: { full_name: 'Name At Another School' },
    });
    await expect(name()).resolves.toBeNull();
  });

  it('one intent holds one act, person and content, also under a new header key', async () => {
    const x = await scene();
    const intent = randomUUID();
    const body = {
      cohort_version_id: x.cohort,
      class_section_id: x.s.sectionId,
    };
    const first = await w.post(base(x.s), body, x.admin, intent).expect(201);
    const again = await w
      .post(base(x.s), body, x.admin, intent, randomUUID())
      .expect(201);
    expect(again.body.id).toBe(first.body.id);
    const other = await seedCohort(w.prisma, x.s);
    const changed = await w
      .post(
        base(x.s),
        { ...body, cohort_version_id: other },
        x.admin,
        intent,
        randomUUID(),
      )
      .expect(409);
    expect(code(changed)).toBe('ENROLMENT_INTENT_REUSED');
    const publication = `${base(x.s)}/${first.body.id}/publication`;
    const reused = await w
      .post(publication, {}, x.approver, intent, randomUUID())
      .expect(409);
    expect(code(reused)).toBe('ENROLMENT_INTENT_REUSED');
    const ending = randomUUID();
    await publish(x, first.body.id).expect(201);
    const stop = (reason: string) =>
      w.post(
        `${base(x.s)}/${first.body.id}/end`,
        { reason },
        x.approver,
        ending,
        randomUUID(),
      );
    await stop('Wrong section').expect(201);
    await stop('Wrong section').expect(201);
    expect(code(await stop('Another reason').expect(409))).toBe(
      'ENROLMENT_INTENT_REUSED',
    );
  });
});
