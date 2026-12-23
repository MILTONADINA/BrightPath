let configurationEnv: NodeJS.ProcessEnv;
beforeAll(() => {
  configurationEnv = { ...process.env };
  Object.assign(process.env, {
    TRUST_PROXY_HOPS: '0',
    API_PUBLIC_URL: 'https://api.example.test',
  });
});
afterAll(() => {
  process.env = configurationEnv;
});

/**
 * HTTP-level proof of the fee-policy list `limit` query parameter
 * (BP-FEE-POLICY-DRAFT-001).
 *
 * Query-string values arrive as strings. The DTO spec validates a JavaScript
 * number, so it cannot see the 400 a real `?limit=25` request gets. This spec
 * sends the query through the same global ValidationPipe that configureApp()
 * installs in production, on the real controller route.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { SupabaseGuard } from '../auth/supabase.guard';
import { FinanceCollectionApplicabilityGuard } from '../finance-collection/applicability/finance-collection-applicability.guard';
import { FinanceCollectionCapabilityGuard } from '../finance-collection/finance-collection-capability.guard';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const ROUTE = '/api/v1/finance/fee-policy-drafts';

describe('GET fee-policy-drafts ?limit= over HTTP (real ValidationPipe)', () => {
  let app: INestApplication;
  let list: jest.Mock;

  beforeAll(async () => {
    list = jest.fn(async () => ({ data: [], meta: { nextCursor: null } }));
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceFeePolicyController],
      providers: [
        { provide: FeePolicyService, useValue: { list } },
        { provide: FeePolicyPublishService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => { getRequest: () => Record<string, unknown> };
        }) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-1', tenant_id: TENANT };
          req.organizationScope = {
            tenantWide: false,
            organizationIds: [ORG_A],
          };
          return true;
        },
      })
      // FR-015: capability authority is proven in the controller and guard specs.
      .overrideGuard(FinanceCollectionApplicabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FinanceCollectionCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app, { skipCors: true });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => list.mockClear());

  it('accepts ?limit=25 (the Flutter default) and hands the service a number', async () => {
    const res = await request(app.getHttpServer())
      .get(ROUTE)
      .query({ limit: 25 });
    expect(res.status).toBe(200);
    expect(list).toHaveBeenCalledTimes(1);
    expect(list.mock.calls[0][0]).toMatchObject({ limit: 25 });
    expect(list.mock.calls[0][2]).toBe(TENANT);
  });

  it.each([1, 100])('accepts the boundary ?limit=%s', async (limit) => {
    const res = await request(app.getHttpServer()).get(ROUTE).query({ limit });
    expect(res.status).toBe(200);
    expect(list.mock.calls[0][0]).toMatchObject({ limit });
  });

  it('omits limit when the caller sends none, so the service default applies', async () => {
    const res = await request(app.getHttpServer()).get(ROUTE);
    expect(res.status).toBe(200);
    expect(list.mock.calls[0][0].limit).toBeUndefined();
  });

  it.each(['0', '101', 'abc', '2.5'])(
    'still refuses ?limit=%s with 400 before the service runs',
    async (limit) => {
      const res = await request(app.getHttpServer())
        .get(ROUTE)
        .query({ limit });
      expect(res.status).toBe(400);
      expect(list).not.toHaveBeenCalled();
    },
  );
});
