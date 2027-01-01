import {
  ForbiddenException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { type ExecutionContext, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationAdmissionGuard } from '../../common/guards/release-operation-admission.guard';
import { ReleaseOperationAdmissionService } from '../../cohort-profiles/release-operation-admission.service';
import { built, handlerRequest } from './injected-double.spec-helper';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../../common/validation/response-projection';
import { PrismaService } from '../../prisma/prisma.service';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { SupabaseGuard } from '../supabase.guard';
import { DUTY_RULE_AUTHORITY } from './duty-rule-authority.port';
import { DutyConflictsModule } from './duty-conflicts.module';
import { PlatformDutyRulesController } from './duty-rules-platform.controller';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import { DutyRulesService } from './duty-rules.service';
import {
  DRAFTER,
  dutySnapshot,
  PLATFORM_SCOPE,
  SCHOOL,
  TENANT,
} from './duty-rules.spec-helper';

const CONTROLLERS = [PlatformDutyRulesController, SchoolDutyRulesController];

type Handler = (...args: never[]) => unknown;
const handlersOf = (controller: (typeof CONTROLLERS)[number]) =>
  Object.getOwnPropertyNames(controller.prototype)
    // The class itself carries the controller prefix; it is not a route.
    .filter((name) => name !== 'constructor')
    .map((name) => Reflect.get(controller.prototype, name) as Handler)
    .filter((fn) => Reflect.getMetadata(PATH_METADATA, fn) !== undefined);

const contextOf = (
  controller: (typeof CONTROLLERS)[number],
  handler: Handler,
): ExecutionContext => {
  const context = new ExecutionContextHost(
    [{ headers: {} }],
    controller,
    handler,
  );
  context.setType('http');
  return context;
};

describe('J168 AC5 duty-rule operations in a release runtime', () => {
  const env = process.env;
  beforeEach(() => {
    process.env = { ...env, NODE_ENV: 'production' };
  });
  afterEach(() => {
    process.env = env;
  });

  const routes = CONTROLLERS.flatMap((controller) =>
    handlersOf(controller).map(
      (handler) =>
        [`${controller.name}.${handler.name}`, controller, handler] as const,
    ),
  );

  it('J168 AC5 covers all eight routes', () => {
    expect(routes).toHaveLength(8);
  });

  it.each(routes)(
    'J168 AC5 refuses %s until the catalogue admits it',
    async (_name, controller, handler) => {
      const context = contextOf(controller, handler);
      expect(() =>
        new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
      ).toThrow(expect.objectContaining({ status: 503 }));

      const admission = { decideForTenant: jest.fn() };
      const operations = await built(
        ReleaseOperationAdmissionGuard,
        [Reflector, new Reflector()],
        [ReleaseOperationAdmissionService, admission],
        [PrismaService, {}],
      );
      await expect(
        new ReleaseAdmissionGuard(
          new Reflector(),
          undefined,
          operations,
        ).canActivate(context),
      ).rejects.toMatchObject({ status: 503 });
      expect(admission.decideForTenant).not.toHaveBeenCalled();
    },
  );
});

describe('J168 AC2 duty-rule HTTP handoff', () => {
  let app: INestApplication;
  const service = {
    list: jest.fn().mockResolvedValue({ items: [] }),
    draft: jest.fn().mockResolvedValue({ id: 'd' }),
    approve: jest.fn().mockResolvedValue({}),
    publish: jest.fn().mockResolvedValue({}),
    assertStanding: jest.fn().mockResolvedValue(undefined),
  };
  const stepUp = jest.fn(() => true);
  const draftId = randomUUID();
  const intent_id = randomUUID();
  const actor = {
    principalId: DRAFTER,
    sessionId: 'session-1',
    impersonated: false,
  };
  const school = { kind: 'SCHOOL', tenantId: TENANT, organizationId: SCHOOL };
  const pairs = [
    { operation_a: 'payroll.prepare', operation_b: 'payroll.approve' },
  ];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: CONTROLLERS,
      providers: [
        { provide: DutyRulesService, useValue: service },
        {
          provide: PrismaService,
          useValue: {
            profiles: {
              findUnique: () => ({ tenant_id: null }),
              findMany: () => [{ id: DRAFTER }],
            },
            access_grants: {
              findMany: () => [{ id: 'grant', principal_id: DRAFTER }],
            },
            platform_grant_revocations: { findMany: () => [] },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          attachSnapshot(
            context.switchToHttp().getRequest(),
            dutySnapshot(DRAFTER, 'session-1'),
          );
          context.switchToHttp().getRequest().user = {
            sub: DRAFTER,
            sessionId: 'session-1',
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .overrideGuard(RecentReauthGuard)
      .useValue({ canActivate: stepUp })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const http = () => request(app.getHttpServer());

  it('J168 AC2 school routes pass the session tenant and the exact body fields', async () => {
    const body = { intent_id, base_version: 0, reason: 'r', pairs };
    await http()
      .post('/access/duty-rules/school/drafts')
      .send({ ...body, organization_id: SCHOOL })
      .expect(201);
    expect(service.draft).toHaveBeenCalledWith(actor, school, body);
    await http()
      .post(`/access/duty-rules/school/drafts/${draftId}/approvals`)
      .send({ intent_id, organization_id: SCHOOL })
      .expect(201);
    expect(service.approve).toHaveBeenCalledWith(actor, school, draftId, {
      intent_id,
    });
    await http()
      .post(`/access/duty-rules/school/drafts/${draftId}/publications`)
      .send({
        intent_id,
        organization_id: SCHOOL,
        effective_from: '2027-01-01T00:00:00Z',
      })
      .expect(201);
    expect(service.publish).toHaveBeenCalledWith(actor, school, draftId, {
      intent_id,
      effective_from: '2027-01-01T00:00:00Z',
    });
    await http()
      .get(`/access/duty-rules/school/drafts?organization_id=${SCHOOL}&take=5`)
      .expect(200);
    expect(service.list).toHaveBeenCalledWith(actor, school, { take: 5 });
  });

  it('J168 AC2 platform routes carry no tenant or school', async () => {
    const body = { intent_id, base_version: 0, reason: 'r', pairs };
    await http()
      .post('/access/duty-rules/platform/drafts')
      .send(body)
      .expect(201);
    await http()
      .post(`/access/duty-rules/platform/drafts/${draftId}/approvals`)
      .send({ intent_id })
      .expect(201);
    await http()
      .post(`/access/duty-rules/platform/drafts/${draftId}/publications`)
      .send({ intent_id })
      .expect(201);
    await http().get('/access/duty-rules/platform/drafts').expect(200);
    expect(service.draft).toHaveBeenCalledWith(actor, PLATFORM_SCOPE, body);
    expect(service.approve).toHaveBeenCalledWith(
      actor,
      PLATFORM_SCOPE,
      draftId,
      { intent_id },
    );
    expect(service.publish).toHaveBeenCalledWith(
      actor,
      PLATFORM_SCOPE,
      draftId,
      { intent_id },
    );
    expect(service.list).toHaveBeenCalledWith(actor, PLATFORM_SCOPE, {});
  });

  it.each([
    ['a tenant id', { tenant_id: TENANT }],
    ['an empty duty', { pairs: [{ operation_a: '', operation_b: 'x' }] }],
    ['no reason', { reason: '' }],
    ['a negative base version', { base_version: -1 }],
    ['too many pairs', { pairs: Array(201).fill(pairs[0]) }],
  ])('J168 AC2 refuses a draft body with %s', async (_name, bad) => {
    await http()
      .post('/access/duty-rules/platform/drafts')
      .send({ intent_id, base_version: 0, reason: 'r', pairs, ...bad })
      .expect(400);
    expect(service.draft).not.toHaveBeenCalled();
  });

  it('J168 AC2 a school request without a session tenant is refused', () => {
    const controller = app.get(SchoolDutyRulesController);
    expect(() =>
      controller.list(handlerRequest({ user: { sub: DRAFTER } }), {
        organization_id: SCHOOL,
      }),
    ).toThrow(expect.objectContaining({ status: 403 }));
    expect(() =>
      controller.list(handlerRequest({}), { organization_id: SCHOOL }),
    ).toThrow(expect.objectContaining({ status: 403 }));
  });

  it('J168 AC2 a request with no verified user is refused', () => {
    const controller = app.get(PlatformDutyRulesController);
    expect(() => controller.list(handlerRequest({}), {})).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(service.list).not.toHaveBeenCalled();
  });

  it('J168 AC2 every route answers only its response fields, never the digest or intent', () => {
    const stored = {
      id: 'd',
      pairs: [{ operation_a: 'a', operation_b: 'b', extra: 1 }],
      draft_id: 'd',
      version_no: 1,
      replayed: false,
      request_digest: 'secret',
      intent_id,
      tenant_id: TENANT,
    };
    const list = {
      current_version: 1,
      next_cursor: null,
      items: [{ ...stored, approval: stored, publication: null }],
    };
    for (const controller of CONTROLLERS) {
      for (const handler of handlersOf(controller)) {
        const dto: Type<unknown> = Reflect.getMetadata(
          RESPONSE_DTO_KEY,
          handler,
        );
        expect(dto).toBeDefined();
        const body = projectResponse(
          dto,
          handler.name === 'list' ? list : stored,
        );
        const wire = JSON.stringify(body);
        expect(wire).not.toMatch(/request_digest|intent_id|tenant_id|extra/);
        expect(wire).toContain(
          handler.name === 'approve' ? 'draft_id' : 'replayed',
        );
      }
    }
  });

  it('J168 AC2 school writes check standing before asking for a step-up', () => {
    for (const handler of handlersOf(SchoolDutyRulesController)) {
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
      const isWrite = Reflect.getMetadata(METHOD_METADATA, handler) !== 0;
      expect(guards).toEqual(
        isWrite ? [SchoolDutyRuleStandingGuard, RecentReauthGuard] : [],
      );
    }
  });

  it.each([
    ['draft', 'drafts', 'draft'],
    ['approve', `drafts/${draftId}/approvals`, 'decide'],
    ['publish', `drafts/${draftId}/publications`, 'decide'],
  ])(
    'J168 AC2 an unnamed person calling %s is refused without being asked to step up',
    async (_name, path, step) => {
      service.assertStanding.mockRejectedValueOnce(
        new ForbiddenException({ code: 'ACCESS.AUTHORITY.DENIED' }),
      );
      const response = await http()
        .post(`/access/duty-rules/school/${path}`)
        .send({ organization_id: SCHOOL })
        .expect(403);
      expect(response.body.code).toBe('ACCESS.AUTHORITY.DENIED');
      expect(service.assertStanding).toHaveBeenCalledWith(actor, school, step);
      expect(stepUp).not.toHaveBeenCalled();
    },
  );

  it('J168 AC2 a school write without a school id is refused at the guard', async () => {
    await http()
      .post('/access/duty-rules/school/drafts')
      .send({ organization_id: 'x' })
      .expect(403);
    expect(service.assertStanding).not.toHaveBeenCalled();
  });

  it('J168 AC2 the module binds the refusing authority by default', async () => {
    const providers: unknown[] = Reflect.getMetadata(
      'providers',
      DutyConflictsModule,
    );
    const binding = providers.find(
      (p) => (p as { provide?: unknown }).provide === DUTY_RULE_AUTHORITY,
    ) as { useClass: new () => { mayDraftSchoolRules(): Promise<boolean> } };
    const authority = new binding.useClass();
    await expect(authority.mayDraftSchoolRules()).resolves.toBe(false);
  });
});
