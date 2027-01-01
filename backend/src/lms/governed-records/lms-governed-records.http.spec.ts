/**
 * Feature 67 FR-013.a to FR-013.c and feature 69 FR-002.a over the real module
 * and guard chain: only the database, authentication and the discussion post
 * store are replaced.
 */
import { Module, ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  refusals,
  table,
  OTHER_TENANT,
  PAST,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { LmsGovernedRecordsModule } from './lms-governed-records.module';

const mockAudit = jest.fn();
jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: (_tx: unknown, entry: unknown) =>
    Promise.resolve(mockAudit(entry)),
}));

const PUBLISHER = '30000000-0000-4000-8000-000000000007';
const LEARNER = '30000000-0000-4000-8000-000000000008';
const POST = '60000000-0000-4000-8000-000000000001';
const BASE = '/lms/governed';

@Module({
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
class Validation {}

const CASES = [
  {
    family: 'discussion-holds',
    capability: 'lms.discussion.hold.draft',
    approver: 'lms.discussion_holds',
    start: 'place',
    stop: 'release',
    subject: { contributionId: POST },
  },
  {
    family: 'discussion-retention',
    capability: 'lms.discussion.retention_plan.draft',
    approver: 'lms.discussion_retention',
    start: 'approve',
    stop: 'withdraw',
    subject: {
      policyRef: 'School records policy',
      items: [{ kind: 'contribution', contributionId: POST }],
    },
  },
  {
    family: 'offline-quiz-proofs',
    capability: 'lms.offline.quiz.proof.draft',
    approver: 'lms.offline_quiz_proofs',
    start: 'record',
    stop: 'withdraw',
    subject: { proofKind: 'anti_replay', receiptRef: 'Test report 7' },
  },
] as const;
type Case = (typeof CASES)[number];

const draft = (of: Case, overrides: object = {}) => ({
  schoolId: SCHOOL,
  intentId: randomUUID(),
  baseVersion: 0,
  action: of.start,
  reason: 'School review',
  ...of.subject,
  ...overrides,
});
const publication = (overrides: object = {}) => ({
  schoolId: SCHOOL,
  intentId: randomUUID(),
  version: 1,
  ...overrides,
});

let app: INestApplication;
afterEach(async () => {
  await app?.close();
  mockAudit.mockReset();
});

interface Boot {
  secondFactor?: boolean;
  user?: Row;
  author?: string;
}

/** The ledger is read newest first and one head per chain; model both. */
function ordered(ledger: ReturnType<typeof table>) {
  const all = ledger.findMany;
  ledger.findMany = async (query) => {
    const hit = await all({ where: query?.where });
    const keys = [query?.orderBy ?? []].flat() as Record<string, string>[];
    hit.sort((a, b) => {
      for (const entry of keys) {
        const [key, direction] = Object.entries(entry)[0];
        const [x, y] = [a[key], b[key]] as [number | string, number | string];
        if (x !== y) return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1);
      }
      return 0;
    });
    const { distinct, cursor, take, skip = 0 } = (query ?? {}) as {
      distinct?: string[];
      cursor?: Row;
      take?: number;
      skip?: number;
    };
    const seen = new Set<unknown>();
    const unique = distinct
      ? hit.filter((row) => !seen.has(row[distinct[0]]) && seen.add(row[distinct[0]]))
      : hit;
    const from = cursor ? unique.findIndex((row) => row.id === cursor.id) : 0;
    return unique.slice(from + skip, take ? from + skip + take : undefined);
  };
  ledger.findFirst = async (query) =>
    (await ledger.findMany(query))[0] ?? null;
}

/** A school with no record yet; one world serves both people. */
function school(of: Case, options: Boot = {}) {
  const world = grantWorld();
  (world.db.profiles as ReturnType<typeof table>).rows.push({
    id: PUBLISHER,
    tenant_id: TENANT,
    status: 'active',
    archived_at: null,
  });
  ordered(world.db.lms_governed_records as ReturnType<typeof table>);
  // This world compares arrays by reference; the nomination read asks equality.
  const access = world.db.access_grants as ReturnType<typeof table>;
  const findMany = access.findMany;
  access.findMany = (query) => {
    const wanted = (query?.where?.operations as { equals?: string[] })?.equals;
    return findMany(
      wanted
        ? { ...query, where: { ...query?.where, operations: { has: wanted[0] } } }
        : query,
    );
  };
  const state = { secondFactor: options.secondFactor ?? true };
  world.db.$queryRaw = (first: unknown) => {
    const text = JSON.stringify(first);
    if (text.includes('epoch_ms'))
      return Promise.resolve([
        { epoch_ms: Date.now(), isolation: 'read committed' },
      ]);
    if (text.includes('forum_posts'))
      return Promise.resolve([
        {
          id: POST,
          forum_id: randomUUID(),
          topic_id: POST,
          parent_post_id: null,
          author_id: options.author ?? LEARNER,
          author: 'A learner',
          title: 'Science forum',
          organization_id: SCHOOL,
          class_id: randomUUID(),
          is_locked: false,
          created_at: new Date(),
        },
      ]);
    // Only the elevation read answers a row; every other raw read is empty.
    if (!text.includes('auth_mfa_elevations')) return Promise.resolve([]);
    return Promise.resolve(
      state.secondFactor
        ? [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 0 }]
        : [],
    );
  };
  const nominate = (overrides: Row = {}) =>
    world.grant({
      principal_id: PUBLISHER,
      operations: [`school.named_approver.${of.approver}`],
      ...overrides,
    });
  world.grant({ principal_id: PUBLISHER, role: 'teacher', operations: [] });
  return { world, state, nominate };
}

async function as(world: GrantWorld, sub: string, user: Row = {}) {
  await app?.close();
  app = await moduleOver(world, [LmsGovernedRecordsModule, Validation], {
    sub,
    sessionId: 's-1',
    ...user,
  });
  return request(app.getHttpServer());
}

const drafts = (of: Case) => `${BASE}/${of.family}/drafts`;
const publish = (of: Case, id: string) =>
  `${BASE}/${of.family}/drafts/${id}/publication`;
const records = (of: Case) =>
  `${BASE}/${of.family}/records?schoolId=${SCHOOL}`;

describe.each(CASES)('governed $family', (of) => {
  it('AC1: the holder drafts and the named approver publishes, then undoes it', async () => {
    const { world, nominate } = school(of);
    world.named(of.capability);
    nominate();
    const author = await as(world, PERSON);
    const empty = await author.get(records(of)).expect(200);
    expect(empty.body.items).toEqual([]);
    const first = await author.post(drafts(of)).send(draft(of)).expect(201);
    const chainId = first.body.chainId as string;

    const approver = await as(world, PUBLISHER);
    const waiting = await approver.get(records(of)).expect(200);
    expect(waiting.body.items[0]).toMatchObject({
      publishable: true,
      inForce: false,
    });
    const sent = publication();
    const done = await approver
      .post(publish(of, first.body.id))
      .send(sent)
      .expect(201);
    const again = await approver
      .post(publish(of, first.body.id))
      .send(sent)
      .expect(201);
    expect(again.body.id).toBe(done.body.id);

    const back = await as(world, PERSON);
    const planKey =
      of.family === 'discussion-retention' ? { planKey: chainId } : {};
    const undo = await back
      .post(drafts(of))
      .send(draft(of, { action: of.stop, baseVersion: 1, ...planKey }))
      .expect(201);
    const closer = await as(world, PUBLISHER);
    await closer
      .post(publish(of, undo.body.id))
      .send(publication({ version: 2 }))
      .expect(201);
    const history = await closer
      .get(`${records(of)}&chainId=${encodeURIComponent(chainId)}`)
      .expect(200);
    expect(history.body.items).toHaveLength(4);
    expect(history.body.items.some((row: Row) => row.inForce)).toBe(false);
    expect(mockAudit).toHaveBeenCalledTimes(4);
  });

  it.each(refusals(of.capability))(
    'AC2: refuses a draft: %s',
    async (_label, arrange) => {
      const { world } = school(of);
      arrange(world);
      const author = await as(world, PERSON);
      await author.post(drafts(of)).send(draft(of)).expect(403);
      await author.get(records(of)).expect(403);
      expect(world.rows('lms_governed_records')).toHaveLength(0);
    },
  );

  it.each([
    ['no nomination', null],
    ['a nomination at a sibling school', { organization_id: SIBLING }],
    ['a nomination of another tenant', { tenant_id: OTHER_TENANT }],
    ['an ended nomination', { effective_to: PAST }],
  ])('AC2: refuses publication with %s', async (_label, overrides) => {
    const { world, nominate } = school(of);
    world.named(of.capability);
    if (overrides) nominate(overrides);
    const author = await as(world, PERSON);
    const made = await author.post(drafts(of)).send(draft(of)).expect(201);
    const other = await as(world, PUBLISHER);
    await other.post(publish(of, made.body.id)).send(publication()).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(1);
  });

  it('AC2: the drafter never publishes, and a support session does nothing', async () => {
    const { world } = school(of);
    world.named(of.capability);
    world.grant({ operations: [`school.named_approver.${of.approver}`] });
    const author = await as(world, PERSON);
    const made = await author.post(drafts(of)).send(draft(of)).expect(201);
    const own = await author
      .post(publish(of, made.body.id))
      .send(publication())
      .expect(403);
    expect(JSON.stringify(own.body)).toContain('SELF_APPROVAL_DENIED');
    const support = await as(world, PERSON, { actorSub: PUBLISHER });
    await support.post(drafts(of)).send(draft(of)).expect(403);
    await support.get(records(of)).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(1);
  });

  it('AC2: a school of another tenant or an unknown school is not found', async () => {
    const { world } = school(of);
    world.named(of.capability);
    const author = await as(world, PERSON);
    await author
      .post(drafts(of))
      .send(draft(of, { schoolId: randomUUID() }))
      .expect(404);
  });

  it('refuses without a second factor, then runs the same intent', async () => {
    const { world, state, nominate } = school(of, { secondFactor: false });
    world.named(of.capability);
    nominate();
    const sent = draft(of);
    const author = await as(world, PERSON);
    await author.post(drafts(of)).send(sent).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(0);
    state.secondFactor = true;
    const made = await author.post(drafts(of)).send(sent).expect(201);
    state.secondFactor = false;
    const other = await as(world, PUBLISHER);
    await other.post(publish(of, made.body.id)).send(publication()).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(1);
  });

  it('a grant that ended while the request waited writes nothing', async () => {
    const { world } = school(of);
    const held = world.named(of.capability);
    const author = await as(world, PERSON);
    // The school lock is the wait: the grant is revoked while it is held.
    world.db.$executeRaw = () => {
      world.revoke(held);
      return Promise.resolve(1);
    };
    await author.post(drafts(of)).send(draft(of)).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(0);
  });

  it('a stored answer needs the same live authority', async () => {
    const { world } = school(of);
    const held = world.named(of.capability);
    const sent = draft(of);
    const author = await as(world, PERSON);
    await author.post(drafts(of)).send(sent).expect(201);
    await author.post(drafts(of)).send(sent).expect(201);
    await author
      .post(drafts(of))
      .send({ ...sent, reason: 'Other words' })
      .expect(409);
    world.revoke(held);
    await author.post(drafts(of)).send(sent).expect(403);
    expect(world.rows('lms_governed_records')).toHaveLength(1);
  });

  it('publishes only the newest draft, in the version that was read', async () => {
    const { world, nominate } = school(of);
    world.named(of.capability);
    nominate();
    const author = await as(world, PERSON);
    const older = await author.post(drafts(of)).send(draft(of)).expect(201);
    const planKey =
      of.family === 'discussion-retention'
        ? { planKey: older.body.chainId }
        : {};
    await new Promise((resolve) => setTimeout(resolve, 5));
    const newer = await author
      .post(drafts(of))
      .send(draft(of, { ...planKey, reason: 'Second wording' }))
      .expect(201);
    const other = await as(world, PUBLISHER);
    await other
      .post(publish(of, older.body.id))
      .send(publication())
      .expect(409);
    await other
      .post(publish(of, newer.body.id))
      .send(publication({ version: 2 }))
      .expect(409);
  });
});

describe('governed discussion subjects', () => {
  it('nobody publishes a record about their own post', async () => {
    const of = CASES[0];
    const { world, nominate } = school(of, { author: PUBLISHER });
    world.named(of.capability);
    nominate();
    const author = await as(world, PERSON);
    const made = await author.post(drafts(of)).send(draft(of)).expect(201);
    const other = await as(world, PUBLISHER);
    await other.post(publish(of, made.body.id)).send(publication()).expect(403);
    expect(world.rows('lms_discussion_holds')).toHaveLength(0);
  });

  it('lists posts without their text', async () => {
    const of = CASES[0];
    const { world } = school(of);
    world.named(of.capability);
    const author = await as(world, PERSON);
    const page = await author
      .get(`${BASE}/${of.family}/contributions?schoolId=${SCHOOL}`)
      .expect(200);
    expect(page.body.items).toEqual([
      { id: POST, label: expect.stringContaining('Science forum') },
    ]);
  });
});
