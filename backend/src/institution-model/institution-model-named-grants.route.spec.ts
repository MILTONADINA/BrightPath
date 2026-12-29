/**
 * features/feature-62, "Named grants for the institution-model routes"
 * (ITEM44-ROUTE-GRANTS, PROVISIONAL), over HTTP: the real controllers, the real
 * capability guard, the real one reader and the real services, against stored
 * `access_grants` rows. No `user_roles` row exists for anyone. Only the identity
 * step (who is signed in, and whether the session proved a second factor) is a
 * stand-in.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  adoptCarriedSnapshot,
  carrySnapshot,
} from '../auth/request-authorization-snapshot.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  OTHER_SCHOOL,
  RECIPIENT,
  SCHOOL,
  SUBJECT,
  TENANT,
  USER,
  createFakePrisma,
} from './institution-model.spec-fixture';
import { InstitutionModelModule } from './institution-model.module';
import { InstitutionModelApprovalsService } from './institution-model-approvals.service';
import { InstitutionModelClaimsService } from './institution-model-claims.service';
import { InstitutionModelConsentService } from './institution-model-consent.service';
import { InstitutionModelMessagingService } from './institution-model-messaging.service';
import { InstitutionModelSandboxAdapter } from './institution-model-sandbox-adapter';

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
  principal_id: USER,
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

/** Staff membership of the school: a role grant that carries none of the acts. */
const membership = (school = SCHOOL) =>
  grant(`member-${school}`, { role: 'teacher', organization_id: school });

/** What the school administrator's capability grant route stores. */
const named = (capability: string, overrides: Row = {}) =>
  grant('named-1', { operations: [capability], ...overrides });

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
  grants: Row[];
  revoked?: string[];
  secondFactor?: boolean;
  impersonated?: boolean;
}

async function appOver(world: World) {
  const fake = createFakePrisma({ roles: [] });
  Object.assign(fake.prisma, {
    // Nest would connect the real client through the prototype.
    onModuleInit: () => Promise.resolve(),
    onModuleDestroy: () => Promise.resolve(),
    access_grants: table(world.grants),
    access_grant_revocations: table(
      (world.revoked ?? []).map((id) => ({ tenant_id: TENANT, grant_id: id })),
    ),
    organizations: table([schoolRow(SCHOOL), schoolRow(OTHER_SCHOOL)]),
    profiles: table([
      { id: USER, tenant_id: TENANT, status: 'active', archived_at: null },
    ]),
  });
  fake.rowsOf('institution_thank_you_messages').push({
    id: MESSAGE,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'queued',
    refusal: null,
    subject_id: SUBJECT,
    purpose_id: 'thank-you',
    channel: 'sms',
    queued_recipient_id: RECIPIENT,
    body_fields: [],
    necessity_approved: false,
    delivery_mode: 'provider',
    claims_provider_confirmation: false,
    sandbox_receipt_ref: null,
    dispatched_at: null,
    created_at: new Date(),
  });
  const moduleRef = await Test.createTestingModule({
    controllers: Reflect.getMetadata(
      'controllers',
      InstitutionModelModule,
    ) as never[],
    providers: [
      InstitutionModelClaimsService,
      InstitutionModelApprovalsService,
      InstitutionModelConsentService,
      InstitutionModelMessagingService,
      InstitutionModelSandboxAdapter,
      { provide: PrismaService, useValue: fake.prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: USER,
          tenant_id: TENANT,
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        carrySnapshot(req.user, {
          kind: 'request',
          subjectId: USER,
          principalTenantId: TENANT,
          roleRows: [],
          profile: { status: 'active' },
          tenant: { inactive: false },
          mfa: { sessionProven: world.secondFactor === true },
        } as never);
        adoptCarriedSnapshot(req);
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return { app, fake };
}

const MESSAGE = '88000000-0000-4000-8000-000000000001';
const INTENT = '88000000-0000-4000-8000-0000000000f1';

const post = (app: INestApplication, path: string, body: Row) =>
  request(app.getHttpServer() as never)
    .post(`/institution-model/${path}`)
    .send(body);

const get = (app: INestApplication, path: string, school: string) =>
  request(app.getHttpServer() as never)
    .get(`/institution-model/${path}`)
    .query({ organization_id: school });

type Send = (app: INestApplication, school: string) => request.Test;

const ROUTES: ReadonlyArray<readonly [string, 'NONE' | 'REQUIRED', Send]> = [
  [
    'institution_model.source_claim.record',
    'NONE',
    (app, school) =>
      post(app, 'source-claims', {
        organization_id: school,
        intent_id: INTENT,
        claim_id: 'CLAIM-1',
        source_class: 'sketch',
        source_trace: ['BLUEPRINT.md#chapter-19'],
      }),
  ],
  [
    'institution_model.source_claim.replay',
    'NONE',
    (app, school) => get(app, 'source-claims/replay', school),
  ],
  [
    'institution_model.outcome_approval.record',
    'REQUIRED',
    (app, school) =>
      post(app, 'outcome-approvals', {
        organization_id: school,
        intent_id: INTENT,
        outcome: 'registration',
        scope: 'outcome',
        status: 'approved',
      }),
  ],
  [
    'institution_model.outcome_access.read',
    'NONE',
    (app, school) => get(app, 'outcomes/registration/access', school),
  ],
  [
    'institution_model.message_consent.record',
    'REQUIRED',
    (app, school) =>
      post(app, 'message-consents', {
        organization_id: school,
        subject_id: SUBJECT,
        purpose_id: 'thank-you',
        channel: 'sms',
        consent_granted: true,
        purpose_enabled: true,
        channel_enabled: true,
        current_recipient_id: RECIPIENT,
      }),
  ],
  [
    'institution_model.thank_you.queue',
    'NONE',
    (app, school) =>
      post(app, 'thank-you-messages', {
        organization_id: school,
        intent_id: INTENT,
        subject_id: SUBJECT,
        recipient_id: RECIPIENT,
        purpose_id: 'thank-you',
        channel: 'sms',
        body_fields: [],
        necessity_approved: false,
        delivery_mode: 'provider',
        claims_provider_confirmation: false,
      }),
  ],
  [
    'institution_model.thank_you.dispatch',
    'REQUIRED',
    // The seeded message has no consent row: an admitted call records a refusal.
    (app, school) =>
      post(app, `thank-you-messages/${MESSAGE}/dispatch`, {
        organization_id: school,
      }),
  ],
];

async function send(world: World, route: Send, school = SCHOOL) {
  const { app, fake } = await appOver(world);
  try {
    const answer = await route(app, school);
    const touched = fake.calls.some((c) => c.model.startsWith('institution_'));
    return { status: answer.status, code: answer.body?.code, touched };
  } finally {
    await app.close();
  }
}

describe.each(ROUTES)('ITEM44-ROUTE-GRANTS %s', (capability, mfa, route) => {
  const holder = (overrides: Row = {}): World => ({
    grants: [membership(), named(capability, overrides)],
    secondFactor: mfa === 'REQUIRED',
  });

  it('admits a holder of the named grant who has no role label', async () => {
    const answer = await send(holder(), route);
    expect(answer.touched).toBe(true);
    // 409 is the dispatch's own consent refusal, reached only past the guard.
    expect([200, 201, 409]).toContain(answer.status);
  });

  it.each<[string, World]>([
    ['a member with no named grant', { grants: [membership()] }],
    [
      'a grant of another act',
      {
        grants: [membership(), named('institution_model.other.act')],
      },
    ],
    ['a revoked grant', { ...holder(), revoked: ['named-1'] }],
    ['an ended grant', holder({ effective_to: hoursFromNow(-0.5) })],
    [
      'a grant at another school',
      {
        grants: [
          membership(OTHER_SCHOOL),
          named(capability, { organization_id: OTHER_SCHOOL }),
        ],
      },
    ],
    ['an impersonated request', { ...holder(), impersonated: true }],
  ])('refuses %s and touches no record', async (_case, world) => {
    const answer = await send(
      { secondFactor: mfa === 'REQUIRED', ...world },
      route,
    );
    expect(answer).toMatchObject({ status: 403, touched: false });
  });

  if (mfa === 'REQUIRED') {
    it('demands step-up when the session proved no second factor', async () => {
      const answer = await send({ ...holder(), secondFactor: false }, route);
      expect(answer).toMatchObject({ status: 403, touched: false });
    });
  }
});

const DECLARED_QUERY_ROUTES = [
  ['institution_model.source_claim.replay', 'source-claims/replay'],
  ['institution_model.outcome_access.read', 'outcomes/registration/access'],
] as const;

describe.each(DECLARED_QUERY_ROUTES)(
  'ITEM44-ROUTE-GRANTS %s school source',
  (capability, path) => {
    it.each(['get', 'head'] as const)(
      'refuses a %s whose query names a school the grant is not for, whatever its body says',
      async (method) => {
        const answer = await send(
          { grants: [membership(), named(capability)] },
          (app, school) => {
            // Written out, with its length: the client frames no body on HEAD.
            const body = JSON.stringify({ organization_id: school });
            return request(app.getHttpServer() as never)
              [method](`/institution-model/${path}`)
              .query({ organization_id: OTHER_SCHOOL })
              .set('Content-Type', 'application/json')
              .set('Content-Length', String(Buffer.byteLength(body)))
              .send(body);
          },
        );
        expect(answer).toMatchObject({ status: 403, touched: false });
      },
    );
  },
);
