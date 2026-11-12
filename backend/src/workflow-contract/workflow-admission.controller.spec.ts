import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  WORKFLOW_CONTRACT_CAPABILITIES,
  WORKFLOW_CONTRACT_CAPABILITY_GRANTS,
} from '../common/capabilities/workflow-contract.capabilities';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { WORKFLOW_TRANSITION_IDS } from '../common/workflow-contract/workflow-contract.registry';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowAdmissionController } from './workflow-admission.controller';
import { WorkflowAdmissionService } from './workflow-admission.service';
import {
  ACTOR,
  createAdmissionPrismaFake,
  INTENT_A,
  INTENT_B,
  SCHOOL,
  TENANT,
} from './workflow-admission.spec-helper';

const BASE = '/workflow-contract/admissions';
const HAPPY_PATH = {
  intent_id: INTENT_A,
  declaration_id: 'happy-path',
  actors: ['registrar'],
  thresholds: ['80_percent'],
  providers: [],
  sanctions: [],
  schedules: [],
};

type GuardContext = {
  switchToHttp: () => { getRequest: () => Record<string, unknown> };
};

async function appWith(options: { realRoles: boolean }) {
  const fake = createAdmissionPrismaFake();
  const builder = Test.createTestingModule({
    controllers: [WorkflowAdmissionController],
    providers: [
      WorkflowAdmissionService,
      WorkflowTransitionService,
      Reflector,
      { provide: PrismaService, useValue: fake.prisma },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  }).overrideGuard(SupabaseGuard);
  const withAuth = builder.useValue({
    canActivate: (context: GuardContext) => {
      const req = context.switchToHttp().getRequest();
      req.user = { sub: ACTOR, tenant_id: TENANT };
      req.organizationScope = { tenantWide: false, organizationIds: [SCHOOL] };
      return true;
    },
  });
  const moduleRef = await (
    options.realRoles
      ? withAuth
      : withAuth.overrideGuard(RolesGuard).useValue({ canActivate: () => true })
  ).compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, ...fake };
}

describe('WorkflowAdmissionController', () => {
  const original = process.env.NODE_ENV;
  let app: INestApplication;
  let state: ReturnType<typeof createAdmissionPrismaFake>['state'];

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
  });
  afterEach(async () => {
    process.env.NODE_ENV = original;
    await app.close();
  });

  it('FR-001 grants no role the admission routes while OWNER-GRANT-001 is undecided: the real RolesGuard refuses every caller and nothing is written', async () => {
    for (const capability of WORKFLOW_CONTRACT_CAPABILITIES) {
      expect(WORKFLOW_CONTRACT_CAPABILITY_GRANTS[capability]).toEqual([]);
    }
    ({ app, state } = await appWith({ realRoles: true }));
    const server = app.getHttpServer();
    await request(server).post(BASE).send(HAPPY_PATH).expect(403);
    await request(server)
      .post(`${BASE}/entries`)
      .send({
        intent_id: INTENT_A,
        subject_transition_id:
          WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
      })
      .expect(403);
    await request(server).get(BASE).expect(403);
    expect(state.admissions).toHaveLength(0);
  });

  it('FR-002 refuses a declaration over the real route, names each gap in the response and records it', async () => {
    ({ app, state } = await appWith({ realRoles: false }));
    const res = await request(app.getHttpServer())
      .post(BASE)
      .send(HAPPY_PATH)
      .expect(201);
    expect(res.body).toMatchObject({
      verdict: 'refused',
      missing_owning_row: true,
      reachable: false,
      organization_id: SCHOOL,
      unapproved_elements: [
        { kind: 'actor', name: 'registrar' },
        { kind: 'threshold', name: '80_percent' },
      ],
    });
    expect(state.audits).toHaveLength(1);
    const replay = await request(app.getHttpServer())
      .post(BASE)
      .send(HAPPY_PATH)
      .expect(201);
    expect(replay.body.id).toBe(res.body.id);
    const conflict = await request(app.getHttpServer())
      .post(BASE)
      .send({ ...HAPPY_PATH, actors: ['principal'] })
      .expect(409);
    expect(JSON.stringify(conflict.body)).toContain(
      'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    );
  });

  it('US-94.1 validates the declaration DTO: malformed names, unknown fields, a missing intent and a client-chosen tenant are rejected before any write', async () => {
    ({ app, state } = await appWith({ realRoles: false }));
    const server = app.getHttpServer();
    for (const body of [
      { ...HAPPY_PATH, intent_id: 'not-a-uuid' },
      { ...HAPPY_PATH, actors: ['Registrar With Spaces'] },
      { ...HAPPY_PATH, actors: Array.from({ length: 51 }, (_, i) => `a${i}`) },
      { ...HAPPY_PATH, owning_requirement_id: 'lower-case' },
      { ...HAPPY_PATH, tenant_id: TENANT },
      { ...HAPPY_PATH, thresholds: undefined },
    ]) {
      await request(server).post(BASE).send(body).expect(400);
    }
    await request(server).get(`${BASE}?limit=101`).expect(400);
    await request(server).get(`${BASE}?verdict=maybe`).expect(400);
    expect(state.admissions).toHaveLength(0);
  });

  it('FR-003 evaluates a published contract entry through the route: admitted as specification only, still unreachable', async () => {
    ({ app, state } = await appWith({ realRoles: false }));
    const res = await request(app.getHttpServer())
      .post(`${BASE}/entries`)
      .send({
        intent_id: INTENT_B,
        subject_transition_id:
          WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      subject_kind: 'contract_entry',
      verdict: 'admitted_spec_only',
      owning_requirement_id: 'BP-ATTENDANCE-POLICY-001',
      reachable: false,
      enabled_in_profiles: [],
      signed_decision: 'absent',
    });
    const unknown = await request(app.getHttpServer())
      .post(`${BASE}/entries`)
      .send({ intent_id: INTENT_A, subject_transition_id: 'gone.transition' })
      .expect(422);
    expect(unknown.body).toMatchObject({
      error: { code: 'WORKFLOW.TRANSITION.UNKNOWN' },
    });
    expect(state.admissions).toHaveLength(1);
  });

  it('US-94.1 reads back the recorded admissions as a page of the caller school', async () => {
    ({ app, state } = await appWith({ realRoles: false }));
    const server = app.getHttpServer();
    await request(server).post(BASE).send(HAPPY_PATH).expect(201);
    const res = await request(server).get(`${BASE}?limit=5`).expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({
      declaration_id: 'happy-path',
      verdict: 'refused',
    });
    expect(res.body.meta).toMatchObject({ limit: 5, hasMore: false });
    const none = await request(server)
      .get(`${BASE}?verdict=admitted_spec_only`)
      .expect(200);
    expect(none.body.data).toEqual([]);
    expect(state.findManyArgs).toHaveLength(2);
  });
});
