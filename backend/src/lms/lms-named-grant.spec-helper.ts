/**
 * Test support for the LMS routes held by a named school grant: a grant store
 * that applies the filters the one reader sends (an unknown operator fails),
 * the stateful LMS fake, and the real LmsModule behind a signed-in person.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  Logger,
  ValidationPipe,
  Provider,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseModule } from '../supabase/supabase.module';
import { SupabaseService } from '../supabase/supabase.service';
import { LmsModule } from './lms.module';
import {
  buildFakePrisma,
  seedPublishedAssignment,
} from './lms-model-fake-prisma.spec-helper';

type Row = Record<string, unknown>;

export const TENANT = 'tenant-1';
export const SCHOOL = 'school-x';
export const SIBLING = 'school-y';
export const TEACHER = 'u-teacher';
export const ASSIGNMENT = 'a5a5a5a5-a5a5-4a5a-8a5a-a5a5a5a5a5a5';
export const intent = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const table = (rows: Row[]) => {
  const found = ({ where, take }: { where: Row; take?: number }) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  return {
    rows,
    findMany: (query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
};

// Fixed instants: a suite may freeze the clock, and a grant built when the file
// loads must be in force at whatever instant the case then runs.
const STARTED = new Date('2026-01-01T00:00:00Z');
const ENDED = new Date('2026-02-01T00:00:00Z');

/** A live named grant of one capability; a test changes one fact of it. */
export const namedGrant = (capability: string, overrides: Row = {}): Row => ({
  id: `named-${capability}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: TEACHER,
  role: null,
  operations: [capability],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: STARTED,
  effective_to: null,
  ...overrides,
});

/** The staff role grant that makes the person a member of the school. */
export const staffGrant = (overrides: Row = {}): Row =>
  namedGrant('staff', {
    id: 'member',
    role: 'teacher',
    operations: [],
    ...overrides,
  });

/** The four tables the reader reads, for one person and two schools. */
export function grantTables(
  grants: Row[],
  revocations: Row[] = [],
  ids = { tenant: TENANT, person: TEACHER, schools: [SCHOOL, SIBLING] },
) {
  return {
    access_grants: table(grants),
    access_grant_revocations: table(revocations),
    profiles: table([
      {
        id: ids.person,
        tenant_id: ids.tenant,
        status: 'active',
        archived_at: null,
      },
    ]),
    organizations: table(
      ids.schools.map((id) => ({
        id,
        tenant_id: ids.tenant,
        type: 'school',
        is_active: true,
        archived_at: null,
        schools: { tenant_id: ids.tenant, is_active: true },
        parent_organization_id: null,
        organizations: null,
      })),
    ),
  };
}

/** The denial lines written while `act` runs (feature 06: one per refusal). */
export async function denialsDuring<T>(
  act: () => Promise<T>,
): Promise<{ result: T; denials: number }> {
  const warn = jest.spyOn(Logger.prototype, 'warn');
  const result = await act();
  const denials = warn.mock.calls.filter((call) =>
    String(call[0]).includes('"event":"authz_denied"'),
  ).length;
  warn.mockRestore();
  return { result, denials };
}

/**
 * The refusals every binding shows, each one fact away from the admitting set
 * of a staff role grant and a named grant of `capability`.
 */
export function refusals(
  capability: string,
  member: Row = staffGrant(),
  named: Row = namedGrant(capability),
): [
  string,
  { grants: Row[]; revocations?: Row[]; signed?: Partial<Signed> },
][] {
  const one = (fact: Row) => ({ grants: [member, { ...named, ...fact }] });
  return [
    ['no named grant', { grants: [member] }],
    [
      'an administrator without a named grant',
      { grants: [{ ...member, role: 'school_administrator' }] },
    ],
    [
      'a grant of another capability',
      one({
        operations: [
          capability === 'lms.quiz.author'
            ? 'lms.quiz.publish'
            : 'lms.quiz.author',
        ],
      }),
    ],
    ['a grant at the sibling school', one({ organization_id: SIBLING })],
    ['a grant of another tenant', one({ tenant_id: 'tenant-2' })],
    ['an ended grant', one({ effective_to: ENDED })],
    [
      'a revoked grant',
      {
        grants: [member, named],
        revocations: [{ grant_id: named.id, tenant_id: named.tenant_id }],
      },
    ],
    ['a delegable grant', one({ delegable: true })],
    ['a named grant to a person who is not school staff', { grants: [named] }],
    [
      'an impersonated request',
      { grants: [member, named], signed: { actorSub: 'support-1' } },
    ],
  ];
}

/** The stateful LMS fake with one published assignment of SCHOOL. */
export function lmsWorld(grants: Row[] = [], revocations: Row[] = []) {
  const { prisma, tables } = buildFakePrisma();
  seedPublishedAssignment(tables);
  for (const each of Object.values(tables))
    for (const row of (each as { rows: Row[] }).rows)
      for (const key of Object.keys(row))
        if (row[key] === 'asg-1') row[key] = ASSIGNMENT;
  // The routes parse an attempt id as a uuid; the fake numbers its rows.
  const attempts = tables.lms_assignment_attempts;
  const create = attempts.create;
  attempts.create = jest.fn((args, journal) =>
    create({ data: { id: randomUUID(), ...args.data } }, journal),
  );
  Object.assign(tables.lms_assignments.rows[0], {
    created_at: new Date('2026-09-01T00:00:00Z'),
    updated_at: new Date('2026-09-01T00:00:00Z'),
  });
  // What an extension reads from the published policy it supersedes.
  Object.assign(tables.lms_assignment_policy_versions.rows[0], {
    max_score: '100',
    score_unit: 'points',
    score_precision: 0,
    due_local: new Date('2026-11-20T14:00:00Z'),
    accommodation_rule_ref: 'a0000000-0000-4000-8000-0000000acc01',
    extension_rule_ref: 'rule-e',
    lateness_rule_ref: 'rule-l',
    correction_rule_ref: 'rule-c',
    appeal_rule_ref: 'rule-p',
  });
  const reader = grantTables(grants, revocations);
  // The reader reads schools and people from its own tables; every other read
  // stays with the LMS fake.
  const client: Record<string, unknown> = Object.assign(prisma, {
    access_grants: reader.access_grants,
    access_grant_revocations: reader.access_grant_revocations,
    // The LMS release projection enables the assessment capability.
    lms_capability_profile: {
      findMany: () =>
        Promise.resolve([
          { capability: 'assessment', enabled: true, outcome_id: 'outcome-1' },
        ]),
    },
  });
  client.organizations = reader.organizations;
  client.profiles = Object.assign(Object.create(tables.profiles), {
    findFirst: reader.profiles.findFirst,
  });
  return { prisma: client, tables, reader };
}

export interface Signed {
  sub: string;
  actorSub?: string;
  impersonationSessionId?: string;
}

/**
 * What RolesGuard's principal snapshot reads. No user_roles row unless a test
 * supplies one: an invited staff member holds access_grants rows only.
 */
export function withPrincipalReads(
  prisma: object,
  labels: Row[] = [],
  at: { tenant: string; school: string } = { tenant: TENANT, school: SCHOOL },
): object {
  const reads = requestSnapshotReads({
    tenantId: at.tenant,
    organizationId: at.school,
    roles: labels as never,
  });
  const client = prisma as Record<string, unknown>;
  for (const [key, value] of Object.entries(reads))
    if (!(key in client)) client[key] = value;
  client.user_roles = reads.user_roles;
  const stored = client.profiles as {
    findUnique?: (query: unknown) => unknown;
  };
  client.profiles = Object.assign(Object.create(stored ?? {}), {
    findUnique: async (query: unknown) => ({
      tenant_id: at.tenant,
      organization_id: at.school,
      status: 'active',
      updated_at: new Date('2026-01-01T00:00:00Z'),
      must_change_password: false,
      ...((await stored?.findUnique?.(query)) as Row | null),
    }),
  });
  return client;
}

/**
 * The real LmsModule with its real guards; only the database and the sign-in are
 * replaced. No role row and no role is injected.
 */
export async function bootLmsRoutes(
  prisma: object,
  person: Signed,
  labels: Row[] = [],
  providers: Provider[] = [],
): Promise<INestApplication> {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { tenant_id: TENANT, ...person };
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      SupabaseModule,
      LmsModule,
    ],
    providers,
  })
    .overrideProvider(PrismaService)
    .useValue(withPrincipalReads(prisma, labels))
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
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
