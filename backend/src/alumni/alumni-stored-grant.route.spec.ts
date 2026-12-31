/**
 * features/feature-46 AE-1 to AE-5, feature-48 AO-1 to AO-4 and feature-45
 * AD-1 to AD-4 (PROVISIONAL): the alumni grant sources read the stored named
 * school grants through the one reader.
 *
 * Over HTTP with the real controllers, the real capability checks and the
 * sources the alumni module registers, against stored grant rows of the shape
 * the school-capability issue route writes. The holder has `access_grants`
 * rows only; the stored role label is never read. Stand-ins: the identity
 * step; the directory service (so feature 45 proves admission and scope only);
 * the audit writer, the event ports and the write transaction; and the release
 * switches (the feature 45 enabled set, the feature 47 flag), which are closed
 * until a release admits them and are not what this file proves.
 *
 * The feature 48 routes are not proved here: their RolesGuard refuses a person
 * with no role row before any source is asked. Their source is proved at the
 * provider level only.
 */
import * as snapshots from '../auth/request-authorization-snapshot.helper';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import {
  ALUMNI_EVENT_GRANT_SOURCE,
  type AlumniEventGrantSource,
} from './alumni-event-capability.guard';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ALUMNI_OEC_GRANT_RESOLVER,
  type AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniJobModerationController } from './alumni-job-moderation.controller';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import { AlumniDirectoryMentorshipController } from './alumni-directory-mentorship.controller';
import { AlumniDirectoryService } from './alumni-directory.service';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import {
  ALUMNI_DM_ENABLED_OPERATIONS,
  AlumniDmOperationId,
} from './alumni-dm-operations';
import { AlumniDmScopeService } from './alumni-dm-scope.service';
import { AlumniEventCapabilityGuard } from './alumni-event-capability.guard';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { ALUMNI_EVENT_PORTS } from './alumni-event-model.helper';
import { AlumniEventModelService } from './alumni-event-model.service';
import {
  ALUMNI_DM_GRANT_PROVIDER,
  ALUMNI_EVENT_GRANT_PROVIDER,
  ALUMNI_JOBS_GRANT_PROVIDER,
} from './alumni-grant-source.providers';
import { ALUMNI_OEC_PROVIDERS } from './alumni-oec.providers';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import { AlumniModule } from './alumni.module';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const SIBLING = '00000000-0000-4000-8000-0000000000c2';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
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

const grant = (id: string, overrides: Row): Row => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});
/** Membership of the school: a live staff role grant, no capability of its own. */
const staff = (school = SCHOOL) =>
  grant(`staff-${school}`, { role: 'teacher', organization_id: school });
const named = (capability: string, overrides: Row = {}) =>
  grant(`named-${capability}-${String(overrides.organization_id ?? SCHOOL)}`, {
    operations: [capability],
    ...overrides,
  });

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  parent_organization_id: null,
  schools: { tenant_id: TENANT, is_active: true },
});

interface World {
  grants?: Row[];
  revoked?: string[];
  impersonated?: boolean;
}

/** The stored rows. A role label says admin; only grants are read. */
const stored = (world: World) => ({
  access_grants: table(world.grants ?? []),
  access_grant_revocations: table(
    (world.revoked ?? []).map((id) => ({ tenant_id: TENANT, grant_id: id })),
  ),
  organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
  profiles: table([
    { id: PERSON, tenant_id: TENANT, status: null, archived_at: null },
  ]),
  alumni_job_postings: table([]),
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
  const write = jest.fn(() => Promise.resolve({ id: 'event-1' }));
  const search = jest.fn((_scope: { organizationId: string }) =>
    Promise.resolve({ items: [] }),
  );
  const prisma = { ...stored(world), $transaction: write };
  const enabled = new Set<AlumniDmOperationId>(['ALUMNI_DIRECTORY_SEARCH']);
  const moduleRef = await Test.createTestingModule({
    controllers: [
      AlumniEventModelController,
      AlumniDirectoryMentorshipController,
      AlumniJobModerationController,
    ],
    providers: [
      ...ALUMNI_OEC_PROVIDERS,
      ALUMNI_EVENT_GRANT_PROVIDER,
      ALUMNI_DM_GRANT_PROVIDER,
      AlumniEventCapabilityGuard,
      AlumniEventModelService,
      AlumniDmScopeService,
      AlumniDmOperationGuard,
      { provide: ALUMNI_DM_ENABLED_OPERATIONS, useValue: enabled },
      { provide: AlumniDirectoryService, useValue: { search } },
      { provide: ALUMNI_EVENT_PORTS, useValue: {} },
      { provide: AuditService, useValue: {} },
      { provide: PrismaService, useValue: prisma },
      {
        provide: ALUMNI_JOBS_COMMUNITY_PORTS,
        inject: [PrismaService],
        useFactory: (client: PrismaService): AlumniJobsCommunityPorts => ({
          ...ALUMNI_JOBS_GRANT_PROVIDER.useFactory(client),
          flagEnabled: () => Promise.resolve(true),
        }),
      },
    ],
  })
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
  return { app, write, search, moduleRef };
}

const server = (app: INestApplication) => request(app.getHttpServer() as never);

async function createEvent(world: World, school = SCHOOL) {
  const built = await appOver(world);
  try {
    const answer = await server(built.app).post('/alumni/events').send({
      intent_id: INTENT,
      organization_id: school,
      title: 'Reunion',
      event_type: 'reunion',
    });
    return {
      status: answer.status,
      code: (answer.body as { code?: string }).code,
      touched: built.write.mock.calls.length > 0,
    };
  } finally {
    await built.app.close();
  }
}

async function searchDirectory(world: World) {
  const built = await appOver(world);
  try {
    const answer = await server(built.app).get('/alumni/directory');
    return {
      status: answer.status,
      code: (answer.body as { code?: string }).code,
      schools: built.search.mock.calls.map(([scope]) => scope.organizationId),
    };
  } finally {
    await built.app.close();
  }
}

/** The refusals every source shares, for the capability each route asks. */
const refusals = (capability: string): ReadonlyArray<[string, World]> => [
  ['a person with an admin role label and no grant', {}],
  ['a role grant alone', { grants: [staff()] }],
  [
    'a named grant without membership of the school',
    { grants: [named(capability)] },
  ],
  [
    'another capability',
    { grants: [staff(), named('alumni.chapters.create')] },
  ],
  [
    'a grant of another tenant',
    { grants: [staff(), named(capability, { tenant_id: OTHER_TENANT })] },
  ],
  [
    'an ended grant',
    {
      grants: [
        staff(),
        named(capability, { effective_to: hoursFromNow(-0.5) }),
      ],
    },
  ],
  [
    'a revoked grant',
    {
      grants: [staff(), named(capability)],
      revoked: [`named-${capability}-${SCHOOL}`],
    },
  ],
  [
    'a delegable grant',
    { grants: [staff(), named(capability, { delegable: true })] },
  ],
  [
    'a grant that needs a second factor',
    { grants: [staff(), named(capability, { mfa_condition: 'REQUIRED' })] },
  ],
  [
    'an impersonated request',
    { grants: [staff(), named(capability)], impersonated: true },
  ],
];

describe('the alumni module registers the grant sources proved here', () => {
  it('registers each provider', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      AlumniModule,
    ) as unknown[];
    expect(providers).toEqual(
      expect.arrayContaining([
        ...ALUMNI_OEC_PROVIDERS,
        ALUMNI_EVENT_GRANT_PROVIDER,
        ALUMNI_DM_GRANT_PROVIDER,
        ALUMNI_JOBS_GRANT_PROVIDER,
      ]),
    );
  });
});

describe('feature 46: POST /alumni/events', () => {
  const holder = [staff(), named('alumni.event.create')];

  it('AE-1 admits the stored named grant', async () => {
    expect(await createEvent({ grants: holder })).toEqual({
      status: 201,
      touched: true,
    });
  });

  it('AE-3 refuses a sibling school as not found', async () => {
    expect(await createEvent({ grants: holder }, SIBLING)).toEqual({
      status: 404,
      code: ErrorCode.ALUMNI_EVENT_NOT_FOUND,
      touched: false,
    });
  });

  it.each(refusals('alumni.event.create'))(
    'AE-1, AE-4, AE-5 refuses %s',
    async (_case, world) => {
      expect(await createEvent(world)).toEqual({
        status: 403,
        code:
          _case === 'a grant that needs a second factor'
            ? ErrorCode.SECURITY_STEP_UP_REQUIRED
            : ErrorCode.ALUMNI_EVENT_CAPABILITY_REQUIRED,
        touched: false,
      });
    },
  );
});

describe('feature 45: GET /alumni/directory', () => {
  const capability = 'alumni.directory.search';

  it('AD-1 admits the stored named grant, in its school', async () => {
    expect(
      await searchDirectory({ grants: [staff(), named(capability)] }),
    ).toEqual({ status: 200, schools: [SCHOOL] });
  });

  it('AD-2 refuses a holder at more than one school', async () => {
    const grants = [
      staff(),
      named(capability),
      staff(SIBLING),
      named(capability, { organization_id: SIBLING }),
    ];
    expect(await searchDirectory({ grants })).toEqual({
      status: 403,
      code: ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED,
      schools: [],
    });
  });

  it.each(refusals(capability))(
    'AD-1, AD-4 refuses %s',
    async (_case, world) => {
      expect(await searchDirectory(world)).toEqual({
        status: 403,
        code:
          _case === 'a grant that needs a second factor'
            ? ErrorCode.SECURITY_STEP_UP_REQUIRED
            : ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED,
        schools: [],
      });
    },
  );
});

async function moderationQueue(world: World, school = SCHOOL) {
  const built = await appOver(world);
  try {
    const answer = await server(built.app)
      .get('/alumni/jobs/moderation-queue')
      .query({ organization_id: school });
    return {
      status: answer.status,
      code: (answer.body as { code?: string }).code,
    };
  } finally {
    await built.app.close();
  }
}

describe('feature 47: GET /alumni/jobs/moderation-queue', () => {
  const capability = 'alumni.job.moderate';
  const holder = [staff(), named(capability)];
  const denied = { status: 403, code: ErrorCode.ALUMNI_CAPABILITY_DENIED };

  it('AJ-1 admits the stored named grant', async () => {
    expect(await moderationQueue({ grants: holder })).toEqual({ status: 200 });
  });

  it('AJ-1 refuses a sibling school', async () => {
    expect(await moderationQueue({ grants: holder }, SIBLING)).toEqual(denied);
  });

  it.each(refusals(capability))(
    'AJ-1, AJ-2 refuses %s',
    async (name, world) => {
      expect(await moderationQueue(world)).toEqual(
        name === 'an impersonated request'
          ? { status: 403 }
          : name === 'a grant that needs a second factor'
            ? { status: 403, code: ErrorCode.SECURITY_STEP_UP_REQUIRED }
            : denied,
      );
    },
  );
});

describe('feature 48 source (provider level; no route admits it yet)', () => {
  async function held(world: World, organizationId = SCHOOL) {
    const built = await appOver(world);
    try {
      const source = built.moduleRef.get<AlumniOecGrantResolver>(
        ALUMNI_OEC_GRANT_RESOLVER,
      );
      const capabilities = await source.capabilitiesFor({
        tenantId: TENANT,
        organizationId,
        userId: PERSON,
      });
      return [...capabilities].sort();
    } finally {
      await built.app.close();
    }
  }

  const grants = [
    staff(),
    named('alumni.invite'),
    named('alumni.event.publish'),
    named('finance.fund.allocate'),
    named('alumni.chapters.create'),
  ];

  // Every grant here now takes a second factor (feature 30: invite and publish
  // since the ruled rows), and this source is handed none.
  it('AO-1, AO-4 answers the stored grants that need no second factor', async () => {
    expect(await held({ grants })).toEqual([]);
    expect(
      await held({ grants: [staff(), named('alumni.event.operate')] }),
    ).toEqual(['alumni.event.operate']);
  });

  it.each<[string, World, string]>([
    ['a sibling school', { grants }, SIBLING],
    ['a person with no grant', {}, SCHOOL],
    ['role grants alone', { grants: [staff()] }, SCHOOL],
  ])('AO-1 answers nothing for %s', async (_case, world, school) => {
    expect(await held(world, school)).toEqual([]);
  });
});

describe('feature 48 staff actor', () => {
  it('AO-3 refuses an impersonated request before the source is asked', async () => {
    const capabilitiesFor = jest.fn(() => Promise.resolve(new Set<never>()));
    const req = {
      user: {
        sub: PERSON,
        tenant_id: TENANT,
        impersonationSessionId: 'session',
      },
      organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
    };
    await expect(
      resolveStaffActor(req as never, SCHOOL, { capabilitiesFor }),
    ).rejects.toMatchObject({ status: 403 });
    expect(capabilitiesFor).not.toHaveBeenCalled();
  });
});

// AO-6: the two doors that take a second factor, with this request's proof and
// without it. The proof is read from the request's authorization snapshot.
describe('feature 48 second-factor doors: invite and publish', () => {
  const grants = [
    staff(),
    named('alumni.invite'),
    named('alumni.event.publish'),
    named('finance.fund.allocate'),
  ];

  async function asked(sessionProven: boolean) {
    jest
      .spyOn(snapshots, 'requireRequestSnapshot')
      .mockReturnValue({ subjectId: PERSON, mfa: { sessionProven } } as never);
    const built = await appOver({ grants });
    try {
      const request = {
        user: { sub: PERSON, tenant_id: TENANT },
        organizationScope: { tenantWide: false, organizationIds: [SCHOOL] },
      };
      const actor = await resolveStaffActor(
        request as never,
        SCHOOL,
        built.moduleRef.get<AlumniOecGrantResolver>(ALUMNI_OEC_GRANT_RESOLVER),
      );
      const publish = await built.moduleRef
        .get<AlumniEventGrantSource>(ALUMNI_EVENT_GRANT_SOURCE)
        .schoolsHolding({
          tenantId: TENANT,
          principalId: PERSON,
          capability: 'alumni.event.publish',
          secondFactorVerified: sessionProven,
        });
      return { held: [...actor.capabilities].sort(), publish };
    } finally {
      await built.app.close();
      jest.restoreAllMocks();
    }
  }

  it('admits a stored holder after the second factor', async () => {
    await expect(asked(true)).resolves.toEqual({
      held: ['alumni.event.publish', 'alumni.invite', 'finance.fund.allocate'],
      publish: [SCHOOL],
    });
  });

  it('asks the same holder for the second factor without the proof', async () => {
    await expect(asked(false)).rejects.toMatchObject({
      code: ErrorCode.SECURITY_STEP_UP_REQUIRED,
    });
  });
});
