/**
 * The grant-only world of the payroll route specs (D29-GRANTS): the real staff
 * module is booted; only the database, authentication, step-up reader and limit
 * counter are replaced. No role label row exists.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { EncryptionService } from '../../common/encryption.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { StaffModule } from '../staff.module';
import { memoryPayrollPrisma } from './payroll-memory-prisma.fixture';
import { PAYROLL_PRINCIPAL_COUNTER } from './payroll-principal-limit';
import { PAYROLL_STEP_UP_READER } from './payroll-step-up';
import {
  createRunDto,
  memoryPrincipalCounter,
  ORG,
  OTHER_ORG,
  seedPayrollStaff,
  seedStoredPayroll,
  testEncryption,
} from './payroll-test-fixture';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
export const PREPARER = '30000000-0000-4000-8000-000000000001';
export const APPROVER = '30000000-0000-4000-8000-000000000002';
export const OFFICER = '30000000-0000-4000-8000-000000000003';
export const ADMIN = '30000000-0000-4000-8000-000000000004';
export const SIBLING_PREPARER = '30000000-0000-4000-8000-000000000005';
export const PAST = new Date('2020-01-01T00:00:00Z');

type Row = Record<string, unknown>;

/** Applies the filters the readers send; an unknown operator fails the test. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return [condition as Row | Row[]].flat().every((c) => matches(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => matches(row, c));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    return Object.entries(condition as Row).every(([operator, bound]) => {
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'equals')
        return JSON.stringify(value) === JSON.stringify(bound);
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as never) > (bound as never);
      if (operator === 'not') return value !== bound;
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

function table(rows: Row[] = []) {
  const found = (query: { where?: Row; take?: number; distinct?: string[] }) =>
    rows.filter((row) => matches(row, query.where)).slice(0, query.take);
  return {
    rows,
    findMany: (query: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    findUnique: (query: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
}

/** The payroll tables plus the grant store of a tenant with two schools. */
export function world() {
  const db = memoryPayrollPrisma();
  seedPayrollStaff(db);
  for (const row of db.__tables.staff) row.tenant_id = TENANT;
  seedStoredPayroll(db, createRunDto(), TENANT);
  db.__tables.staff.push({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: OTHER_ORG,
    deleted_at: null,
  });
  const school = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    schools: { tenant_id: TENANT, is_active: true },
    parent_organization_id: null,
    organizations: null,
  });
  const people = [PREPARER, APPROVER, OFFICER, ADMIN, SIBLING_PREPARER];
  const grants = table();
  const revocations = table();
  Object.assign(db, {
    access_grants: grants,
    access_grant_revocations: revocations,
    access_duty_conflicts: table(),
    platform_grant_revocations: table(),
    organizations: table([school(ORG), school(OTHER_ORG)]),
    profiles: table(
      people.map((id) => ({
        id,
        tenant_id: TENANT,
        status: 'active',
        archived_at: null,
      })),
    ),
    // Operator chain: no role label row exists; only access_grants admits.
    user_roles: table(),
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (query: unknown) =>
      Promise.resolve(
        Array.isArray(query)
          ? []
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
  });
  const grant = (principal: string, overrides: Row = {}) => {
    const row: Row = {
      id: randomUUID(),
      tenant_id: TENANT,
      organization_id: ORG,
      scope_kind: 'SCHOOL',
      principal_id: principal,
      role: null,
      operations: [],
      purposes: [],
      delegable: false,
      mfa_condition: 'REQUIRED',
      status: 'ACTIVE',
      effective_from: PAST,
      effective_to: null,
      ...overrides,
    };
    grants.rows.push(row);
    return row;
  };
  // Staff membership: a live staff role grant at the school.
  const member = (principal: string, school = ORG) =>
    grant(principal, {
      organization_id: school,
      role: 'teacher',
      operations: [],
      mfa_condition: 'NONE',
    });
  for (const person of [PREPARER, APPROVER, OFFICER]) member(person);
  member(SIBLING_PREPARER, OTHER_ORG);
  return {
    db,
    grant,
    named: (principal: string, capability: string, overrides: Row = {}) =>
      grant(principal, { operations: [capability], ...overrides }),
    revoke: (row: Row) =>
      revocations.rows.push({
        tenant_id: row.tenant_id,
        organization_id: row.organization_id,
        grant_id: row.id,
      }),
  };
}

export type World = ReturnType<typeof world>;

export async function boot(
  w: World,
  validate = false,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      PrismaModule,
      StaffModule,
    ],
  })
    .useMocker((token) =>
      token === ConfigService
        ? { get: () => undefined }
        : token === EncryptionService
          ? testEncryption()
          : {},
    )
    .overrideProvider(PrismaService)
    .useValue(w.db)
    .overrideProvider(SupabaseService)
    .useValue({})
    .overrideProvider(PAYROLL_STEP_UP_READER)
    .useValue({
      latestReauthAt: () => Promise.resolve(new Date().toISOString()),
    })
    .overrideProvider(PAYROLL_PRINCIPAL_COUNTER)
    .useValue(memoryPrincipalCounter())
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const r = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        r.user = {
          sub: r.headers['x-principal'],
          tenant_id: TENANT,
          sessionId: 'session-under-test',
          actorSub: r.headers['x-impersonator'],
        };
        attachSnapshot(r, {
          assurance: r.headers['x-assurance'] ?? 'aal2',
        } as Parameters<typeof attachSnapshot>[1]);
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  if (validate) app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

export function call(
  app: INestApplication,
  method: 'get' | 'post',
  path: string,
  principal: string,
  body?: object,
  headers: Record<string, string> = {},
) {
  const sent = request(app.getHttpServer() as App)
    [method](path)
    .set('x-principal', principal)
    .set('Idempotency-Key', randomUUID());
  for (const [name, value] of Object.entries(headers)) sent.set(name, value);
  return body ? sent.send(body) : sent;
}
