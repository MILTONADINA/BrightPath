import { randomUUID } from 'node:crypto';
import {
  FOREIGN,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import type { CatalogueSourceDraft } from '../platform/catalogue-publication-source.helper';

/** The catalogue tables in memory over the approver-grant world. SQL,
 * constraints and locks are not proved here. */
type Sql = { text: string; values: unknown[] };
export type StoredBody = {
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
    [bound(sql, 'organization_id'), scope?.organizationId],
    [bound(sql, 'scope_key'), scopeKey],
    [bound(sql, 'author_id'), stored.author],
  ];
  if (sql.text.includes("scope_key = 'platform'") && scope) return false;
  return expected.every(
    ([asked, held]) => asked === undefined || asked === held,
  );
}

/** The fixture mapping's subject, and records it must never be confused with. */
export const LEARNER = '10000000-0000-4000-8000-000000000006';
export const STAFF_MEMBER = '40000000-0000-4000-8000-000000000001';
export const SIBLING_LEARNER = '40000000-0000-4000-8000-000000000002';
export const FOREIGN_LEARNER = '40000000-0000-4000-8000-000000000003';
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

export function catalogueDatabase() {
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
      const body = JSON.parse(String(sql.values[7])) as StoredBody;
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
  const tx = { ...w.db, $queryRaw: query, $executeRaw: execute };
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
    const body = JSON.parse(JSON.stringify(draft)) as StoredBody;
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
    /** Rows the routes have added: sources, decisions and publications. */
    effects: () =>
      sources.size +
      publications.length +
      [...decisions.values()].reduce((total, rows) => total + rows.length, 0),
  };
}
