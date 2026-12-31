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

  /** The governed tables, held as the columns each statement names. */
  const storeOf = (table: string) =>
    table.endsWith('_decisions')
      ? decisions
      : table.endsWith('_sources')
        ? sources
        : publications;
  const tableOf = (sql: Sql) =>
    /(?:INTO|FROM) public\.(governed\w+)/.exec(sql.text)?.[1] ?? '';
  const inserted = (sql: Sql): Row => {
    const columns = /\(([^)]*)\)\s+VALUES/.exec(sql.text)?.[1] ?? '';
    return Object.fromEntries([
      ['table', tableOf(sql)],
      ...columns
        .split(',')
        .map((column, i): [string, unknown] => [column.trim(), sql.values[i]]),
    ]);
  };
  const selected = (sql: Sql): Row[] => {
    const table = tableOf(sql);
    const literal = /\bfamily = '(\w+)'/.exec(sql.text)?.[1];
    return storeOf(table).filter(
      (row) =>
        row.table === table &&
        (literal === undefined || row.family === literal) &&
        fits(sql, row, [
          ...KEY,
          'author_id',
          'tenant_id',
          'organization_id',
          'catalogue_key',
          'id',
        ]),
    );
  };

  const query = (sql: Sql): Promise<unknown[]> => {
    const v = sql.values;
    const text = sql.text;
    if (text.includes('clock_timestamp')) return w.db.$queryRaw(sql);
    if (text.includes('INSERT INTO public.governed')) {
      const row: Row = { id: randomUUID(), ...inserted(sql) };
      storeOf(tableOf(sql)).unshift(row);
      return Promise.resolve([row]);
    }
    if (tableOf(sql)) {
      const found = selected(sql);
      const digest = /source_digest = \$(\d+) AS matches/.exec(text);
      return Promise.resolve(
        digest
          ? found.map((r) => ({
              ...r,
              matches: r.source_digest === v[Number(digest[1]) - 1],
            }))
          : found.slice(0, 1),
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
    if (sql.text.includes('INSERT INTO public.governed')) {
      sources.unshift(inserted(sql));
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
        sources.splice(0, sources.length - counts[0]);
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
  // The session only: who is signed in, as SupabaseGuard would set it. A
  // tenant-less request arrives on the portal's cookie channel.
  app.use(
    (
      req: {
        headers: Record<string, string>;
        user?: unknown;
        __bff?: boolean;
      },
      _res: unknown,
      next: () => void,
    ) => {
      req.user = {
        sub: req.headers['x-sub'],
        tenant_id: req.headers['x-tenant'] ?? null,
        impersonationSessionId: req.headers['x-support-session'],
      };
      req.__bff = req.headers['x-tenant'] === undefined;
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
