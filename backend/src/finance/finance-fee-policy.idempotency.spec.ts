import { ConflictException } from '@nestjs/common';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { from, lastValueFrom } from 'rxjs';
import { FinanceCollectionApplicabilityGuard } from '../finance-collection/applicability/finance-collection-applicability.guard';
import { FinanceCollectionCapabilityGuard } from '../finance-collection/finance-collection-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';

/**
 * Replay through the real global IdempotencyInterceptor (app.module APP_INTERCEPTOR)
 * in front of the real controller. The key table is an in-memory stand-in for
 * `idempotency_keys`, so a replay is observable as "the handler was not called".
 */

type ActorRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const KEY = 'fee-policy-create-1';
const path = '/api/v1/finance/fee-policy-drafts';

type KeyRow = { key: string; response: unknown; expires_at: Date };

describe('fee-policy draft create replays under the idempotency interceptor', () => {
  let rows: Map<string, KeyRow>;
  let policies: { create: jest.Mock };
  let publisher: { publish: jest.Mock };
  let interceptor: IdempotencyInterceptor;
  let controller: FinanceFeePolicyController;

  const idempotencyKeys = {
    create: jest.fn(async ({ data }: { data: KeyRow }) => {
      if (rows.has(data.key)) {
        throw Object.assign(new Error('unique'), { code: 'P2002' });
      }
      rows.set(data.key, { ...data });
      return data;
    }),
    findFirst: jest.fn(async ({ where }: { where: { key: string } }) => {
      return rows.get(where.key) ?? null;
    }),
    update: jest.fn(
      async ({
        where,
        data,
      }: {
        where: { key: string };
        data: Partial<KeyRow>;
      }) => {
        const row = rows.get(where.key);
        if (!row) throw new Error('no key row');
        Object.assign(row, data);
        return row;
      },
    ),
    updateMany: jest.fn(),
    deleteMany: jest.fn(),
  };

  const schoolScope = { tenantWide: false, organizationIds: [ORG_A] };
  const request = {
    method: 'POST',
    path,
    url: path,
    headers: { 'idempotency-key': KEY },
    query: {},
    params: {},
    body: { name: 'Term 1', academic_year_id: ORG_A },
    user: { sub: 'user-1', tenant_id: TENANT },
    organizationScope: schoolScope,
  };

  /** The request-shaped object the interceptor and controller both read. */
  const actorOf = (req: typeof request): ActorRequest => ({
    user: req.user,
    organizationScope: req.organizationScope,
  });

  /**
   * Nest hands the interceptor the real controller method and class; the
   * Reflector reads SkipIdempotency metadata from both, so they must be the
   * actual route targets, not undefined.
   */
  const httpContext = (
    req: object,
    handler: 'createFeePolicy' | 'publishFeePolicy' = 'createFeePolicy',
  ): ExecutionContext => {
    const http = {
      getRequest: jest.fn().mockReturnValue(req),
      getResponse: jest.fn(),
      getNext: jest.fn(),
    };
    return {
      getClass: jest.fn().mockReturnValue(FinanceFeePolicyController),
      getHandler: jest
        .fn()
        .mockReturnValue(FinanceFeePolicyController.prototype[handler]),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue(http),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getType: jest.fn(),
    };
  };

  /** One POST through the interceptor, with the controller as the handler. */
  const post = (req: typeof request) => {
    const handler: CallHandler = {
      handle: () =>
        from(
          controller.createFeePolicy(
            actorOf(req),
            req.body,
            req.headers['idempotency-key'],
          ),
        ),
    };
    return lastValueFrom(interceptor.intercept(httpContext(req), handler));
  };

  /** One publish of a draft through the same interceptor and controller. */
  const publish = (draftId: string, expectedRevision: number) => {
    const req = {
      ...request,
      path: `${path}/${draftId}/publish`,
      url: `${path}/${draftId}/publish`,
      body: { expected_revision: expectedRevision },
    };
    const handler: CallHandler = {
      handle: () =>
        from(
          controller.publishFeePolicy(
            actorOf(request),
            draftId,
            req.body,
            request.headers['idempotency-key'],
          ),
        ),
    };
    return lastValueFrom(
      interceptor.intercept(httpContext(req, 'publishFeePolicy'), handler),
    );
  };

  beforeEach(async () => {
    rows = new Map();
    policies = {
      create: jest.fn(async () => ({ id: 'draft-1', revision: 1 })),
    };
    publisher = { publish: jest.fn() };
    jest.clearAllMocks();

    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        IdempotencyInterceptor,
        FinanceFeePolicyController,
        {
          provide: PrismaService,
          useValue: { idempotency_keys: idempotencyKeys },
        },
        { provide: FeePolicyService, useValue: policies },
        { provide: FeePolicyPublishService, useValue: publisher },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      // FR-015: capability authority is proven in the controller and guard specs.
      .overrideGuard(FinanceCollectionApplicabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FinanceCollectionCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    interceptor = moduleRef.get(IdempotencyInterceptor);
    controller = moduleRef.get(FinanceFeePolicyController);
  });

  it('replays the first response for the same key and body without a second draft', async () => {
    const first = await post(request);
    const replay = await post(request);

    expect(replay).toEqual(first);
    expect(policies.create).toHaveBeenCalledTimes(1);
  });

  it('a lost publish retried with the same key replays the first version and publishes once', async () => {
    const DRAFT = '66666666-6666-4666-8666-666666666666';
    publisher.publish.mockResolvedValue({ id: 'v1', version_no: 1 });

    const first = await publish(DRAFT, 1);
    const replay = await publish(DRAFT, 1);

    expect(replay).toEqual(first);
    expect(publisher.publish).toHaveBeenCalledTimes(1);
  });

  it('refuses a reused key bound to a different draft body', async () => {
    await post(request);
    const changed = {
      ...request,
      body: { name: 'Term 2', academic_year_id: ORG_A },
    };

    await expect(post(changed)).rejects.toThrow(ConflictException);
    expect(policies.create).toHaveBeenCalledTimes(1);
  });
});
