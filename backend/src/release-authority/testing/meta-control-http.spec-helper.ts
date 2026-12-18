/**
 * INV-AUTHZ-202 harness: the complete AppModule with every global and route
 * guard as wired in production, a Prisma double that records every write, and
 * a request-scoped recorder that marks a request whose guard chain admitted it.
 *
 * Global interceptors run after every guard and before any pipe or handler, so
 * `admitted` is exactly "the guard chain said yes", independent of whether a
 * DTO pipe would later refuse the empty fixture body. Handlers are never
 * replaced: a request the guards admit reaches real code, and the write
 * recorder sees any Prisma mutation it attempts.
 */
import 'reflect-metadata';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  RequestMethod,
  type CallHandler,
  type ExecutionContext,
  type INestApplication,
  type NestInterceptor,
  type Type,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import type { Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { configureApp } from '../../app-setup';
import { readModuleGraph } from '../../release-artifact/release-artifact-graph';
import { SearchService } from '../../search/search.service';
import { AbuseBudgetService } from '../../common/abuse-budget/abuse-budget.service';
import { BFF_WEB_SESSION_RUNTIME } from '../../auth/bff-web-session.token';
import { IS_PUBLIC_KEY } from '../../auth/public.decorator';
import { controlPlaneHttpSession } from './control-plane-http.fixtures';

const WRITE_METHODS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
]);

export const META_FIXTURE_ID = '00000000-0000-4000-8000-0000000000aa';

/** No environment file, network client or production credential is read. */
export function isolateMetaControlEnvironment(): void {
  const configForRoot = ConfigModule.forRoot.bind(ConfigModule);
  jest
    .spyOn(ConfigModule, 'forRoot')
    .mockImplementation((options) =>
      configForRoot({ ...options, ignoreEnvFile: true }),
    );
  Object.assign(process.env, {
    NODE_ENV: 'test',
    BFF_WEB_SESSION_ENABLED: 'true',
    BFF_IDLE_TIMEOUT_SECONDS: '1800',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
    BFF_SESSION_ACTIVE_KEY_ID: 'test',
    BFF_SESSION_KEYS: 'test',
    BFF_HANDLE_KEY_TEST: Buffer.alloc(32, 11).toString('base64url'),
    BFF_ENCRYPTION_KEY_TEST: Buffer.alloc(32, 12).toString('base64url'),
    BFF_PORTAL_ORIGIN: 'https://portal.example.org',
    SUPABASE_ANON_KEY: 'meta-test-anon-key',
    AUTH_JWKS_VALIDATION: 'dual',
    AUTH_HOOK_SECRET: 'meta-test-hook-secret',
    DATABASE_URL: 'postgresql://test:test@127.0.0.1:1/test?connect_timeout=1',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'meta-test-service-role',
    SUPABASE_JWT_SECRET: 'meta-test-user-jwt-secret-32-characters!',
    ENCRYPTION_KEY: 'meta-test-encryption-key-32-characters!!',
    EVENT_FEED_CURSOR_SECRET: 'meta-test-cursor-secret-32-characters!!',
    FRONTEND_URL: 'http://localhost:8080',
    CRON_SECRET: 'm'.repeat(48),
  });
}

export interface MountedRoute {
  readonly method: string;
  readonly path: string;
  readonly controller: string;
  readonly handler: string;
  readonly isPublic: boolean;
}

export function mountedRoutes(appModule: Type<unknown>): MountedRoute[] {
  return readModuleGraph(appModule).controllers.flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
      const handler: unknown = Reflect.get(controller.prototype, name);
      if (
        typeof handler !== 'function' ||
        Reflect.getMetadata(METHOD_METADATA, handler) === undefined
      )
        return [];
      const prefix: unknown = Reflect.getMetadata(PATH_METADATA, controller);
      const path: unknown = Reflect.getMetadata(PATH_METADATA, handler);
      const method =
        RequestMethod[
          Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod
        ];
      const isPublic =
        Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true ||
        Reflect.getMetadata(IS_PUBLIC_KEY, controller) === true;
      return [
        {
          method,
          path:
            '/' +
            ['api/v1', prefix, path]
              .map((part) => String(part).replace(/^\/+|\/+$/g, ''))
              .filter(Boolean)
              .join('/'),
          controller: controller.name,
          handler: name,
          isPublic,
        },
      ];
    }),
  );
}

/** Records the request that passed every guard (interceptors run after guards). */
class AdmissionRecorder implements NestInterceptor {
  constructor(private readonly admitted: string[]) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{ url: string }>();
    this.admitted.push(req.url);
    return next.handle();
  }
}

/** One recorded write: in the guard phase (before admission) or the handler phase. */
export interface RecordedWrite {
  readonly target: string;
  readonly phase: 'guard' | 'handler';
  /** JSON of the delegate arguments, or the raw SQL text plus its values. */
  readonly detail: string;
}

export interface MetaControlHarness {
  readonly app: INestApplication;
  readonly admitted: string[];
  readonly writes: RecordedWrite[];
  readonly callerId: string;
  readonly releaseControlHeaders: Record<string, string>;
}

const RAW_WRITE =
  /\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:public\.)?"?([a-z_]+)/i;

export const FOREIGN_TENANT_ID = '00000000-0000-4000-8000-0000000000bb';
/** A row of ANOTHER tenant: a handler that reaches a write with it lacks a predicate. */
export function foreignRow(): Record<string, unknown> {
  return {
    id: META_FIXTURE_ID,
    tenant_id: FOREIGN_TENANT_ID,
    school_id: FOREIGN_TENANT_ID,
    organization_id: FOREIGN_TENANT_ID,
    user_id: META_FIXTURE_ID,
    status: 'active',
    is_active: true,
    created_at: new Date(0),
    updated_at: new Date(0),
  };
}

/**
 * Would a real database return the foreign row for this predicate? A predicate
 * that names the caller anywhere (its own user/profile id) or pins a scope
 * column to a value the foreign row does not hold excludes it; anything else
 * (id-only, an omitted or `undefined` tenant predicate) would still find it.
 */
export function foreignRowMatches(where: unknown, callerId: string): boolean {
  if (where === null || where === undefined) return true;
  if (JSON.stringify(where).includes(callerId)) return false;
  if (typeof where !== 'object') return true;
  const row = foreignRow();
  for (const [key, value] of Object.entries(where as Record<string, unknown>)) {
    if (key === 'AND' && Array.isArray(value))
      if (!value.every((part) => foreignRowMatches(part, callerId)))
        return false;
    if (key === 'OR' && Array.isArray(value))
      if (!value.some((part) => foreignRowMatches(part, callerId)))
        return false;
    if (!(key in row) || value === undefined) continue;
    if (value === null || typeof value !== 'object') {
      if (row[key] !== value) return false;
    }
  }
  return true;
}

/** JSON that never throws on BigInt or a cycle; enough to search for an id. */
function safeJson(value: unknown): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item === 'bigint') return item.toString();
    if (item && typeof item === 'object') {
      if (seen.has(item)) return '[cycle]';
      seen.add(item);
    }
    return item;
  });
}

/** Bound values of a Prisma.Sql statement (a tagged template passes them as arguments). */
function rawValues(statement: unknown): unknown[] {
  const values = (statement as { values?: unknown } | null)?.values;
  return Array.isArray(values) ? values : [];
}

/** The SQL text of a tagged-template or Prisma.Sql raw statement. */
export function rawText(statement: unknown): string {
  if (Array.isArray(statement)) return statement.join('?');
  const sql = (statement as { sql?: unknown; strings?: unknown } | null) ?? {};
  if (typeof sql.sql === 'string') return sql.sql;
  if (Array.isArray(sql.strings)) return sql.strings.join('?');
  return String(statement);
}

export async function startMetaControlHarness(
  appModule: Type<unknown>,
): Promise<MetaControlHarness> {
  const admitted: string[] = [];
  const writes: RecordedWrite[] = [];
  const session = controlPlaneHttpSession();
  const callerId = session.snapshot.subjectId;
  // A live release-control session is MFA stepped up (ADR-007 D-CP-2), so the
  // MFA policy guard passes and the tenant/authorization guards must decide.
  Object.assign(session.snapshot.mfa, {
    factor: {
      id: 'release-control-factor',
      version: 1,
      verifiedAtMs: Date.now(),
    },
  });
  const record = (target: string, detail: string) =>
    writes.push({
      target,
      detail,
      phase: admitted.length > 0 ? 'handler' : 'guard',
    });
  const raw = (statement: unknown, values: unknown[]) => {
    const text = rawText(statement);
    const write = RAW_WRITE.exec(text);
    if (write)
      record(
        `raw:${write[2]}`,
        `${text} ${safeJson([...values, ...rawValues(statement)])}`,
      );
  };
  const delegateFor = (model: string) =>
    new Proxy(
      {},
      {
        get(_target, method) {
          if (method === 'then') return undefined;
          return (...args: unknown[]) => {
            const name = String(method);
            if (WRITE_METHODS.has(name))
              record(`${model}.${name}`, safeJson(args[0] ?? null));
            const where = (args[0] as { where?: unknown } | undefined)?.where;
            // Predicate-aware double: a read returns another tenant's row
            // exactly when a real database would (foreignRowMatches).
            const foreign = foreignRowMatches(where, callerId);
            if (name.startsWith('findMany'))
              return Promise.resolve(foreign ? [foreignRow()] : []);
            if (foreign && name.startsWith('find'))
              return Promise.resolve(foreignRow());
            if (name.startsWith('count')) return Promise.resolve(0);
            if (name.endsWith('Many')) return Promise.resolve({ count: 0 });
            if (WRITE_METHODS.has(name))
              return Promise.resolve({ id: META_FIXTURE_ID });
            return Promise.resolve(null);
          };
        },
      },
    );
  const prisma: object = new Proxy(
    {
      $connect: () => Promise.resolve(),
      $disconnect: () => Promise.resolve(),
      $queryRaw: (statement: unknown, ...values: unknown[]) => {
        raw(statement, values);
        return Promise.resolve([]);
      },
      $queryRawUnsafe: (statement: unknown, ...values: unknown[]) => {
        raw(statement, values);
        return Promise.resolve([]);
      },
      $executeRaw: (statement: unknown, ...values: unknown[]) => {
        raw(statement, values);
        return Promise.resolve(0);
      },
      $executeRawUnsafe: (statement: unknown, ...values: unknown[]) => {
        raw(statement, values);
        return Promise.resolve(0);
      },
      $transaction: (run: unknown) =>
        typeof run === 'function'
          ? (run as (tx: object) => Promise<unknown>)(prisma)
          : Promise.all(run as Promise<unknown>[]),
    },
    {
      get(target, key) {
        if (key === 'then') return undefined;
        const own: unknown = Reflect.get(target, key);
        return own ?? delegateFor(String(key));
      },
    },
  );
  const module = await Test.createTestingModule({ imports: [appModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SearchService)
    .useValue({})
    .overrideProvider(AbuseBudgetService)
    .useValue({ reserve: () => Promise.resolve({ allowed: true }) })
    .overrideProvider(BFF_WEB_SESSION_RUNTIME)
    .useValue({
      policy: session.policy,
      authenticator: session.authenticator,
      lifecycle: {},
      idleMs: 1_800_000,
      subjectReference: {},
    })
    .compile();
  const app = module.createNestApplication({ rawBody: true, logger: false });
  configureApp(app, { skipCors: true });
  app.useGlobalInterceptors(new AdmissionRecorder(admitted));
  await app.init();
  return {
    app,
    admitted,
    writes,
    callerId,
    releaseControlHeaders: session.headers,
  };
}

export function concretePath(path: string): string {
  return path.replace(/:[A-Za-z_]+/g, META_FIXTURE_ID);
}
