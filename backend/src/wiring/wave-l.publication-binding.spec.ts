import { randomUUID } from 'node:crypto';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import {
  OTHER as REVIEWER_PERSON,
  ADMIN,
  FOREIGN,
  PERSON as AUTHOR_PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import type { NamedApproverRequest } from '../approver-grants/named-approver.service';
import {
  projectionFixtures,
  requestFor,
  reviewed,
} from '../platform/catalogue-publication.spec-helper';
import type { CatalogueSourceDraft } from '../platform/catalogue-publication-source.helper';
import { CataloguePublicationService } from '../platform/catalogue-publication.service';
import type {
  CatalogueProjection,
  PublicationFamily,
} from '../platform/catalogue-publication.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  APP_GLOBALS,
  withBootPlaceholders,
} from './wave-l.globals.spec-helper';
import { WaveLWiringModule } from './wave-l.wiring.module';

/** AC3: the built module, the real approver adapter and grant reads; only the
 * database is in memory. SQL, constraints and locks are not proved here. */
type Sql = { text: string; values: unknown[] };
type StoredBody = {
  projection: { scope?: { tenantId: string; organizationId: string } };
};
type Stored = { author: unknown; body: StoredBody };
const keyOf = (values: unknown[]) => JSON.stringify(values);
/** The value a query binds to `column = $n`; undefined without that predicate. */
function bound(sql: Sql, column: string): unknown {
  const found = new RegExp(`\\b${column} = \\$(\\d+)`).exec(sql.text);
  return found ? sql.values[Number(found[1]) - 1] : undefined;
}
/** Applies only the predicates the query really carries to a stored source. */
function visible(sql: Sql, stored: Stored): boolean {
  const { scope } = stored.body.projection;
  const scopeKey = scope
    ? `${scope.tenantId}:${scope.organizationId}`
    : 'platform';
  const expected: [unknown, unknown][] = [
    [bound(sql, 'tenant_id'), scope?.tenantId],
    [bound(sql, 'scope_key'), scopeKey],
    [bound(sql, 'author_id'), stored.author],
  ];
  if (sql.text.includes("scope_key = 'platform'") && scope) return false;
  return expected.every(
    ([asked, held]) => asked === undefined || asked === held,
  );
}

/** The fixture mapping's subject, and records it must never be confused with. */
const LEARNER = '10000000-0000-4000-8000-000000000006';
const STAFF_MEMBER = '40000000-0000-4000-8000-000000000001';
const SIBLING_LEARNER = '40000000-0000-4000-8000-000000000002';
const FOREIGN_LEARNER = '40000000-0000-4000-8000-000000000003';
const RECORDS = [
  ['students', LEARNER, TENANT, SCHOOL],
  ['staff', STAFF_MEMBER, TENANT, SCHOOL],
  ['students', SIBLING_LEARNER, TENANT, SIBLING],
  ['students', FOREIGN_LEARNER, FOREIGN, SCHOOL],
] as const;
/** Each arm of the union, filtered by exactly the predicates it carries. */
function subjects(sql: Sql): { id: string }[] {
  return sql.text.split('UNION ALL').flatMap((text) => {
    const arm = { text, values: sql.values };
    return RECORDS.filter(
      ([table, id, tenant, school]) =>
        text.includes(`public.${table} `) &&
        [
          [bound(arm, 'id'), id],
          [bound(arm, 'tenant_id'), tenant],
          [bound(arm, 'organization_id'), school],
        ].every(([asked, held]) => asked === undefined || asked === held),
    ).map(([, id]) => ({ id }));
  });
}

function catalogueDatabase() {
  const w = world();
  const sources = new Map<string, Stored>();
  const decisions = new Map<string, Record<string, unknown>[]>();
  const publications: { values: unknown[]; id: string }[] = [];
  const locks: string[] = [];
  const writes: Sql[] = [];
  /** Connections a governed publication has published. */
  const connections = new Set(['test-exchange']);
  /** What the database answers to the projection write, when it refuses. */
  const fault: { write?: Error } = {};

  const query = (sql: Sql): Promise<unknown[]> => {
    const v = sql.values;
    if (sql.text.includes('clock_timestamp')) return w.db.$queryRaw(sql);
    if (sql.text.includes('SELECT body =')) {
      const found = sources.get(keyOf(v.slice(1, 4)));
      return Promise.resolve(
        found && visible(sql, found)
          ? [{ matches: JSON.stringify(found.body) === v[0] }]
          : [],
      );
    }
    if (sql.text.includes('SELECT body FROM')) {
      const found = sources.get(keyOf(v.slice(0, 3)));
      return Promise.resolve(
        found && visible(sql, found) ? [{ body: found.body }] : [],
      );
    }
    if (sql.text.includes('INSERT INTO public.governed_catalogue_source_dec')) {
      const row = {
        decision_version: v[7],
        decision: v[8],
        actor_id: v[9],
        review_ref: v[10],
        reason: v[11],
        decided_at: v[12],
      };
      const key = keyOf(v.slice(0, 3));
      decisions.set(key, [row, ...(decisions.get(key) ?? [])]);
      return Promise.resolve([row]);
    }
    if (sql.text.includes('FROM public.governed_catalogue_source_decisions'))
      return Promise.resolve(
        (decisions.get(keyOf(v.slice(0, 3))) ?? []).slice(0, 1),
      );
    if (sql.text.includes("family = 'exchange_connections'"))
      return Promise.resolve(
        connections.has(String(v[0])) ? [{ id: 'connection' }] : [],
      );
    if (sql.text.includes('FROM public.students'))
      return Promise.resolve(subjects(sql));
    if (sql.text.includes('source_binding =')) return Promise.resolve([]);
    if (sql.text.includes('SELECT id, publication_version'))
      return Promise.resolve([]);
    if (
      sql.text.includes('INSERT INTO public.governed_catalogue_publications')
    ) {
      const id = randomUUID();
      publications.push({ values: v, id });
      return Promise.resolve([
        {
          id,
          family: v[0],
          catalogue_key: v[4],
          publication_version: v[5],
          source_ref: v[6],
          source_version: v[7],
          target_ref: v[18],
        },
      ]);
    }
    throw new Error(`unmodelled query: ${sql.text}`);
  };
  const execute = (sql: Sql): Promise<number> => {
    if (sql.text.includes('pg_advisory_xact_lock')) {
      locks.push(String(sql.values[0]));
      return Promise.resolve(1);
    }
    if (sql.text.includes('INSERT INTO public.governed_catalogue_sources')) {
      const body: StoredBody = JSON.parse(String(sql.values[7]));
      const key = keyOf(sql.values.slice(0, 3));
      // The primary key is global: it spans every tenant.
      if (sources.has(key)) {
        if (!sql.text.includes('ON CONFLICT'))
          return Promise.reject(new Error('unique violation 23505'));
        return Promise.resolve(0);
      }
      sources.set(key, { author: sql.values[3], body });
      return Promise.resolve(1);
    }
    if (fault.write) return Promise.reject(fault.write);
    writes.push(sql);
    return Promise.resolve(1);
  };
  /** A transaction client has no $connect; the root client does. */
  const tx = {
    ...w.db,
    // The platform-operator grant read looks the person up by id.
    profiles: {
      ...w.db.profiles,
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          w.db.profiles.rows.find((row) => row.id === where.id) ?? null,
        ),
    },
    $queryRaw: query,
    $executeRaw: execute,
  };
  const prisma = {
    ...tx,
    $connect: () => Promise.resolve(),
    $transaction: (work: (client: typeof tx) => Promise<unknown>) => work(tx),
  };

  /** A reviewed source placed directly, to reach the publication-time check. */
  function seed(draft: CatalogueSourceDraft, decidedBy: string) {
    const key = keyOf([
      draft.projection.family,
      draft.sourceRef,
      draft.sourceVersion,
    ]);
    const body: StoredBody = JSON.parse(JSON.stringify(draft));
    sources.set(key, { author: draft.authorId, body });
    decisions.set(key, [
      {
        decision_version: 1,
        decision: 'reviewed',
        actor_id: decidedBy,
        review_ref: 'seeded-review',
        reason: 'Seeded review',
        decided_at: new Date('2026-12-01T00:00:00.000Z'),
      },
    ]);
  }
  const nominate = (principal: string) =>
    w.nominated({
      principal_id: principal,
      operations: [approverOperation('exchange.external_identifiers')],
    });
  return {
    w,
    prisma,
    locks,
    writes,
    publications,
    connections,
    fault,
    seed,
    nominate,
  };
}

function draftOf(
  projection: CatalogueProjection,
  authorId: string = AUTHOR_PERSON,
): CatalogueSourceDraft {
  const {
    reviewerId: _reviewer,
    reviewedAt: _at,
    reviewRef: _ref,
    state: _state,
    ...draft
  } = reviewed(projection);
  return {
    ...draft,
    authorId,
    effectiveFrom: new Date('2000-01-01T00:00:00.000Z'),
    effectiveTo: new Date('2100-01-01T00:00:00.000Z'),
  };
}
function fixture(family: PublicationFamily): CatalogueProjection {
  const found = projectionFixtures().find((p) => p.family === family);
  if (!found) throw new Error(`no fixture for ${family}`);
  return 'scope' in found
    ? { ...found, scope: { tenantId: TENANT, organizationId: SCHOOL } }
    : found;
}
const mapping = (organizationId: string = SCHOOL): CatalogueProjection => {
  const found = fixture('identifier_mappings');
  return 'scope' in found
    ? { ...found, scope: { tenantId: TENANT, organizationId } }
    : found;
};
const requestOf = (draft: CatalogueSourceDraft, actorId = draft.authorId) => ({
  ...requestFor(reviewed(draft.projection)),
  actorId,
});
const decisionOf = (draft: CatalogueSourceDraft, actorId: string) => ({
  ...requestOf(draft, actorId),
  decision: 'reviewed' as const,
  reviewRef: 'school-review',
  reason: 'Checked against the registry',
});
const refused = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

async function built() {
  const db = catalogueDatabase();
  db.nominate(AUTHOR_PERSON);
  db.nominate(REVIEWER_PERSON);
  const module = await Test.createTestingModule({
    imports: [...APP_GLOBALS, WaveLWiringModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .compile();
  /** One service per request context, as a route would receive it. */
  const as = (user?: NamedApproverRequest['user'] & { sub: string }) => {
    const context = ContextIdFactory.create();
    module.registerRequestByContextId({ user }, context);
    return module.resolve(CataloguePublicationService, context, {
      strict: false,
    });
  };
  const signedIn = (sub: string) => as({ sub, tenant_id: TENANT });
  return { ...db, module, as, signedIn };
}
type Built = Awaited<ReturnType<typeof built>>;

describe('wave l publication through the built module', () => {
  let restore: () => void;
  beforeAll(() => {
    restore = withBootPlaceholders();
  });
  afterAll(() => restore());
  let t: Built;
  beforeEach(async () => {
    t = await built();
  });
  afterEach(async () => {
    await t.module.close();
  });

  it('lets a named approver publish an identifier mapping for their own school', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    await reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON));
    await expect(author.publish(requestOf(draft))).resolves.toMatchObject({
      family: 'identifier_mappings',
      publication_version: 1,
    });
    expect(t.writes).toHaveLength(1);
    expect(t.writes[0].text).toContain('public.identifier_mappings');
    expect(t.writes[0].values).toEqual(
      expect.arrayContaining([TENANT, SCHOOL]),
    );
  });

  it('refuses a mapping on a connection that was never published, with a stable code', async () => {
    t.connections.clear();
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    await reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON));
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_CONNECTION_PUBLICATION_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
    expect(t.publications).toHaveLength(0);
  });

  async function reviewedMapping(internalId: string) {
    const found = mapping();
    const draft = draftOf(
      found.family === 'identifier_mappings' ? { ...found, internalId } : found,
    );
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    await reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON));
    return () => author.publish(requestOf(draft));
  }

  it('publishes a mapping for a staff member of the publishing school', async () => {
    const publish = await reviewedMapping(STAFF_MEMBER);
    await expect(publish()).resolves.toMatchObject({ publication_version: 1 });
    expect(t.writes).toHaveLength(1);
  });

  it.each([
    ['no record', '40000000-0000-4000-8000-000000000099'],
    ['a sibling school learner', SIBLING_LEARNER],
    ["another tenant's learner", FOREIGN_LEARNER],
  ])('refuses a mapping for %s', async (_name, internalId) => {
    const publish = await reviewedMapping(internalId);
    await expect(publish()).rejects.toEqual(
      refused('CATALOGUE_INTERNAL_RECORD_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
    expect(t.publications).toHaveLength(0);
  });

  /** Revokes every grant the person holds at the school. */
  function revoke(principal: string) {
    for (const grant of t.w.db.access_grants.rows)
      if (grant.principal_id === principal)
        t.w.db.access_grant_revocations.rows.push({
          grant_id: grant.id,
          tenant_id: TENANT,
          organization_id: SCHOOL,
        });
  }

  /** The shape Prisma 7's driver adapter gives a raw query's SQLSTATE. */
  const databaseError = (sqlState: string) =>
    new Prisma.PrismaClientKnownRequestError('Raw query failed', {
      code: 'P2010',
      clientVersion: 'test',
      meta: { driverAdapterError: { cause: { originalCode: sqlState } } },
    });

  it.each(['23P01', '23505', '23503'])(
    'answers a constraint violation %s with a stable code, not the database error',
    async (sqlState) => {
      const publish = await reviewedMapping(LEARNER);
      t.fault.write = databaseError(sqlState);
      await expect(publish()).rejects.toEqual(
        refused('CATALOGUE_PROJECTION_CONFLICT'),
      );
      expect(t.publications).toHaveLength(0);
    },
  );

  it('leaves any other database failure a failure', async () => {
    const publish = await reviewedMapping(LEARNER);
    t.fault.write = databaseError('08006');
    await expect(publish()).rejects.toBe(t.fault.write);
  });

  it("does not take another tenant's school, even with a nomination of its own that names it", async () => {
    const outsider = '40000000-0000-4000-8000-000000000010';
    t.w.db.profiles.rows.push({
      id: outsider,
      tenant_id: FOREIGN,
      status: 'active',
    });
    t.w.db.user_roles.rows.push({
      id: randomUUID(),
      user_id: outsider,
      tenant_id: FOREIGN,
      organization_id: SCHOOL,
    });
    t.w.nominated({
      principal_id: outsider,
      tenant_id: FOREIGN,
      operations: [approverOperation('exchange.external_identifiers')],
    });
    const found = mapping();
    const draft = draftOf(
      'scope' in found
        ? { ...found, scope: { tenantId: FOREIGN, organizationId: SCHOOL } }
        : found,
      outsider,
    );
    const service = await t.as({ sub: outsider, tenant_id: FOREIGN });
    await expect(service.stageSource(outsider, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
  });

  it('does not borrow a nomination from the school next door, even for a member of both', async () => {
    t.w.db.user_roles.rows.push({
      id: randomUUID(),
      user_id: AUTHOR_PERSON,
      tenant_id: TENANT,
      organization_id: SIBLING,
    });
    const draft = draftOf(mapping(SIBLING));
    const author = await t.signedIn(AUTHOR_PERSON);
    await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
  });

  it('refuses publication once the reviewer is no longer a named approver', async () => {
    const publish = await reviewedMapping(LEARNER);
    revoke(REVIEWER_PERSON);
    await expect(publish()).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
  });

  it('resolves a source only for its own author, not for another named approver', async () => {
    const draft = draftOf(mapping());
    t.seed(draft, ADMIN);
    const other = await t.signedIn(REVIEWER_PERSON);
    await expect(
      other.publish(requestOf(draft, REVIEWER_PERSON)),
    ).rejects.toEqual(refused('CATALOGUE_SOURCE_UNAVAILABLE'));
    expect(t.writes).toHaveLength(0);
  });

  it('refuses the same approver for a sibling school', async () => {
    const draft = draftOf(mapping(SIBLING));
    const author = await t.signedIn(AUTHOR_PERSON);
    await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    t.seed(draft, REVIEWER_PERSON);
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
    expect(t.publications).toHaveLength(0);
  });

  it('refuses a request from another tenant', async () => {
    const draft = draftOf(mapping());
    const outsider = await t.as({ sub: AUTHOR_PERSON, tenant_id: FOREIGN });
    await expect(outsider.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    t.seed(draft, REVIEWER_PERSON);
    await expect(outsider.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    expect(t.writes).toHaveLength(0);
  });

  it('answers another tenant about an existing source exactly as about a missing one', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    const outsider = await t.as({ sub: REVIEWER_PERSON, tenant_id: FOREIGN });
    const missing = { ...draft, sourceRef: 'no-such-source' };
    for (const source of [draft, missing])
      await expect(
        outsider.decideSource(decisionOf(source, REVIEWER_PERSON)),
      ).rejects.toEqual(refused('CATALOGUE_SOURCE_UNAVAILABLE'));
  });

  it('refuses a source whose scope names another tenant, at every step', async () => {
    const found = mapping();
    const draft = draftOf(
      'scope' in found
        ? { ...found, scope: { tenantId: FOREIGN, organizationId: SCHOOL } }
        : found,
    );
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    t.seed(draft, REVIEWER_PERSON);
    await expect(
      reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON)),
    ).rejects.toEqual(refused('CATALOGUE_SOURCE_UNAVAILABLE'));
    // A tenant id the caller adds to the request is never used.
    const claimed = { ...requestOf(draft), tenantId: FOREIGN };
    await expect(author.publish(claimed)).rejects.toEqual(
      refused('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    expect(t.writes).toHaveLength(0);
    expect(t.publications).toHaveLength(0);
  });

  it('refuses a named approver on their own source', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    await expect(
      author.decideSource(decisionOf(draft, AUTHOR_PERSON)),
    ).rejects.toEqual(refused('CATALOGUE_SEPARATION_REQUIRED'));
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    t.seed(draft, AUTHOR_PERSON);
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_SEPARATION_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
  });

  it('refuses to stage under an id that is not the signed-in person', async () => {
    const draft = draftOf(mapping());
    const administrator = await t.signedIn(ADMIN);
    await expect(
      administrator.stageSource(AUTHOR_PERSON, draft),
    ).rejects.toEqual(refused('CATALOGUE_ACTOR_MISMATCH'));
    const nobody = await t.as(undefined);
    await expect(nobody.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_ACTOR_MISMATCH'),
    );
    expect(t.locks).toHaveLength(0);
  });

  it('refuses to decide under an id that is not the signed-in person', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    const administrator = await t.signedIn(ADMIN);
    await expect(
      administrator.decideSource(decisionOf(draft, REVIEWER_PERSON)),
    ).rejects.toEqual(refused('CATALOGUE_ACTOR_MISMATCH'));
    // One named approver cannot be both people by naming a colleague.
    await expect(
      author.decideSource(decisionOf(draft, REVIEWER_PERSON)),
    ).rejects.toEqual(refused('CATALOGUE_ACTOR_MISMATCH'));
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
  });

  it('refuses to publish under an id that is not the signed-in person', async () => {
    const draft = draftOf(mapping());
    t.seed(draft, REVIEWER_PERSON);
    for (const sub of [ADMIN, REVIEWER_PERSON]) {
      const other = await t.signedIn(sub);
      await expect(other.publish(requestOf(draft))).rejects.toEqual(
        refused('CATALOGUE_ACTOR_MISMATCH'),
      );
    }
    expect(t.writes).toHaveLength(0);
    expect(t.publications).toHaveLength(0);
  });

  it('matches the signed-in id exactly, so no other spelling passes the self-review check', async () => {
    const lettered = '3abcdef0-0000-4000-8000-000000000009';
    const draft = draftOf(mapping(), lettered);
    const author = await t.signedIn(lettered);
    await expect(
      author.decideSource(decisionOf(draft, lettered.toUpperCase())),
    ).rejects.toEqual(refused('CATALOGUE_ACTOR_MISMATCH'));
  });

  it('gives an unnamed administrator, an impersonation and a request without a tenant nothing', async () => {
    const draft = draftOf(mapping());
    const administrator = await t.signedIn(ADMIN);
    await expect(
      administrator.stageSource(ADMIN, draftOf(mapping(), ADMIN)),
    ).rejects.toEqual(refused('CATALOGUE_NAMED_APPROVER_REQUIRED'));
    for (const user of [
      { sub: AUTHOR_PERSON, tenant_id: TENANT, actorSub: ADMIN },
      {
        sub: AUTHOR_PERSON,
        tenant_id: TENANT,
        impersonationSessionId: 'support-session',
      },
      { sub: AUTHOR_PERSON },
    ]) {
      const service = await t.as(user);
      await expect(service.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
        refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
      );
    }
  });

  it('refuses publication once the publisher is no longer a named approver', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    await author.stageSource(AUTHOR_PERSON, draft);
    await reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON));
    revoke(AUTHOR_PERSON);
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
  });

  it('takes the source lock before the school grant lock on every step', async () => {
    const draft = draftOf(mapping());
    const author = await t.signedIn(AUTHOR_PERSON);
    const reviewer = await t.signedIn(REVIEWER_PERSON);
    const order = ['catalogue-source', 'access-role-grants'];
    const names = async (work: () => Promise<unknown>) => {
      t.locks.length = 0;
      await work();
      return t.locks
        .slice(0, 2)
        .map((key) => order.find((name) => key.includes(name)));
    };
    expect(await names(() => author.stageSource(AUTHOR_PERSON, draft))).toEqual(
      order,
    );
    expect(
      await names(() =>
        reviewer.decideSource(decisionOf(draft, REVIEWER_PERSON)),
      ),
    ).toEqual(order);
    expect(await names(() => author.publish(requestOf(draft)))).toEqual(order);
  });

  it.each([
    'provider_operation_contracts',
    'exchange_connections',
    'exchange_schema_versions',
    'webhook_event_types',
  ] as const)(
    'refuses the platform-reviewer family %s to a person without a reviewer source',
    async (family) => {
      const draft = draftOf(fixture(family));
      const author = await t.signedIn(AUTHOR_PERSON);
      await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
        refused('CATALOGUE_REVIEWER_REQUIRED'),
      );
      t.seed(draft, REVIEWER_PERSON);
      await expect(author.publish(requestOf(draft))).rejects.toEqual(
        refused('CATALOGUE_REVIEWER_REQUIRED'),
      );
      expect(t.writes).toHaveLength(0);
      expect(t.publications).toHaveLength(0);
    },
  );

  it.each(['plan_entitlements', 'entitlement_operation_maps'] as const)(
    'refuses the commercial family %s: no price list is bound',
    async (family) => {
      const draft = draftOf(fixture(family));
      const author = await t.signedIn(AUTHOR_PERSON);
      await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
        refused('CATALOGUE_PRICE_LIST_SOURCE_REQUIRED'),
      );
      await expect(author.publish(requestOf(draft))).rejects.toEqual(
        refused('CATALOGUE_SOURCE_UNAVAILABLE'),
      );
      expect(t.writes).toHaveLength(0);
    },
  );

  it('refuses video provider evidence: no approver family names it', async () => {
    const draft = draftOf(fixture('lms_video_provider_profiles'));
    const author = await t.signedIn(AUTHOR_PERSON);
    await expect(author.stageSource(AUTHOR_PERSON, draft)).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    t.seed(draft, REVIEWER_PERSON);
    await expect(author.publish(requestOf(draft))).rejects.toEqual(
      refused('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    expect(t.writes).toHaveLength(0);
  });
});
