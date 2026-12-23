/**
 * features/feature-24, "Who holds a locale-policy capability on the school
 * routes", LG-1 to LG-4 (PROVISIONAL), over HTTP: the real controllers, the
 * real capability guard and source, the shared reader and the real supersede
 * services, against stored grant rows. Only the identity step is a stand-in,
 * and the release admission guard is opened: these operations stay disabled
 * until a release admits them, which is not what this file proves.
 *
 * The reader answers only for ids in the closed school-capability catalogue,
 * which its own owner fills (`school-capability.catalogue.ts`). Until it holds
 * `academic.level.write` and `academic.subject.write`, the admitting cases here
 * are red by design.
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

const named = (capability: string, overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  granted_by: ISSUER,
  role: null,
  operations: [capability],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});

/** The staff role grant that makes the person a member of a school. */
const staff = (organizationId: string): Row =>
  named('', {
    id: `member-${organizationId}`,
    organization_id: organizationId,
    role: 'teacher',
    operations: [],
  });

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  schools: { tenant_id: TENANT, is_active: true },
  parent_organization_id: null,
  organizations: null,
});

/** The stored rows: the person is staff of both schools. */
const stored = (grants: Row[], revoked: string[] = []) => ({
  access_grants: table([staff(SCHOOL), staff(SIBLING), ...grants]),
  access_grant_revocations: table(
    revoked.map((id) => ({ tenant_id: TENANT, grant_id: id })),
  ),
  organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
  profiles: table([
    { id: PERSON, tenant_id: TENANT, archived_at: null, status: 'active' },
  ]),
});

interface World {
  grants?: Row[];
  revoked?: string[];
  impersonated?: boolean;
}

async function appOver(world: World) {
  const write = jest.fn(() => Promise.resolve({ id: 'next-version' }));
  const prisma = {
    ...stored(world.grants ?? [], world.revoked),
    $transaction: write,
  };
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
  ['level structure supersede (J049)', 'academic.level.write', levels],
  ['subject supersede (J050)', 'academic.subject.write', subject],
] as const;

describe.each(ROUTES)('%s', (_name, capability, send) => {
  let app: INestApplication | undefined;
  afterEach(() => app?.close());

  const run = async (world: World, school = SCHOOL) => {
    const built = await appOver(world);
    app = built.app;
    const answer = await send(app, school);
    return { status: answer.status, writes: built.write.mock.calls.length };
  };

  it('admits a stored named grant of that school', async () => {
    expect(await run({ grants: [named(capability)] })).toEqual({
      status: 201,
      writes: 1,
    });
  });

  it('refuses a sibling school as not found', async () => {
    expect(await run({ grants: [named(capability)] }, SIBLING)).toEqual({
      status: 404,
      writes: 0,
    });
  });

  it.each<[string, World]>([
    ['no grant', {}],
    [
      'a grant of another tenant',
      { grants: [named(capability, { tenant_id: OTHER_TENANT })] },
    ],
    [
      'an ended grant',
      { grants: [named(capability, { effective_to: hoursFromNow(-0.5) })] },
    ],
    ['a revoked grant', { grants: [named(capability)], revoked: ['grant-1'] }],
    [
      'an administrator without a named grant',
      {
        grants: [
          named(capability, { role: 'school_administrator', operations: [] }),
        ],
      },
    ],
    [
      'a named grant its holder could pass on',
      { grants: [named(capability, { delegable: true })] },
    ],
    ['another capability', { grants: [named('academic.level.read')] }],
    [
      'an impersonated request',
      { grants: [named(capability)], impersonated: true },
    ],
  ])('refuses %s', async (_case, world) => {
    expect(await run(world)).toEqual({ status: 403, writes: 0 });
  });
});

describe('LG-2 and LG-4: what the source answers', () => {
  const source = (grants: Row[]) =>
    new LocalePolicyCapabilityService(stored(grants) as never);

  it('answers no school for locale.policy.read, which has no holder', async () => {
    await expect(
      source([named('locale.policy.read')]).organizationsWith(
        TENANT,
        PERSON,
        'locale.policy.read',
      ),
    ).resolves.toEqual([]);
  });

  it('admits a second-factor grant only with the factor proven', async () => {
    const holder = source([
      named('academic.level.write', { mfa_condition: 'REQUIRED' }),
    ]);
    await expect(
      holder.organizationsWith(TENANT, PERSON, 'academic.level.write'),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    await expect(
      holder.organizationsWith(TENANT, PERSON, 'academic.level.write', true),
    ).resolves.toEqual([SCHOOL]);
  });
});
