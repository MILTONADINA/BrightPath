/**
 * Wave b wiring: every controller the wave added is registered in its feature
 * module (the real module class compiles and resolves it), its ports that have
 * no owner stay refusing, and every route of it is refused in a release runtime.
 */
import 'reflect-metadata';
import {
  RequestMethod,
  type ExecutionContext,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { APP_GUARD, ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditModule } from '../audit/audit.module';
import {
  ABSENT_OPERATION_EVIDENCE_PIPELINE,
  OPERATION_EVIDENCE_PIPELINE,
} from '../audit/operation-evidence-collectors.helper';
import { OPERATION_EVIDENCE_COLLECTORS } from '../audit/operation-evidence-publication.helper';
import { OperationEvidencePublicationsController } from '../audit/operation-evidence-publications.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
} from '../common/security-content/governed-record.helper';
import { RedirectAllowlistLifecycleController } from '../common/security-content/redirect-allowlist-lifecycle.controller';
import { OperatorGrantPlatformOperators } from '../common/security-content/redirect-allowlist-operators';
import { RedirectAllowlistLifecycleModule } from '../common/security-content/redirect-allowlist-lifecycle.module';
import { SecurityProfileLifecycleModule } from '../common/session-custody/security-profile-lifecycle.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
  REPORT_CARD_DELIVERY_APPROVERS,
} from '../record-boundaries/report-cards/report-card-delivery-governance.helper';
import { ReportCardDeliveryDraftController } from '../record-boundaries/report-cards/report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from '../record-boundaries/report-cards/report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from '../record-boundaries/report-cards/report-card-delivery-policy.controller';
import { ReportCardDeliveryModule } from '../record-boundaries/report-cards/report-card-delivery.module';
import { FacilitySafetyDecisionsController } from './facility-safety-decisions.controller';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SecurityGovernanceModule } from './security-governance.module';
import { SecurityGovernedController } from './security-governed.controller';
import { SECURITY_LIFECYCLE_AUTHORITY } from './security-governed-lifecycle.helper';
import { SECURITY_CAPABILITY_GRANTS } from './security-operations-capability.guard';
import { SecurityOpsModule } from './security-ops.module';
import { StoredSecurityCapabilityGrants } from './stored-security-capability-grants';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';
import { SecurityRoundAssignmentsController } from './security-round-assignments.controller';

const WAVE: Array<[string, Type<unknown>, Array<Type<object>>]> = [
  [
    'SecurityGovernanceModule',
    SecurityGovernanceModule,
    [SecurityEntryProceduresController, SecurityRetentionPoliciesController],
  ],
  [
    'SecurityOpsModule',
    SecurityOpsModule,
    [
      SecurityGovernedController,
      FacilitySafetyDecisionsController,
      SecurityRoundAssignmentsController,
    ],
  ],
  [
    'RedirectAllowlistLifecycleModule',
    RedirectAllowlistLifecycleModule,
    [RedirectAllowlistLifecycleController],
  ],
  ['AuditModule', AuditModule, [OperationEvidencePublicationsController]],
  [
    'ReportCardDeliveryModule',
    ReportCardDeliveryModule,
    [
      ReportCardDeliveryDraftController,
      ReportCardDeliveryPolicyController,
      ReportCardDeliveryObservationController,
    ],
  ],
];

const compile = (module: Type<unknown>) =>
  Test.createTestingModule({ imports: [PrismaModule, module] })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();

describe('AC2 every wave controller is registered in its feature module', () => {
  it.each(WAVE)(
    '%s compiles with its own providers and resolves its controllers',
    async (_name, module, controllers) => {
      const testing = await compile(module);
      const contextId = ContextIdFactory.create();
      testing.registerRequestByContextId({ user: {} }, contextId);
      for (const controller of controllers) {
        await expect(
          testing.resolve(controller, contextId, { strict: false }),
        ).resolves.toBeInstanceOf(controller);
      }
    },
  );
});

describe('AC3 a port with no owner stays refusing', () => {
  it('SecurityOpsModule binds the stored security grant source', async () => {
    const testing = await compile(SecurityOpsModule);
    expect(
      testing.get(SECURITY_CAPABILITY_GRANTS, { strict: false }),
    ).toBeInstanceOf(StoredSecurityCapabilityGrants);
  });

  it.each([['security profile operator', SecurityProfileLifecycleModule]])(
    'keeps the refusing %s',
    async (_name, module) => {
      const testing = await compile(module);
      expect(testing.get(PLATFORM_OPERATORS, { strict: false })).toBe(
        REFUSING_PLATFORM_OPERATORS,
      );
    },
  );

  it('binds the redirect allowlist operator to the live operator grant', async () => {
    const testing = await compile(RedirectAllowlistLifecycleModule);
    expect(testing.get(PLATFORM_OPERATORS, { strict: false })).toBeInstanceOf(
      OperatorGrantPlatformOperators,
    );
  });

  it('keeps the refusing report-card delivery approver: no grant family names it', async () => {
    const testing = await compile(ReportCardDeliveryModule);
    expect(testing.get(REPORT_CARD_DELIVERY_APPROVERS, { strict: false })).toBe(
      REFUSE_REPORT_CARD_DELIVERY_APPROVERS,
    );
  });

  it('keeps the absent evidence pipeline behind the bound collectors', async () => {
    const testing = await compile(AuditModule);
    expect(testing.get(OPERATION_EVIDENCE_PIPELINE, { strict: false })).toBe(
      ABSENT_OPERATION_EVIDENCE_PIPELINE,
    );
    const contextId = ContextIdFactory.create();
    testing.registerRequestByContextId({ user: {} }, contextId);
    await expect(
      testing.resolve(OPERATION_EVIDENCE_COLLECTORS, contextId, {
        strict: false,
      }),
    ).resolves.toMatchObject({ isNamedApprover: expect.any(Function) });
  });

  it('SecurityOpsModule binds the school-named lifecycle appointments', async () => {
    const testing = await compile(SecurityOpsModule);
    const contextId = ContextIdFactory.create();
    testing.registerRequestByContextId({ user: {} }, contextId);
    await expect(
      testing.resolve(SECURITY_LIFECYCLE_AUTHORITY, contextId, {
        strict: false,
      }),
    ).resolves.toMatchObject({ resolve: expect.any(Function) });
  });

  it('SecurityGovernanceModule binds the stored security grant source', async () => {
    const testing = await compile(SecurityGovernanceModule);
    expect(
      testing.get(SECURITY_CAPABILITY_GRANTS, { strict: false }),
    ).toBeInstanceOf(StoredSecurityCapabilityGrants);
  });
});

const VERBS: Partial<Record<RequestMethod, 'get' | 'post'>> = {
  [RequestMethod.GET]: 'get',
  [RequestMethod.POST]: 'post',
};

function routesOf(controller: Type<object>) {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler: unknown = Reflect.get(prototype, name);
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof method !== 'number') return [];
    const verb = VERBS[method as RequestMethod];
    if (!verb) throw new Error(`unmodelled verb on ${controller.name}.${name}`);
    const path =
      `/${base}/${String(Reflect.getMetadata(PATH_METADATA, handler))}`
        .replace(/\/+/g, '/')
        .replace(/\/$/, '')
        .replace(/:[^/]+/g, '30000000-0000-4000-8000-000000000001');
    return [{ verb, path }];
  });
}

describe('AC2 every wave route is refused in a release runtime', () => {
  const controllers = WAVE.flatMap(([, , owned]) => owned);
  let app: INestApplication;

  beforeAll(async () => {
    const testing = await Test.createTestingModule({
      controllers,
      providers: [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }],
    })
      // Controller collaborators only: the guard's optional release ports stay
      // absent, as in an app without a release authority.
      .useMocker((token) => (typeof token === 'function' ? {} : undefined))
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: (_context: ExecutionContext) => true })
      .compile();
    app = testing.createNestApplication({ logger: false });
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers RELEASE_AUTHORITY_UNAVAILABLE on all of them', async () => {
    const routes = controllers.flatMap(routesOf);
    expect(routes).toHaveLength(32);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (const { verb, path } of routes) {
        const answer = await request(app.getHttpServer())[verb](path);
        expect([path, answer.status]).toEqual([path, 503]);
        expect(answer.body).toMatchObject({
          error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
        });
      }
    } finally {
      process.env.NODE_ENV = previous;
    }
  });
});
