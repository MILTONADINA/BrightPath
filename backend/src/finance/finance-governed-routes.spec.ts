import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  Logger,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import * as snapshot from '../auth/request-authorization-snapshot.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import {
  compiledRoutesOf,
  routeContext,
} from '../common/testing/app-module-routes.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { FinanceGovernanceController } from './finance-governance.controller';
import { FinanceGovernanceGrantGuard } from './finance-governance-grant.guard';
import { FinanceGovernanceService } from './finance-governance.service';
import { ProcurementGovernanceController } from './procurement-governance.controller';
import { ProcurementGovernanceService } from './procurement-governance.service';

const ORG = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const ID = '33333333-3333-4333-8333-333333333333';
const TENANT = '44444444-4444-4444-8444-444444444444';
const USER = '55555555-5555-4555-8555-555555555555';

@Module({
  controllers: [FinanceGovernanceController, ProcurementGovernanceController],
})
class GovernedModule {}

const procurement = {
  draft: jest.fn(async () => ({ id: ID })),
  publish: jest.fn(async () => ({ id: ID })),
  listDrafts: jest.fn(async () => ({ data: [] })),
};
const governance = {
  draft: jest.fn(async () => ({ id: ID })),
  publish: jest.fn(async () => ({ id: ID })),
  listDrafts: jest.fn(async () => ({ data: [] })),
};
let identity: Record<string, unknown> = {};
const signIn: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    Object.assign(context.switchToHttp().getRequest(), {
      user: { sub: USER, tenant_id: TENANT, ...identity },
      organizationScope: { tenantWide: false, organizationIds: [ORG] },
    });
    return true;
  },
};

describe('FR-031/FR-032/FR-035 governed finance routes', () => {
  let app: INestApplication;
  const server = () => app.getHttpServer() as Parameters<typeof request>[0];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [
        FinanceGovernanceController,
        ProcurementGovernanceController,
      ],
      providers: [
        { provide: ProcurementGovernanceService, useValue: procurement },
        { provide: FinanceGovernanceService, useValue: governance },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signIn)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FinanceGovernanceGrantGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    identity = {};
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  const supplierBody = {
    organization_id: ORG,
    kind: 'SUPPLIER',
    event_kind: 'PUBLISH',
    supplier: { name: 'Acme' },
    intent_id: ID,
  };
  const orderBody = {
    organization_id: ORG,
    kind: 'PURCHASE_ORDER',
    event_kind: 'PUBLISH',
    currency: 'KES',
    order: {
      po_number: 'PO-1',
      supplier_id: ID,
      order_date: '2026-12-22',
      lines: [{ description: 'Chalk', quantity: '2', unit_price: '1.50' }],
    },
    intent_id: ID,
  };

  it('FR-031-AC-2 validates the body and passes only the closed fields on', async () => {
    const drafts = '/finance/procurement/governed/drafts';
    for (const bad of [
      { ...supplierBody, supplier: { name: 'Acme', bank_account: '01' } },
      { ...supplierBody, bank_account: '01' },
      { ...supplierBody, order: orderBody.order },
      { ...orderBody, supplier: { name: 'Acme' } },
      {
        ...orderBody,
        order: {
          ...orderBody.order,
          lines: [{ description: 'x', quantity: '1', unit_price: 1.5 }],
        },
      },
    ])
      await request(server()).post(drafts).send(bad).expect(400);
    expect(procurement.draft).not.toHaveBeenCalled();
    await request(server()).post(drafts).send(supplierBody).expect(201);
    await request(server()).post(drafts).send(orderBody).expect(201);
    expect(procurement.draft).toHaveBeenNthCalledWith(
      1,
      {
        tenantId: TENANT,
        userId: USER,
        scope: { tenantWide: false, organizationIds: [ORG] },
      },
      expect.objectContaining({ content: { name: 'Acme' }, kind: 'SUPPLIER' }),
    );
    expect(procurement.draft).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({
        content: expect.objectContaining({ po_number: 'PO-1' }),
        currency: 'KES',
      }),
    );
  });

  it('FR-031-AC-2 refuses a malformed line, id, date or reason before the service', async () => {
    const drafts = '/finance/procurement/governed/drafts';
    const line = orderBody.order.lines[0];
    const withLines = (lines: unknown[]) => ({
      ...orderBody,
      order: { ...orderBody.order, lines },
    });
    for (const bad of [
      withLines(Array.from({ length: 101 }, () => line)),
      withLines([{ ...line, quantity: 'two' }]),
      withLines([{ ...line, unit_price: '1.234' }]),
      { ...supplierBody, intent_id: 'not-a-uuid' },
    ])
      await request(server()).post(drafts).send(bad).expect(400);
    const body = { intent_id: ID, expected_previous_id: null, reason: 'ok' };
    await request(server())
      .post(`${drafts}/not-a-uuid/publish`)
      .send(body)
      .expect(400);
    for (const bad of [
      { ...body, effective_from: 'tomorrow' },
      { ...body, reason: 'r'.repeat(501) },
    ])
      await request(server())
        .post(`${drafts}/${ID}/publish`)
        .send(bad)
        .expect(400);
    expect(procurement.draft).not.toHaveBeenCalled();
    expect(procurement.publish).not.toHaveBeenCalled();
  });

  it('FR-032 publishes by draft id with an explicit predecessor', async () => {
    const path = `/finance/procurement/governed/drafts/${ID}/publish`;
    const body = { intent_id: ID, expected_previous_id: null, reason: 'ok' };
    await request(server()).post(path).send({ intent_id: ID }).expect(400);
    await request(server()).post(path).send(body).expect(201);
    expect(procurement.publish).toHaveBeenCalledWith(
      expect.objectContaining({ userId: USER }),
      ID,
      expect.objectContaining(body),
    );
  });

  it('FR-035-AC-5 lists at most 100 per page', async () => {
    for (const path of [
      '/finance/procurement/governed/drafts',
      '/finance/governance/drafts',
    ]) {
      await request(server()).get(`${path}?limit=101`).expect(400);
      await request(server()).get(`${path}?limit=100`).expect(200);
    }
    expect(governance.listDrafts).toHaveBeenCalledWith(
      TENANT,
      { tenantWide: false, organizationIds: [ORG] },
      expect.objectContaining({ limit: 100 }),
      { userId: USER, mfaVerified: false, impersonated: false },
    );
  });

  it('FR-035-AC-5 derives the school actor from the verified request', async () => {
    const draft = {
      organization_id: ORG,
      family: 'FUND',
      subject_ref: 'fund-1',
      content: { currency: 'KES' },
      intent_id: ID,
    };
    const publication = {
      organization_id: ORG,
      intent_id: ID,
      draft_id: ID,
      expected_previous_id: null,
      event_kind: 'PUBLISH',
      effective_from: '2026-12-22T00:00:00Z',
      effective_to: '2026-12-23T00:00:00Z',
      reason: 'r',
      evidence_ref: 'e',
      provenance_ref: 'p',
    };
    const spy = jest.spyOn(snapshot, 'requireRequestSnapshot').mockReturnValue({
      subjectId: USER,
      mfa: { sessionProven: true },
    } as never);
    await request(server())
      .post('/finance/governance/drafts')
      .send(draft)
      .expect(201);
    spy.mockImplementation(() => {
      throw new Error('no snapshot');
    });
    await request(server())
      .post('/finance/governance/publications')
      .send(publication)
      .expect(201);
    const actor = {
      tenantId: TENANT,
      organizationId: ORG,
      userId: USER,
      impersonated: false,
    };
    const { organization_id: _a, ...draftInput } = draft;
    const { organization_id: _b, ...publicationInput } = publication;
    expect(governance.draft).toHaveBeenCalledWith(
      { ...actor, mfaVerified: true },
      draftInput,
    );
    expect(governance.publish).toHaveBeenCalledWith(
      { ...actor, mfaVerified: false },
      publicationInput,
    );
  });

  it('FR-035-AC-1 counts only this session as elevated', async () => {
    const spy = jest.spyOn(snapshot, 'requireRequestSnapshot');
    for (const [subjectId, sessionProven, mfaVerified] of [
      [USER, false, false],
      [OTHER, true, false],
      [USER, true, true],
    ] as const) {
      spy.mockReturnValue({ subjectId, mfa: { sessionProven } } as never);
      await request(server()).get('/finance/governance/drafts').expect(200);
      expect(governance.listDrafts).toHaveBeenLastCalledWith(
        TENANT,
        expect.anything(),
        expect.anything(),
        { userId: USER, mfaVerified, impersonated: false },
      );
    }
  });

  it('FR-035-AC-5 refuses another school, unknown fields and impersonation', async () => {
    const draft = {
      organization_id: OTHER,
      family: 'FUND',
      subject_ref: 'fund-1',
      content: {},
      intent_id: ID,
    };
    const path = '/finance/governance/drafts';
    await request(server()).post(path).send(draft).expect(403);
    await request(server())
      .post(path)
      .send({ ...draft, organization_id: ORG, tenant_id: TENANT })
      .expect(400);
    identity = { actorSub: OTHER };
    await request(server()).get(path).expect(403);
    await request(server())
      .post(path)
      .send({ ...draft, organization_id: ORG })
      .expect(403);
    await request(server())
      .post('/finance/procurement/governed/drafts')
      .send(supplierBody)
      .expect(403);
    expect(governance.draft).not.toHaveBeenCalled();
    expect(governance.listDrafts).not.toHaveBeenCalled();
    expect(procurement.draft).not.toHaveBeenCalled();
  });

  it('FR-035-AC-5/AC-6 every governed route keeps its admission declaration and is refused in a release runtime', async () => {
    const reflector = new Reflector();
    const module = await Test.createTestingModule({
      providers: [
        Reflector,
        ReleaseOperationGuard,
        ReleaseCatalogueGateService,
        {
          provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
          useValue: RELEASE_CATALOGUE_ENTRIES,
        },
        {
          provide: ReleaseDisableStateService,
          useValue: { isDisabledFresh: () => Promise.resolve(false) },
        },
        {
          provide: ReleaseCatalogueAdmissionService,
          useValue: { admittedOperationIds: () => Promise.resolve(new Set()) },
        },
      ],
    }).compile();
    const guard = module.get(ReleaseOperationGuard);
    const routes = compiledRoutesOf(GovernedModule);
    expect(routes.map((route) => route.binding)).toHaveLength(6);
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    try {
      for (const route of routes) {
        // Procurement keeps its role narrowing; the fund and provider
        // routes declare a grant duty and no role (FR-035-AC-6).
        const governed = route.binding.includes('/finance/governance/');
        expect(reflector.get(ROLES_KEY, route.handler)).toEqual(
          governed ? undefined : ['admin', 'finance', 'bursar'],
        );
        expect(
          reflector.get('financeGovernanceDuties', route.handler) !== undefined,
        ).toBe(governed);
        await expect(
          guard.canActivate(routeContext(route)),
        ).rejects.toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
          status: 404,
        });
      }
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
      await module.close();
    }
  });
});
