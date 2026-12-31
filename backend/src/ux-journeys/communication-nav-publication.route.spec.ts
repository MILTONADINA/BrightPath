/**
 * Feature 09 J010 (PROVISIONAL b1229): over the real GET /me/capabilities route,
 * the stored grant and nomination rows open the audience and quiet-hours ids.
 * Replaced: the database, authentication and the release inputs.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { isDutyRuleRead } from '../auth/duty-conflicts/duty-reads.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { immutableSet } from '../identity/identity-requirement-gate';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { ReleaseAuthorityProfileReader } from '../release-authority/release-authority-profile-read.service';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import { buildProjectionAdmission } from '../release-authority/staging-projection-admission.helper';
import { UxJourneysModule } from '../ux-journeys/ux-journeys.module';

jest.setTimeout(300_000);

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const DRAFTER = '30000000-0000-4000-8000-000000000001';
const SIGNER = '30000000-0000-4000-8000-000000000002';
const TEACHER = '30000000-0000-4000-8000-000000000003';
const MANIFEST = ['BP-GRANT-ISSUE-001'];

const staging: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: immutableSet(MANIFEST as never[]),
  cellOverrides: {},
  projection: buildProjectionAdmission(MANIFEST),
};

type Row = Record<string, unknown>;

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
      if (operator === 'isEmpty')
        return ((value as unknown[]).length === 0) === bound;
      if (operator === 'has') return (value as unknown[]).includes(bound);
      if (operator === 'equals') return value === bound;
      if (operator === 'not') return value !== bound;
      if (operator === 'lte') return (value as Date) <= (bound as Date);
      if (operator === 'gt')
        return value !== null && (value as string) > (bound as string);
      if (operator === 'is')
        return value !== null && matches(value as Row, bound as Row);
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

/** Prisma's array `equals` compares the values; the shared matcher does not. */
const meets = (row: Row, where: Row = {}) => {
  const { operations, ...rest } = where as {
    operations?: { equals: string[] };
  };
  if (!operations) return matches(row, where);
  const held = JSON.stringify(row.operations);
  return held === JSON.stringify(operations.equals) && matches(row, rest);
};

const table = (rows: Row[] = []) => {
  const found = ({ where, take }: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => meets(row, where)).slice(0, take);
  const first = (query?: { where?: Row }) =>
    Promise.resolve(found(query)[0] ?? null);
  return {
    findMany: (query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: first,
    findUnique: first,
  };
};

const grant = (id: string, principal_id: string, over: Row): Row => ({
  id,
  principal_id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  role: null,
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

function database() {
  const profile = (id: string) => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'active',
    archived_at: null,
    updated_at: new Date('2020-01-01T00:00:00Z'),
    must_change_password: false,
  });
  const tables: Record<string, unknown> = {
    access_grants: table([
      // The live staff grant is the membership; no role label row exists.
      grant('staff-1', DRAFTER, { role: 'teacher' }),
      grant('staff-2', SIGNER, { role: 'teacher' }),
      grant('staff-3', TEACHER, { role: 'teacher' }),
      grant('dispatch-1', DRAFTER, { operations: ['communication.dispatch'] }),
      grant('named-1', SIGNER, {
        operations: ['school.named_approver.communication.quiet_hours'],
      }),
    ]),
    organizations: table([
      {
        id: SCHOOL,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        schools: { tenant_id: TENANT, is_active: true },
        parent_organization_id: null,
        organizations: null,
      },
    ]),
    profiles: table([DRAFTER, SIGNER, TEACHER].map(profile)),
    tenants: table([{ id: TENANT, status: 'active', is_active: true }]),
    // No duty rule version is published in this world.
    $queryRaw: (query: unknown) =>
      Promise.resolve(
        isDutyRuleRead(query)
          ? []
          : [{ epoch_ms: Date.now(), isolation: 'read committed' }],
      ),
  };
  // Every other table the route reads is empty.
  return new Proxy(tables, {
    get: (held, key: string) =>
      key === 'then' || key === '$transaction' || key.startsWith('on')
        ? held[key]
        : (held[key] ??= table()),
  });
}

let app: INestApplication | undefined;
beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(async () => {
  await app?.close();
  app = undefined;
});
afterAll(() => jest.restoreAllMocks());

async function communicationIds(sub: string): Promise<string[]> {
  const module = await Test.createTestingModule({ imports: [UxJourneysModule] })
    .useMocker(() => ({}))
    .overrideProvider(PrismaService)
    .useValue(database())
    .overrideProvider(ReleaseAuthorityProfileReader)
    .useValue({ installed: () => false })
    .overrideProvider(RELEASE_ADMISSION_SET)
    .useValue(staging)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  await app.init();
  const response = await request(
    app.getHttpServer() as Parameters<typeof request>[0],
  ).get('/me/capabilities?surface=portal&limit=100');
  expect(response.status).toBe(200);
  return (response.body as { items: { operation_id: string }[] }).items
    .map((item) => item.operation_id)
    .filter((id) => id.startsWith('BP-COMMS-'))
    .sort();
}

describe('J010 the menu ids from stored rows, through GET /me/capabilities', () => {
  it('answers a stored dispatch grant the two draft ids', async () => {
    await expect(communicationIds(DRAFTER)).resolves.toEqual([
      'BP-COMMS-AUDIENCE-DRAFT-001',
      'BP-COMMS-QUIET-HOURS-DRAFT-001',
    ]);
  });

  it('answers a stored quiet-hours nomination its sign id only', async () => {
    await expect(communicationIds(SIGNER)).resolves.toEqual([
      'BP-COMMS-QUIET-HOURS-SIGN-001',
    ]);
  });

  it('answers none to a member with neither', async () => {
    await expect(communicationIds(TEACHER)).resolves.toEqual([]);
  });
});
