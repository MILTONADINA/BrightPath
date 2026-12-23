/**
 * Test support for the LMS routes held by a named school grant: a grant store
 * that applies the filters the one reader sends (an unknown operator fails),
 * the stateful LMS fake, and the real LmsModule behind a signed-in person.
 */
import {
  CanActivate,
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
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

const at = (days: number) => new Date(Date.now() + days * 86_400_000);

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
  effective_from: at(-30),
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

/** The four tables the reader reads, for one person at one school. */
export function grantTables(grants: Row[], revocations: Row[] = []) {
  return {
    access_grants: table(grants),
    access_grant_revocations: table(revocations),
    profiles: table([
      { id: TEACHER, tenant_id: TENANT, status: 'active', archived_at: null },
    ]),
    organizations: table(
      [SCHOOL, SIBLING].map((id) => ({
        id,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        schools: { tenant_id: TENANT, is_active: true },
        parent_organization_id: null,
        organizations: null,
      })),
    ),
  };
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
  const reader = grantTables(grants, revocations);
  const client = Object.assign(prisma as object, {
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
  // The reader's own reads of people and schools carry an `AND` or `OR` form.
  const own = client as unknown as Record<string, unknown>;
  own.organizations = {
    ...(own.organizations as object),
    findFirst: reader.organizations.findFirst,
  };
  const people = own.profiles as { findFirst?: unknown };
  own.profiles = Object.assign(Object.create(people) as object, {
    findFirst: reader.profiles.findFirst,
  });
  return { prisma: client, tables, reader };
}

export interface Signed {
  sub: string;
  actorSub?: string;
  impersonationSessionId?: string;
}

/** The real LmsModule; only the database and the sign-in are replaced. */
export async function bootLmsRoutes(
  prisma: object,
  person: Signed,
): Promise<INestApplication> {
  const signIn: CanActivate = {
    canActivate: (context: ExecutionContext) => {
      const req = context.switchToHttp().getRequest<Record<string, unknown>>();
      req.user = { tenant_id: TENANT, ...person };
      req.tenantId = TENANT;
      req.authorizedRoleRows = [{ role: 'admin', organization_id: null }];
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      SupabaseModule,
      LmsModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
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
