/**
 * The real ExportModule, guards, pipes and filters over HTTP; only the database
 * and the identity provider's session are stood in for. SQL, constraints, locks
 * and rollback are not proved here.
 */
import { randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  at,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { approverOperation } from '../approver-grants/approver-families';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { APP_GLOBALS } from '../wiring/wave-l.globals.spec-helper';
import { ExportModule } from './export.module';

export { OTHER, PERSON, SCHOOL, SIBLING, TENANT };
export const OPERATOR = '50000000-0000-4000-8000-000000000001';
export const SECOND_OPERATOR = '50000000-0000-4000-8000-000000000002';
/** Signed in, tenant-less, with a platform_admin label and no grant. */
export const LABELLED = '50000000-0000-4000-8000-000000000003';
export const LEARNER = '60000000-0000-4000-8000-000000000001';

type Sql = { text: string; values: unknown[] };
type Row = Record<string, unknown>;

/** The value a query binds to `column = $n`. */
function bound(sql: Sql, column: string): unknown {
  const found = new RegExp(`\\b${column} = \\$(\\d+)`).exec(sql.text);
  return found ? sql.values[Number(found[1]) - 1] : undefined;
}
const fits = (sql: Sql, row: Row, columns: string[]) =>
  columns.every((c) => {
    const asked = bound(sql, c);
    return asked === undefined || asked === row[c];
  });
/** The `where` of an updateMany: equality only. */
function updateMany(rows: Row[]) {
  return ({ where, data }: { where: Row; data: Row }) => {
    const found = rows.filter((row) =>
      Object.entries(where).every(([k, v]) => row[k] === v),
    );
    found.forEach((row) => Object.assign(row, data));
    return Promise.resolve({ count: found.length });
  };
}
const findFirst =
  (rows: Row[]) =>
  ({ where }: { where: Row }) =>
    Promise.resolve(
      rows.find((row) =>
        Object.entries(where).every(([k, v]) => row[k] === v),
      ) ?? null,
    );
const KEY = ['family', 'source_ref', 'source_version'];

export function catalogueWorld() {
  const w = world();
  const sources: Row[] = [];
  const decisions: Row[] = [];
  const publications: Row[] = [];
  const connections: Row[] = [];
  const schemas: Row[] = [];
  const mappings: Row[] = [];

  const scopeKeyOf = (body: {
    projection: { scope?: { tenantId: string; organizationId: string } };
  }) => {
    const { scope } = body.projection;
    return scope ? `${scope.tenantId}:${scope.organizationId}` : 'platform';
  };
  const readable = (sql: Sql, row: Row) =>
    fits(sql, row, [...KEY, 'author_id', 'tenant_id', 'scope_key']) &&
    !(
      sql.text.includes("scope_key = 'platform'") &&
      row.scope_key !== 'platform'
    );

  const query = (sql: Sql): Promise<unknown[]> => {
    const v = sql.values;
    const text = sql.text;
    if (text.includes('clock_timestamp')) return w.db.$queryRaw(sql);
    if (text.includes('INSERT INTO public.governed_catalogue_source_dec')) {
      const row = {
        family: v[0],
        source_ref: v[1],
        source_version: v[2],
        scope_key: v[4],
        decision_version: v[7],
        decision: v[8],
        actor_id: v[9],
        review_ref: v[10],
        reason: v[11],
        decided_at: v[12],
      };
      decisions.unshift(row);
      return Promise.resolve([row]);
    }
    if (text.includes('FROM public.governed_catalogue_source_decisions'))
      return Promise.resolve(
        decisions
          .filter((r) => fits(sql, r, [...KEY, 'scope_key']))
          .slice(0, 1),
      );
    if (text.includes('FROM public.governed_catalogue_sources')) {
      const found = sources.filter((r) => readable(sql, r));
      if (text.includes('SELECT body ='))
        return Promise.resolve(
          found.map((r) => ({ matches: JSON.stringify(r.body) === v[0] })),
        );
      return Promise.resolve(found.map((r) => ({ body: r.body })));
    }
    if (text.includes('INSERT INTO public.governed_catalogue_publications')) {
      const row = {
        id: randomUUID(),
        family: v[0],
        scope_key: v[1],
        catalogue_key: v[4],
        publication_version: v[5],
        source_ref: v[6],
        source_version: v[7],
        author_id: v[8],
        source_binding: JSON.parse(String(v[17])) as unknown,
        target_ref: v[18],
      };
      publications.unshift(row);
      return Promise.resolve([row]);
    }
    if (text.includes('FROM public.governed_catalogue_publications')) {
      if (text.includes('source_binding =')) {
        const found = publications.filter((r) =>
          fits(sql, r, [...KEY, 'scope_key', 'author_id']),
        );
        return Promise.resolve(found.map((r) => ({ ...r, matches: true })));
      }
      if (text.includes("family = 'exchange_connections'"))
        return Promise.resolve(
          publications.filter(
            (r) =>
              r.family === 'exchange_connections' &&
              fits(sql, r, ['id', 'catalogue_key']),
          ),
        );
      return Promise.resolve(
        publications
          .filter((r) => fits(sql, r, [...KEY, 'scope_key', 'catalogue_key']))
          .slice(0, 1),
      );
    }
    if (text.includes('FROM public.students'))
      return Promise.resolve(
        v.includes(LEARNER) && v.includes(SCHOOL) ? [{ id: LEARNER }] : [],
      );
    return Promise.reject(new Error(`unmodelled query: ${text}`));
  };
  const execute = (sql: Sql): Promise<number> => {
    const v = sql.values;
    if (sql.text.includes('pg_advisory_xact_lock')) return Promise.resolve(1);
    if (sql.text.includes('INSERT INTO public.governed_catalogue_sources')) {
      const body = JSON.parse(String(v[7])) as Parameters<typeof scopeKeyOf>[0];
      sources.push({
        family: v[0],
        source_ref: v[1],
        source_version: v[2],
        author_id: v[3],
        scope_key: scopeKeyOf(body),
        tenant_id: v[5],
        body,
      });
    } else if (sql.text.includes('INSERT INTO public.exchange_connections'))
      connections.push({
        connection: v[0],
        evidence: JSON.parse(String(v[3])) as unknown,
      });
    else if (sql.text.includes('INSERT INTO public.exchange_schema_versions'))
      schemas.push({ connection: v[0], version: v[1], status: 'draft' });
    else if (sql.text.includes('INSERT INTO public.identifier_mappings'))
      mappings.push({
        tenant_id: v[0],
        organization_id: v[1],
        connection: v[2],
        internal_id: v[3],
        effective_from: new Date(v[5] as string | Date),
        effective_to: v[6] === null ? null : new Date(v[6] as string | Date),
        version_no: v[8],
      });
    else return Promise.reject(new Error(`unmodelled write: ${sql.text}`));
    return Promise.resolve(1);
  };

  const profiles = w.db.profiles;
  profiles.rows.push(
    ...[OPERATOR, SECOND_OPERATOR, LABELLED].map((id) => ({
      id,
      tenant_id: null,
      status: 'active',
    })),
  );
  w.db.user_roles.rows.push({
    id: randomUUID(),
    user_id: LABELLED,
    tenant_id: null,
    organization_id: null,
    role: 'platform_admin',
  });
  for (const principal_id of [OPERATOR, SECOND_OPERATOR])
    w.db.access_grants.rows.push({
      id: randomUUID(),
      tenant_id: null,
      organization_id: null,
      scope_kind: 'PLATFORM',
      role: 'platform_operator',
      principal_id,
      operations: [],
      status: 'ACTIVE',
      version: 1,
      effective_from: at(-1),
      effective_to: at(1),
    });
  for (const principal_id of [PERSON, OTHER])
    w.nominated({
      principal_id,
      operations: [approverOperation('exchange.external_identifiers')],
    });

  const tx = {
    ...w.db,
    profiles: {
      ...profiles,
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve(profiles.rows.find((r) => r.id === where.id) ?? null),
    },
    exchange_connections: { updateMany: updateMany(connections) },
    exchange_schema_versions: {
      updateMany: updateMany(schemas),
      findFirst: findFirst(schemas),
    },
    identifier_mappings: {
      updateMany: updateMany(mappings),
      findFirst: findFirst(mappings),
    },
    $queryRaw: query,
    $executeRaw: execute,
  };
  const prisma = {
    ...tx,
    $connect: () => Promise.resolve(),
    // Appended facts are rolled back with a failed transaction.
    $transaction: async (work: (client: typeof tx) => Promise<unknown>) => {
      const counts = [sources.length, publications.length];
      const before = [...decisions];
      try {
        return await work(tx);
      } catch (error) {
        sources.splice(counts[0]);
        publications.splice(0, publications.length - counts[1]);
        decisions.splice(0, decisions.length, ...before);
        throw error;
      }
    },
  };
  return {
    prisma,
    connections,
    schemas,
    mappings,
    sources,
    publications,
    decisions,
  };
}

export async function bootCatalogue() {
  const db = catalogueWorld();
  const moduleRef = await Test.createTestingModule({
    imports: [...APP_GLOBALS, ExportModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({
    logger: false,
  });
  // The session only: who is signed in, as SupabaseGuard would set it.
  app.use(
    (
      req: { headers: Record<string, string>; user?: unknown },
      _res: unknown,
      next: () => void,
    ) => {
      req.user = {
        sub: req.headers['x-sub'],
        tenant_id: req.headers['x-tenant'] ?? null,
      };
      next();
    },
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return { app, ...db };
}
