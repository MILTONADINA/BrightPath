/* Test support for the feature-67 behaviour specs (not production code). */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import type {
  LmsContributionRef,
  LmsDiscussionContributionPort,
  LmsForumRef,
  LmsNewContribution,
  LmsTx,
} from './lms-discussion-contribution.port';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import type { LmsDiscussionActor } from './lms-discussion-unlocking.helper';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export const TENANT = '00000000-0000-4000-8000-000000000001';
export const SCHOOL = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000a2';
export const CLASS = '00000000-0000-4000-8000-0000000000c1';
export const FORUM = '00000000-0000-4000-8000-0000000000f1';

// Monotonic fake clock anchored just before the run: FR-003 measures the
// appeal window from the moderated transition's created_at against the real
// current time, so an epoch-1970 anchor made every appeal look expired.
let clock = Date.now() - 60 * 60 * 1000;

function matches(row: Row, where: Where, db: MemoryDb): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w, db));
    if (key === 'outcomes') {
      return !db.tables.lms_retention_outcomes.some(
        (o) => o.plan_item_id === row.id,
      );
    }
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; not?: unknown };
      if (c.in) return c.in.includes(value);
      if ('not' in c) return value !== c.not && value !== undefined;
    }
    return (value ?? null) === cond;
  });
}

function order(rows: Row[], orderBy: unknown): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ) as Array<Record<string, 'asc' | 'desc'>>;
  return [...rows].sort((a, b) => {
    for (const k of keys) {
      const [field, dir] = Object.entries(k)[0];
      const av = a[field] as number | string | Date;
      const bv = b[field] as number | string | Date;
      if (av < bv) return dir === 'asc' ? -1 : 1;
      if (av > bv) return dir === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

function unique(e: string): never {
  throw new Prisma.PrismaClientKnownRequestError(e, {
    code: 'P2002',
    clientVersion: 'test',
  });
}

const UNIQUE: Record<string, (a: Row, b: Row) => boolean> = {
  lms_discussion_transitions: (a, b) =>
    (a.tenant_id === b.tenant_id && a.intent_id === b.intent_id) ||
    (Boolean(a.state_changing) &&
      Boolean(b.state_changing) &&
      a.object_kind === b.object_kind &&
      a.object_id === b.object_id &&
      a.result_version === b.result_version),
  lms_prerequisite_graph_versions: (a, b) =>
    a.intent_id === b.intent_id ||
    (a.organization_id === b.organization_id &&
      a.course_id === b.course_id &&
      a.version === b.version),
  lms_retention_outcomes: (a, b) => a.plan_item_id === b.plan_item_id,
};

/** A capability source that says the caller holds what is asked. */
export const holdsCapability = {
  has: () => Promise.resolve(true),
  organizationsWith: () => Promise.resolve([SCHOOL]),
};

/** In-memory stand-in for the Prisma transaction client used by feature 67. */
export class MemoryDb {
  tables: Record<string, Row[]> = {
    lms_discussion_transitions: [],
    lms_safeguarding_evidence: [],
    lms_discussion_corrections: [],
    lms_discussion_policy_versions: [],
    lms_discussion_holds: [],
    lms_discussion_retention_plans: [],
    lms_discussion_retention_plan_items: [],
    lms_retention_outcomes: [],
    lms_prerequisite_graph_versions: [],
    lms_completion_evidence: [],
    lms_unlock_overrides: [],
    courses: [],
    course_units: [],
    lms_governed_records: [],
  };

  /** Runs once when the school lock is requested: a commit made during the wait. */
  whileWaiting: () => void = () => {};

  /** The database clock, strictly increasing like every fake row clock. */
  databaseNow: () => Date = () => new Date(clock++);

  private databaseClock = () => Promise.resolve([{ now: this.databaseNow() }]);

  private lock = () => {
    this.whileWaiting();
    this.whileWaiting = () => {};
    return Promise.resolve(1);
  };

  model(name: string) {
    const rows = () => this.tables[name];
    return {
      findFirst: (q: { where?: Where; orderBy?: unknown }) =>
        Promise.resolve(
          order(
            rows().filter((r) => matches(r, q.where ?? {}, this)),
            q.orderBy,
          )[0] ?? null,
        ),
      findMany: (q: { where?: Where; orderBy?: unknown; take?: number }) =>
        Promise.resolve(
          order(
            rows().filter((r) => matches(r, q.where ?? {}, this)),
            q.orderBy,
          ).slice(0, q.take ?? 10_000),
        ),
      count: (q: { where?: Where }) =>
        Promise.resolve(
          rows().filter((r) => matches(r, q.where ?? {}, this)).length,
        ),
      // unique() throws inside the executor, so a clash rejects.
      create: (q: { data: Row }) =>
        new Promise<Row>((resolve) => {
          const row: Row = {
            id: randomUUID(),
            created_at: new Date(clock++),
            ...q.data,
          };
          const clash = UNIQUE[name];
          if (clash && rows().some((r) => clash(r, row)))
            unique(`${name} unique`);
          rows().push(row);
          resolve(row);
        }),
      updateMany: (q: { where: Where; data: Row }) => {
        const hit = rows().filter((r) => matches(r, q.where, this));
        hit.forEach((r) => Object.assign(r, q.data));
        return Promise.resolve({ count: hit.length });
      },
    };
  }

  tx(): LmsTx {
    const handler: ProxyHandler<object> = {
      get: (_t, prop: string) => {
        if (prop === '$executeRaw') return this.lock;
        if (prop === '$queryRaw') return this.databaseClock;
        return this.model(prop);
      },
    };
    return new Proxy({}, handler) as unknown as LmsTx;
  }

  prisma() {
    const tx = this.tx();
    return new Proxy(
      {},
      {
        get: (_t, prop: string) =>
          prop === '$transaction'
            ? (fn: (t: LmsTx) => unknown) => fn(tx)
            : this.model(prop),
      },
    ) as never;
  }

  engine(): LmsDiscussionTransitionEngine {
    return new LmsDiscussionTransitionEngine(this.prisma());
  }

  count(table: string, where: Where = {}): number {
    return this.tables[table].filter((r) => matches(r, where, this)).length;
  }
}

/** In-memory forum/contribution port with a mutable class audience. */
export class MemoryPort implements LmsDiscussionContributionPort {
  posts = new Map<string, LmsContributionRef & { body: string }>();
  audience = new Set<string>();
  threadLocks: string[] = [];
  redacted: string[] = [];
  forumSchool = SCHOOL;

  findForum(
    _tx: LmsTx,
    _t: string,
    orgs: readonly string[],
    id: string,
  ): Promise<LmsForumRef | null> {
    if (id !== FORUM || !orgs.includes(this.forumSchool))
      return Promise.resolve(null);
    return Promise.resolve({
      id,
      organizationId: this.forumSchool,
      classId: CLASS,
      forumLocked: false,
    });
  }

  findContribution(
    _tx: LmsTx,
    _t: string,
    orgs: readonly string[],
    id: string,
  ) {
    const p = this.posts.get(id);
    return Promise.resolve(p && orgs.includes(p.organizationId) ? p : null);
  }

  lockThread(_tx: LmsTx, _t: string, topicId: string) {
    this.threadLocks.push(topicId);

    return Promise.resolve();
  }

  isCurrentAudience(
    _tx: LmsTx,
    _t: string,
    _o: string,
    _c: string,
    actor: string,
  ) {
    return Promise.resolve(this.audience.has(actor));
  }

  currentAudience() {
    return Promise.resolve([...this.audience].sort());
  }

  insertContribution(_tx: LmsTx, row: LmsNewContribution) {
    const id = randomUUID();
    const parent = row.parentId ? this.posts.get(row.parentId) : undefined;
    this.posts.set(id, {
      id,
      forumId: row.forumId,
      topicId: parent ? parent.topicId : id,
      parentId: row.parentId,
      authorId: row.authorId,
      organizationId: this.forumSchool,
      classId: CLASS,
      forumLocked: false,
      createdAt: new Date(clock++),
      body: row.body,
    });
    return Promise.resolve(id);
  }

  listThread(_tx: LmsTx, _t: string, _o: string, topicId: string) {
    return Promise.resolve(
      [...this.posts.values()].filter((p) => p.topicId === topicId),
    );
  }

  descendantsOf(_tx: LmsTx, _t: string, _o: string, ids: readonly string[]) {
    const out: string[] = [];
    let frontier = [...ids];
    while (frontier.length) {
      const next = [...this.posts.values()]
        .filter((p) => p.parentId && frontier.includes(p.parentId))
        .map((p) => p.id);
      out.push(...next);
      frontier = next;
    }
    return Promise.resolve(out);
  }

  redactContribution(_tx: LmsTx, _t: string, _o: string, id: string) {
    const p = this.posts.get(id);
    if (!p) return Promise.resolve(false);
    p.body = '[removed]';
    this.redacted.push(id);
    return Promise.resolve(true);
  }

  /** Seed a legacy (published) contribution directly. */
  seed(
    authorId: string,
    parentId: string | null = null,
    school = SCHOOL,
  ): string {
    const id = randomUUID();
    const parent = parentId ? this.posts.get(parentId) : undefined;
    this.posts.set(id, {
      id,
      forumId: FORUM,
      topicId: parent ? parent.topicId : id,
      parentId,
      authorId,
      organizationId: school,
      classId: CLASS,
      forumLocked: false,
      createdAt: new Date(clock++),
      body: 'text',
    });
    return id;
  }
}

export function actorOf(
  actorId: string,
  orgs: string[] = [SCHOOL],
): LmsDiscussionActor {
  return { tenantId: TENANT, actorId, organizationIds: orgs };
}

export const uuid = (): string => randomUUID();

/** The error code a rejected call carried (DomainException response body). */
export async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const body = (e as { getResponse?: () => unknown }).getResponse?.() as
      { code?: string } | undefined;
    return body?.code ?? (e as Error).constructor.name;
  }
  return 'RESOLVED';
}
