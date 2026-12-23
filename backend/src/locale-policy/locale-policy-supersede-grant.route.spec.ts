/**
 * features/feature-24, "Who holds a locale-policy capability on the school
 * routes", LG-3 to LG-5 (PROVISIONAL), over HTTP: the two supersede routes with
 * the real controllers, the real capability guard and source, and the real
 * supersede services, against stored grant rows. The holder is the school
 * administrator's role grant carrying the requirement (first-school role
 * catalogue). Only the identity step is a stand-in, and the release admission
 * guard is opened: these operations stay closed until a release admits them,
 * which is not what this file proves.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const SIBLING = '00000000-0000-4000-8000-0000000000c2';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const ISSUER = '00000000-0000-4000-8000-0000000000d2';
const RECORD = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';

type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

/** Applies the filters sent; an unknown operator fails the test. */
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
    findMany: (query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
};

const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);

const roleGrant = (role: string | null, overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  granted_by: ISSUER,
  role,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});
const administrator = (overrides: Row = {}) =>
  roleGrant('school_administrator', overrides);

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
});

interface World {
  grants?: Row[];
  revoked?: string[];
  impersonated?: boolean;
}

/** The stored rows. A role label alone says admin; only grants are read. */
const stored = (world: World) => ({
  access_grants: table(world.grants ?? []),
  access_grant_revocations: table(
    (world.revoked ?? []).map((id) => ({ tenant_id: TENANT, grant_id: id })),
  ),
  organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
  user_roles: table([
    {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: PERSON,
      role: 'admin',
    },
  ]),
});

async function appOver(world: World) {
  const write = jest.fn(() => Promise.resolve({ id: 'next-version' }));
  const prisma = { ...stored(world), $transaction: write };
  const moduleRef = await Test.createTestingModule({
    controllers: [
      LocalePolicyLevelStructureController,
      LocalePolicySubjectController,
    ],
    providers: [
      LocalePolicyCapabilityGuard,
      LocalePolicyCapabilityService,
      LocalePolicyLevelStructureService,
      LocalePolicySubjectService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(LocalePolicyAdmissionGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: PERSON,
          tenant_id: TENANT,
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return { app, write };
}

const levels = (app: INestApplication, school = SCHOOL) =>
  request(app.getHttpServer() as never)
    .post(`/academic/level-structures/${RECORD}/supersede`)
    .query({ organization_id: school })
    .set('idempotency-key', INTENT)
    .send({
      intent_id: INTENT,
      levels: [{ code: 'G1', name: 'Grade 1', ordinal: 1 }],
      effective_from: '2027-01-01',
      base_version_no: 1,
    });

const subject = (app: INestApplication, school = SCHOOL) =>
  request(app.getHttpServer() as never)
    .post(`/academic/subject-versions/${RECORD}/supersede`)
    .query({ organization_id: school })
    .set('idempotency-key', INTENT)
    .send({
      intent_id: INTENT,
      name: 'Mathematics',
      effective_from: '2027-01-01',
      base_version_no: 1,
    });

const ROUTES = [
  ['level structure supersede (J049)', levels],
  ['subject supersede (J050)', subject],
] as const;

describe.each(ROUTES)('%s', (_name, send) => {
  let app: INestApplication | undefined;
  afterEach(() => app?.close());

  const run = async (world: World, school = SCHOOL) => {
    const built = await appOver(world);
    app = built.app;
    const answer = await send(app, school);
    return { status: answer.status, writes: built.write.mock.calls.length };
  };

  it("admits the school administrator's role grant", async () => {
    expect(await run({ grants: [administrator()] })).toEqual({
      status: 201,
      writes: 1,
    });
  });

  it('refuses a sibling school as not found', async () => {
    expect(await run({ grants: [administrator()] }, SIBLING)).toEqual({
      status: 404,
      writes: 0,
    });
  });

  it.each<[string, World]>([
    ['a person with an admin role label and no grant', {}],
    [
      'a grant of another tenant',
      { grants: [administrator({ tenant_id: OTHER_TENANT })] },
    ],
    [
      'an ended grant',
      { grants: [administrator({ effective_to: hoursFromNow(-0.5) })] },
    ],
    ['a revoked grant', { grants: [administrator()], revoked: ['grant-1'] }],
    ['a teacher', { grants: [roleGrant('teacher')] }],
    ['a finance approver', { grants: [roleGrant('finance_approver')] }],
    [
      'a named grant of another kind of capability',
      {
        grants: [roleGrant(null, { operations: ['academic.level.write'] })],
      },
    ],
    [
      'an impersonated request',
      { grants: [administrator()], impersonated: true },
    ],
  ])('refuses %s', async (_case, world) => {
    expect(await run(world)).toEqual({ status: 403, writes: 0 });
  });
});
