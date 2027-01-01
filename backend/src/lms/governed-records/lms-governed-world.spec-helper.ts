/*
 * Test support for the governed-record routes (not production code): a school
 * with no record yet, one drafter and one publisher.
 */
import { randomUUID } from 'node:crypto';
import {
  grantWorld,
  table,
  SCHOOL,
  TENANT,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';

export const PUBLISHER = '30000000-0000-4000-8000-000000000007';
export const LEARNER = '30000000-0000-4000-8000-000000000008';
export const POST = '60000000-0000-4000-8000-000000000001';

export const CASES = [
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
export type Case = (typeof CASES)[number];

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
    const {
      distinct,
      cursor,
      take,
      skip = 0,
    } = (query ?? {}) as {
      distinct?: string[];
      cursor?: Row;
      take?: number;
      skip?: number;
    };
    const seen = new Set<unknown>();
    const unique = distinct
      ? hit.filter(
          (row) => !seen.has(row[distinct[0]]) && seen.add(row[distinct[0]]),
        )
      : hit;
    const from = cursor ? unique.findIndex((row) => row.id === cursor.id) : 0;
    return unique.slice(from + skip, take ? from + skip + take : undefined);
  };
  ledger.findFirst = async (query) =>
    (await ledger.findMany({ ...query, take: 1 }))[0] ?? null;
}

/** A school with no record yet; one world serves both people. */
export function school(of: Case, options: Boot = {}) {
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
    const ops = query?.where?.operations as
      { equals?: string[]; hasSome?: string[] } | undefined;
    if (ops?.equals)
      return findMany({
        ...query,
        where: { ...query?.where, operations: { has: ops.equals[0] } },
      });
    if (!ops?.hasSome) return findMany(query);
    const wanted = ops.hasSome;
    return findMany({
      ...query,
      where: { ...query?.where, operations: undefined },
    }).then((rows) =>
      rows.filter((row) =>
        (row.operations as string[]).some((op) => wanted.includes(op)),
      ),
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
