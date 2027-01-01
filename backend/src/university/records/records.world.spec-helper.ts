/**
 * An in-memory school for the record routes: real module, guard, named-approver
 * check, draft flow, idempotency and response envelope. SupabaseGuard is
 * replaced only to say who is signed in and take that request's snapshot; Prisma
 * is a double. No user_roles row exists.
 */
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuditService } from '../../audit/audit.service';
import { requestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import { ResponseInterceptor } from '../../common/interceptors/response.interceptor';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { RECORD_APPROVERS, type RecordFamily } from './records.families';
import { UniversityRecordsModule } from './records.module';

export type Row = Record<string, unknown>;

type Comparable = number | string | Date;
interface Query {
  where?: Row;
  orderBy?: Row | Row[];
  distinct?: string[];
  take?: number;
}

export const TENANT = 'a0000000-0000-4000-8000-00000000000a';
export const OTHER_TENANT = 'a0000000-0000-4000-8000-0000000000ff';
export const SCHOOL = 'b0000000-0000-4000-8000-00000000000b';
export const SIBLING = 'c0000000-0000-4000-8000-00000000000c';
export const DRAFTER = 'd0000000-0000-4000-8000-00000000000d';
export const APPROVER = 'd0000000-0000-4000-8000-00000000000e';
export const SESSION = 'f0000000-0000-4000-8000-000000000001';
export const STAFF = 'e0000000-0000-4000-8000-000000000001';
export const STUDENT = 'e0000000-0000-4000-8000-000000000002';
export const COURSE_VERSION = 'e0000000-0000-4000-8000-000000000003';

const compare = (a: unknown, b: unknown) => {
  const [x, y] = [a as Comparable, b as Comparable];
  return x < y ? -1 : x > y ? 1 : 0;
};

function matches(row: Row, where: object = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value: unknown = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    // A relation filter: match inside the related row.
    const isRelation =
      value !== null && typeof value === 'object' && !Array.isArray(value);
    if (isRelation && !(value instanceof Date) && !('equals' in condition))
      return matches(
        value as Row,
        ((condition as Row).is ?? condition) as object,
      );
    return Object.entries(condition as Row).every(([op, bound]) => {
      if (bound === undefined) return true;
      if (op === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      if (op === 'in') return (bound as unknown[]).includes(value);
      if (op === 'not') return value !== bound;
      if (op === 'lte') return value !== null && compare(value, bound) <= 0;
      if (op === 'gt') return value !== null && compare(value, bound) > 0;
      const list = (value ?? []) as unknown[];
      if (op === 'isEmpty') return (list.length === 0) === bound;
      if (op === 'hasSome')
        return (bound as unknown[]).some((b) => list.includes(b));
      if (op === 'has') return list.includes(bound);
      throw new Error(`unmodelled operator ${op}`);
    });
  });
}

interface Write {
  where: Row;
  data: Row;
}

let made = 0;
const newId = () =>
  `f0000000-0000-4000-8000-${String(++made).padStart(12, '0')}`;

export function table(rows: Row[] = [], unique: string[] = []) {
  const found = (q: Query = {}) => {
    let out = rows.filter((row) => matches(row, q.where));
    const order = [q.orderBy ?? []].flat();
    for (const by of [...order].reverse()) {
      const [key, dir] = Object.entries(by)[0];
      out = [...out].sort(
        (a, b) => compare(a[key], b[key]) * (dir === 'desc' ? -1 : 1),
      );
    }
    const distinct = q.distinct?.[0];
    if (distinct)
      out = out.filter(
        (row, i) => out.findIndex((o) => o[distinct] === row[distinct]) === i,
      );
    return out.slice(0, q.take);
  };
  const duplicate = (data: Row) =>
    unique.length > 0 &&
    rows.some((row) => unique.every((key) => row[key] === data[key]));
  return {
    rows,
    findMany: (q?: Query) => Promise.resolve(found(q)),
    findFirst: (q?: Query) => Promise.resolve(found(q)[0] ?? null),
    findUnique: (q?: Query) => Promise.resolve(found(q)[0] ?? null),
    count: (q?: Query) => Promise.resolve(found(q).length),
    create: ({ data }: { data: Row }) => {
      if (duplicate(data))
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      const row = { id: newId(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    },
    update: ({ where, data }: Write) => {
      const row = rows.find((r) => matches(r, where))!;
      Object.assign(row, data);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: Write) => {
      const hit = rows.filter((row) => matches(row, where));
      hit.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hit.length });
    },
    deleteMany: ({ where }: { where: Row }) => {
      const hit = rows.filter((row) => matches(row, where));
      hit.forEach((row) => rows.splice(rows.indexOf(row), 1));
      return Promise.resolve({ count: hit.length });
    },
  };
}

const schoolRow = (id: string): Row => ({
  id,
  name: `School ${id.slice(-1)}`,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  parent_organization_id: null,
  schools: { tenant_id: TENANT, is_active: true },
});

let seq = 0;
export const grant = (principal: string, over: Row = {}): Row => ({
  id: `grant-${String(++seq).padStart(4, '0')}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: principal,
  granted_by: 'granter',
  role: null,
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date(Date.now() - 60_000),
  effective_to: null,
  ...over,
});

/** A nomination as the approver routes store it: one operation, no role. */
export const nomination = (
  principal: string,
  family: RecordFamily,
  over: Row = {},
) =>
  grant(principal, {
    operations: [`school.named_approver.${RECORD_APPROVERS[family]}`],
    ...over,
  });

const LEAF = { tenant_id: TENANT, organization_id: SCHOOL };

export interface World {
  who: { sub: string; tenant: string; support: boolean };
  /** The session's second factor, as the database would answer now. */
  elevated: boolean;
  /** Runs while the writing transaction waits for the school lock. */
  onLock: (() => void) | null;
  prisma: PrismaDouble;
}

type Table = ReturnType<typeof table>;

export interface PrismaDouble
  extends
    Omit<
      ReturnType<typeof requestSnapshotReads>,
      'profiles' | '$queryRaw' | TableName
    >,
    Record<TableName, Table> {
  profiles: ReturnType<typeof requestSnapshotReads>['profiles'] & {
    findFirst: () => Promise<Row>;
    findMany: () => Promise<Row[]>;
  };
  $executeRaw: () => Promise<number>;
  $queryRaw: (query: RawQuery, ...rest: unknown[]) => unknown;
  $transaction: (run: (tx: unknown) => Promise<unknown>) => Promise<unknown>;
}

type RawQuery = TemplateStringsArray | { strings: string[]; values: unknown[] };

type TableName =
  | 'user_roles'
  | 'access_grants'
  | 'access_grant_revocations'
  | 'access_duty_conflicts'
  | 'organizations'
  | 'staff'
  | 'students'
  | 'tertiary_programme_versions'
  | 'tertiary_course_versions'
  | 'tertiary_lecturer_qualifications'
  | 'tertiary_delivery_providers'
  | 'tertiary_achievement_evidence'
  | 'tertiary_prerequisite_waivers'
  | 'tvet_rule_drafts'
  | 'tvet_rule_draft_endings'
  | 'tvet_rule_draft_intents'
  | 'audit_logs'
  | 'idempotency_keys';

export function world(): World {
  const state = {
    who: { sub: DRAFTER, tenant: TENANT, support: false },
    elevated: true,
    onLock: null,
  } as World;
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const prisma = {
    ...reads,
    user_roles: table(),
    access_grants: table([
      grant(DRAFTER, { role: 'teacher' }),
      grant(APPROVER, { role: 'teacher' }),
    ]),
    access_grant_revocations: table(),
    access_duty_conflicts: table(),
    organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
    profiles: {
      ...reads.profiles,
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
      findMany: () => Promise.resolve([]),
    },
    staff: table([
      {
        ...LEAF,
        id: STAFF,
        staff_number: 'S-1',
        user_id: 'someone-else',
        profile_id: null,
        deleted_at: null,
      },
    ]),
    students: table([
      {
        ...LEAF,
        id: STUDENT,
        admission_number: 'A-1',
        first_name: 'Test',
        last_name: 'Learner',
        profile_id: null,
        deleted_at: null,
      },
    ]),
    tertiary_programme_versions: table([
      { ...LEAF, id: newId(), programme_key: 'BSC', version: 1 },
    ]),
    tertiary_course_versions: table([
      {
        ...LEAF,
        id: COURSE_VERSION,
        course_key: 'MTH201',
        version: 3,
        prerequisites: ['MTH101'],
      },
      {
        ...LEAF,
        id: newId(),
        course_key: 'MTH101',
        version: 1,
        prerequisites: [],
      },
    ]),
    tertiary_lecturer_qualifications: table(),
    tertiary_delivery_providers: table(),
    tertiary_achievement_evidence: table(),
    tertiary_prerequisite_waivers: table(),
    tvet_rule_drafts: table(),
    tvet_rule_draft_endings: table([], ['draft_id']),
    tvet_rule_draft_intents: table([], ['tenant_id', 'intent_id']),
    audit_logs: table(),
    idempotency_keys: table([], ['key', 'tenant_id']),
  } as unknown as PrismaDouble;
  let drafted = 0;
  const createDraft = prisma.tvet_rule_drafts.create;
  prisma.tvet_rule_drafts.create = ({ data }: { data: Row }) =>
    createDraft({ data: { ...data, seq: ++drafted } });
  prisma.$executeRaw = () => {
    state.onLock?.();
    return Promise.resolve(1);
  };
  prisma.$queryRaw = (query, ...rest) => {
    const text = ('strings' in query ? query.strings : query).join('?');
    // The provider's session row, which production reads on every request.
    if (text.includes('auth.sessions'))
      return Promise.resolve([{ not_after: null }]);
    // No published duty-pair rule.
    if (text.includes('access_duty_')) return Promise.resolve([]);
    if (text.includes('auth_mfa_elevations'))
      return Promise.resolve(
        state.elevated
          ? [
              {
                factor_id: 'factor-1',
                elevated_at: new Date(),
                principal_epoch: 0,
                has_verified_factor: true,
              },
            ]
          : [],
      );
    if (text.includes('clock_timestamp'))
      return Promise.resolve([
        { epoch_ms: Date.now(), isolation: 'read committed' },
      ]);
    if (text.includes('FROM public.tvet_rule_drafts d'))
      return Promise.resolve(
        pending(prisma, 'strings' in query ? query.values : rest),
      );
    const double = reads as unknown as Pick<PrismaDouble, '$queryRaw'>;
    return double.$queryRaw(query, ...rest);
  };
  // A transaction client has no $connect; the writes are not rolled back.
  prisma.$transaction = (run: (tx: unknown) => Promise<unknown>) => run(prisma);
  state.prisma = prisma;
  return state;
}

/** The pending-drafts statement, answered from the same rows. */
function pending(prisma: PrismaDouble, values: unknown[]): Row[] {
  const [tenant, school, family] = values.filter(
    (v): v is string => typeof v === 'string',
  );
  const versions: Record<string, TableName> = {
    lecturer_qualification: 'tertiary_lecturer_qualifications',
    delivery_provider: 'tertiary_delivery_providers',
    achievement_evidence: 'tertiary_achievement_evidence',
    prerequisite_waiver: 'tertiary_prerequisite_waivers',
  };
  const published = prisma[versions[family]].rows;
  return prisma.tvet_rule_drafts.rows
    .filter(
      (d: Row) =>
        d.tenant_id === tenant &&
        d.organization_id === school &&
        d.family === family &&
        !published.some((v) => v.draft_id === d.id) &&
        !prisma.tvet_rule_draft_endings.rows.some(
          (e: Row) => e.draft_id === d.id,
        ),
    )
    .map((d: Row) => ({
      ...d,
      latest_version_no: Math.max(
        0,
        ...published
          .filter((v) => v.subject_id === d.subject_id)
          .map((v) => Number(v.version_no ?? v.achievement_version)),
      ),
      superseded: prisma.tvet_rule_drafts.rows.some(
        (n: Row) => n.subject_id === d.subject_id && compare(n.seq, d.seq) > 0,
      ),
    }));
}

export async function appOf(state: World): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, UniversityRecordsModule],
    providers: [
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    ],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(state.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user?: object }>();
        const { sub, tenant, support } = state.who;
        req.user = {
          sub,
          tenant_id: tenant,
          sessionId: SESSION,
          ...(support ? { actorSub: 'support-person' } : {}),
        };
        state.prisma.profiles.findUnique.mockResolvedValue({
          tenant_id: tenant,
          organization_id: SCHOOL,
          status: 'active',
          updated_at: new Date(),
          must_change_password: false,
        });
        await requestAuthorizationSnapshot(state.prisma as never, req, {
          subjectId: sub,
          sessionId: SESSION,
        });
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return app;
}
