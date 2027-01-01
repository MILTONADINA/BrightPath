import { randomUUID } from 'node:crypto';
import {
  BASE,
  ruleWorld,
  type RuleWorld,
} from './tertiary-rules-world.spec-helper';

const RULES = 'tertiary_attendance_policy_rules';
const PROGRAMME_DRAFTS = `${BASE}/programme-drafts`;
const ENGAGEMENT_DRAFTS = `${BASE}/engagement-drafts`;
const publication = (id: string) => `${BASE}/drafts/${id}/publication`;

describe('J148 and J149 rule lifecycle over the real routes', () => {
  let w: RuleWorld;
  beforeEach(async () => (w = await ruleWorld()));
  afterEach(() => w.app.close());

  const draft = async (path = PROGRAMME_DRAFTS, body?: object) =>
    (
      await w
        .post('drafter', path, (body ?? w.programmeBody()) as never)
        .expect(201)
    ).body as { id: string; version_no: number; status: string };
  const publish = async (row: { id: string; version_no: number }) =>
    (
      await w
        .post('publisher', publication(row.id), w.publishBody(row.version_no))
        .expect(201)
    ).body as { status: string; approved_by: string };

  function capability(who: string, name: string) {
    w.data.tertiary_attendance_capability_grants.push({
      id: randomUUID(),
      tenant_id: w.ids.tenant,
      organization_id: w.ids.school,
      user_id: w.people.get(who)!.id,
      capability: name,
      revoked_at: null,
      expires_at: null,
    });
  }
  const mark = (status: string, n: number) => ({
    status,
    n,
    commits: 1,
    last_commit: null,
    corrections: 0,
    last_correction: null,
  });

  it('a programme rule is drafted by one, published by another, applied, and stays on the decision', async () => {
    const listed = await w.get('drafter', `${BASE}/programmes`).expect(200);
    expect(listed.body.data).toEqual([
      { id: w.programme, name: 'Nursing', code: 'Nursing' },
    ]);
    const v1 = await draft();
    const pending = await w
      .get('publisher', `${BASE}/versions`, { kind: 'ELIGIBILITY' })
      .expect(200);
    expect(pending.body.data).toEqual([
      expect.objectContaining({
        id: v1.id,
        status: 'DRAFT',
        can_publish: true,
      }),
    ]);
    const own = await w
      .get('drafter', `${BASE}/versions`, { kind: 'ELIGIBILITY' })
      .expect(200);
    expect(own.body.data[0].can_publish).toBe(false);
    expect((await publish(v1)).status).toBe('APPROVED');

    // The place that uses the rule: the existing eligibility decision route.
    capability('evaluator', 'tertiary.attendance.projection.read');
    capability('evaluator', 'tertiary.attendance.eligibility.decide');
    w.setMarks([
      mark('present', 6),
      mark('late', 1),
      mark('excused', 2),
      mark('absent', 1),
    ]);
    const decide = async (ruleId: string, examRef = randomUUID()) => {
      const projection = await w
        .get('evaluator', '/tertiary/attendance/projections', {
          learner_id: w.learner,
          cohort_id: w.cohort,
          organization_id: undefined,
        })
        .expect(200);
      return w.post('evaluator', '/tertiary/attendance/eligibility-decisions', {
        intent_id: randomUUID(),
        learner_id: w.learner,
        cohort_id: w.cohort,
        exam_ref: examRef,
        exam_version: 1,
        rule_id: ruleId,
        projection_version: projection.body.projection_version,
        base_version: 0,
        state: 'ELIGIBLE',
        kind: 'DECISION',
        reason: 'Reviewed by hand',
      });
    };
    const first = await decide(v1.id);
    expect(first.status).toBe(201);
    // Excused marks are left out: 7 counted of 8.
    expect(first.body).toMatchObject({
      rule_id: v1.id,
      numerator: 7,
      denominator: 8,
    });

    const v2 = await draft(
      PROGRAMME_DRAFTS,
      w.programmeBody({ excused_treatment: 'ATTENDED' }),
    );
    expect(v2.version_no).toBe(2);
    await publish(v2);
    const stored = w.data.attendance_eligibility_decisions[0];
    expect(stored).toMatchObject({
      rule_id: v1.id,
      numerator: 7,
      denominator: 8,
    });
    const closed = w.data[RULES].find((row) => row.id === v1.id)!;
    expect(closed.effective_to).not.toBeNull();
    expect((await decide(v1.id)).status).not.toBe(201);
    const second = await decide(v2.id);
    expect(second.status).toBe(201);
    expect(second.body).toMatchObject({ numerator: 9, denominator: 10 });
    expect(w.data.audit_logs.map((row) => row.action)).toEqual(
      expect.arrayContaining([
        'tertiary.attendance_rule.draft',
        'tertiary.attendance_rule.publish',
      ]),
    );
  });

  it('an engagement definition is published by two people and the reader shows school figures only', async () => {
    const model = await draft(ENGAGEMENT_DRAFTS, w.engagementBody());
    const figures = () =>
      w.get('publisher', `${BASE}/engagement`, { model_rule_id: model.id });
    expect((await figures().expect(200)).body.model).toBeNull();
    await publish(model);
    const empty = await figures().expect(200);
    expect(empty.body).toMatchObject({
      model: { purpose: 'Course support planning' },
      data: [],
    });
    const row = (
      organization_id: string,
      cohort_key: string,
      size: number,
    ) => ({
      id: randomUUID(),
      tenant_id: w.ids.tenant,
      organization_id,
      model_rule_id: model.id,
      cohort_key,
      cohort_size: size,
      source_complete: true,
      indicator: {
        measured: true,
        sessions: 3,
        learners: [{ name: 'Secret learner', rank: 1 }],
      },
      interpretation: 'A prompt for a conversation, never a verdict',
      contestation_state: 'NONE',
      created_at: new Date(),
    });
    w.data.engagement_indicators.push(
      row(w.ids.school, 'course-a', 12),
      row(w.ids.school, 'course-small', 3),
      row(w.ids.sibling, 'course-other', 40),
    );
    const read = await figures().expect(200);
    const text = JSON.stringify(read.body);
    expect(text).not.toContain('Secret learner');
    expect(text).not.toContain('rank');
    expect(text).not.toContain('course-other');
    expect(
      read.body.data.map((d: { cohort_key: string; published: boolean }) => [
        d.cohort_key,
        d.published,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['course-a', true],
        ['course-small', false],
      ]),
    );
    await w
      .get('none', `${BASE}/engagement`, { model_rule_id: model.id })
      .expect(403);
  });

  const REFUSED = ['none', 'label', 'sibling', 'other', 'support', 'nostepup'];

  it.each([
    ['programme rule', PROGRAMME_DRAFTS, (x: RuleWorld) => x.programmeBody()],
    ['definition', ENGAGEMENT_DRAFTS, (x: RuleWorld) => x.engagementBody()],
  ])('refuses every other caller the %s draft', async (_name, path, body) => {
    for (const who of REFUSED) await w.post(who, path, body(w)).expect(403);
    const stepUp = await w.post('nostepup', path, body(w)).expect(403);
    expect(JSON.stringify(stepUp.body)).toContain('SECURITY.STEP_UP.REQUIRED');
    expect(w.data[RULES]).toHaveLength(0);
  });

  it('refuses every other caller, and the author, the publication', async () => {
    const row = await draft();
    for (const who of REFUSED)
      await w.post(who, publication(row.id), w.publishBody(1)).expect(403);
    await w.post('drafter', publication(row.id), w.publishBody(1)).expect(409);
    expect(w.data[RULES][0].status).toBe('DRAFT');
  });

  it('reads nothing for a role label, another school or a support session', async () => {
    for (const who of ['none', 'label', 'sibling', 'other', 'support'])
      await w.get(who, `${BASE}/versions`, { kind: 'ELIGIBILITY' }).expect(403);
    // Named at the sibling, acting there: this school is not reachable by id.
    await w
      .get('sibling', `${BASE}/programmes`, { organization_id: w.ids.school })
      .expect(403);
    await w
      .get('drafter', `${BASE}/programmes`, { organization_id: w.ids.sibling })
      .expect(403);
  });

  it('refuses a programme of another school', async () => {
    await w
      .post(
        'drafter',
        PROGRAMME_DRAFTS,
        w.programmeBody({ programme_id: w.siblingProgramme }),
      )
      .expect(404);
  });

  it('a nomination ended while waiting for the lock writes nothing and frees the key', async () => {
    const body = w.programmeBody();
    w.wait.during = () => w.endNomination(w.drafter);
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-ended-1').expect(403);
    expect(w.data[RULES]).toHaveLength(0);

    const other = await ruleWorld();
    try {
      const row = (
        await other
          .post('drafter', PROGRAMME_DRAFTS, other.programmeBody())
          .expect(201)
      ).body;
      other.wait.during = () => other.endNomination(other.publisher);
      await other
        .post('publisher', publication(row.id), other.publishBody(1))
        .expect(403);
      expect(other.data[RULES][0].status).toBe('DRAFT');
    } finally {
      await other.app.close();
    }
  });

  it('a second factor that ran out during the wait writes nothing, and the same key then runs', async () => {
    const body = w.programmeBody();
    w.wait.during = () => (w.factor.live = false);
    const refused = await w
      .post('drafter', PROGRAMME_DRAFTS, body, 'key-factor-1')
      .expect(403);
    expect(JSON.stringify(refused.body)).toContain('SECURITY.STEP_UP.REQUIRED');
    expect(w.data[RULES]).toHaveLength(0);
    w.factor.live = true;
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-factor-1').expect(201);
    expect(w.data[RULES]).toHaveLength(1);
  });

  it('keeps an intent for one person, act and content, with and without the header', async () => {
    const body = w.programmeBody();
    const first = await w
      .post('drafter', PROGRAMME_DRAFTS, body, 'key-intent-1')
      .expect(201);
    const again = await w.post('drafter', PROGRAMME_DRAFTS, body).expect(201);
    expect(again.body.id).toBe(first.body.id);
    await w.post('publisher', PROGRAMME_DRAFTS, body).expect(409);
    await w
      .post('drafter', PROGRAMME_DRAFTS, {
        ...body,
        minimum_share_percent: 50,
      })
      .expect(409);
    await w
      .post(
        'drafter',
        ENGAGEMENT_DRAFTS,
        w.engagementBody({ intent_id: body.intent_id }),
      )
      .expect(409);
    expect(w.data[RULES]).toHaveLength(1);
    const pub = w.publishBody(1);
    await w.post('publisher', publication(first.body.id), pub).expect(201);
    await w.post('publisher', publication(first.body.id), pub).expect(201);
    await w
      .post('publisher', publication(first.body.id), { ...pub, reason: 'Else' })
      .expect(409);
    await w.post('drafter', publication(first.body.id), pub).expect(409);
  });

  it('a stored answer is given only while the nomination still stands', async () => {
    const body = w.programmeBody();
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-replay-1').expect(201);
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-replay-1').expect(201);
    w.factor.live = false;
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-replay-1').expect(403);
    w.factor.live = true;
    w.endNomination(w.drafter);
    await w.post('drafter', PROGRAMME_DRAFTS, body, 'key-replay-1').expect(403);
  });

  it('publishes only the newest draft, in the version read', async () => {
    const one = await draft();
    const two = await draft();
    await w
      .post('publisher', publication(one.id), w.publishBody(1))
      .expect(409);
    await w
      .post('publisher', publication(two.id), w.publishBody(1))
      .expect(409);
    await w
      .post('publisher', publication(two.id), w.publishBody(2))
      .expect(201);
    await w
      .post('publisher', publication(two.id), w.publishBody(2))
      .expect(409);
    await w
      .post('publisher', publication(randomUUID()), w.publishBody(1))
      .expect(404);
  });

  it('refuses values outside the rule shape', async () => {
    for (const patch of [
      { counted_statuses: ['excused'] },
      { counted_statuses: [] },
      { minimum_share_percent: 101 },
      { excused_treatment: 'IGNORE' },
    ])
      await w
        .post('drafter', PROGRAMME_DRAFTS, w.programmeBody(patch))
        .expect(400);
    await w
      .post(
        'drafter',
        ENGAGEMENT_DRAFTS,
        w.engagementBody({ minimum_cohort: 4 }),
      )
      .expect(400);
  });
});
