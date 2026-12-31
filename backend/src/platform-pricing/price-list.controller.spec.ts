import 'reflect-metadata';
import {
  ExecutionContext,
  INestApplication,
  Logger,
  RequestMethod,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GUARDS_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import type { App } from 'supertest/types';
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { routeContext } from '../common/testing/app-module-routes.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue/release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import type { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { PriceListController } from './price-list.controller';
import { PriceListService } from './price-list.service';
import { SchoolOfferController } from './school-offer.controller';
import { SchoolOfferService } from './school-offer.service';

const ID = '7b0d2a52-7a39-4f2b-9a57-1c2a3d4e5f60';
const ACTOR = '0e6b1c11-2d4a-4a7b-8c51-9f2a3b4c5d6e';

const ROUTES = [
  [PriceListController, 'list', 'GET', '/platform/pricing/versions'],
  [
    PriceListController,
    'inForce',
    'GET',
    '/platform/pricing/versions/in-force',
  ],
  [PriceListController, 'draft', 'POST', '/platform/pricing/versions'],
  [
    PriceListController,
    'approve',
    'POST',
    '/platform/pricing/versions/:draftId/approve',
  ],
  [
    SchoolOfferController,
    'draft',
    'POST',
    '/platform/pricing/schools/:schoolId/offers',
  ],
  [
    SchoolOfferController,
    'approve',
    'POST',
    '/platform/pricing/school-offers/:offerId/approve',
  ],
] as const;

const handlerOf = (controller: (typeof ROUTES)[number][0], name: string) =>
  Reflect.get(controller.prototype, name) as (...args: unknown[]) => unknown;

const price = {
  currency: 'KES',
  period: 'term',
  unit_minor: '12345',
  minimum_minor: '700000',
  prepaid: true,
  all_modules: true,
  setup_fee_minor: '0',
  sms_pricing: 'at_cost',
};
const priceDraft = {
  kind: 'price_list',
  effective_at: '2027-01-01T00:00:00Z',
  intent_id: 'intent-1',
  prices: { KENYA: price, AFRICA: price, WORLD: price },
};
const offerDraft = {
  valid_from: '2027-01-01T00:00:00Z',
  valid_to: '2027-02-01T00:00:00Z',
  entitlement_ends_at: '2027-05-01T00:00:00Z',
  tax_code: 'TEST',
  tax_rate: '0.0000',
  entitlements: {},
  terms_ref: 'TEST-TERMS',
  intent_id: 'intent-2',
};

describe('price list routes (FR-031, FR-032)', () => {
  let app: INestApplication<App>;
  const version = {
    id: ID,
    kind: 'price_list',
    state: 'draft',
    payload: { KENYA: { unit_minor: '1' } },
    secret_column: 'must not leave',
  };
  const lists = {
    draft: jest.fn().mockResolvedValue(version),
    approve: jest.fn().mockResolvedValue(version),
    list: jest.fn().mockResolvedValue({ items: [], next_cursor: null }),
    inForce: jest.fn().mockResolvedValue({ status: 'unavailable' }),
  };
  const offers = {
    draft: jest.fn().mockResolvedValue({ offer_id: ID }),
    approve: jest.fn().mockResolvedValue({ offer_id: ID }),
  };
  /** Extra subject fields of the signed-in request, for the next test only. */
  let impersonation: object = {};

  beforeAll(async () => {
    const signedIn = {
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: ACTOR,
          ...impersonation,
        };
        return true;
      },
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [PriceListController, SchoolOfferController],
      providers: [
        { provide: PriceListService, useValue: lists },
        { provide: SchoolOfferService, useValue: offers },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .overrideGuard(PlatformOperatorGrantGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    impersonation = {};
  });

  const http = () => request(app.getHttpServer());

  it('drafts, approves, lists and reads in force, passing the signed-in actor', async () => {
    await http()
      .post('/platform/pricing/versions')
      .send(priceDraft)
      .expect(201);
    expect(lists.draft).toHaveBeenCalledWith(
      ACTOR,
      priceDraft,
      expect.anything(),
    );
    await http()
      .post(`/platform/pricing/versions/${ID}/approve`)
      .send({ intent_id: 'intent-3' })
      .expect(201);
    expect(lists.approve).toHaveBeenCalledWith(
      ACTOR,
      ID,
      'intent-3',
      undefined,
      expect.anything(),
    );
    await http()
      .get(`/platform/pricing/versions?kind=region_map&limit=100&cursor=${ID}`)
      .expect(200);
    expect(lists.list).toHaveBeenCalledWith(ACTOR, {
      kind: 'region_map',
      limit: 100,
      cursor: ID,
    });
    await http().get('/platform/pricing/versions/in-force').expect(200);
    expect(lists.inForce).toHaveBeenCalledWith(ACTOR);
    await http()
      .post(`/platform/pricing/schools/${ID}/offers`)
      .send(offerDraft)
      .expect(201);
    expect(offers.draft).toHaveBeenCalledWith(
      ACTOR,
      ID,
      offerDraft,
      expect.anything(),
    );
    await http()
      .post(`/platform/pricing/school-offers/${ID}/approve`)
      .send({ intent_id: 'intent-4' })
      .expect(201);
    expect(offers.approve).toHaveBeenCalledWith(
      ACTOR,
      ID,
      'intent-4',
      expect.anything(),
    );
  });

  it('passes the scheduled versions an approver names, as ids only (FR-031)', async () => {
    const path = `/platform/pricing/versions/${ID}/approve`;
    await http()
      .post(path)
      .send({ intent_id: 'intent-5', supersedes_version_ids: [ID] })
      .expect(201);
    expect(lists.approve).toHaveBeenCalledWith(
      ACTOR,
      ID,
      'intent-5',
      [ID],
      expect.anything(),
    );
    lists.approve.mockClear();
    for (const supersedes_version_ids of [
      'all',
      ['not-an-id'],
      Array<string>(101).fill(ID),
    ])
      await http()
        .post(path)
        .send({ intent_id: 'intent-6', supersedes_version_ids })
        .expect(400);
    // A school offer approval replaces no version, so it takes no such field.
    await http()
      .post(`/platform/pricing/school-offers/${ID}/approve`)
      .send({ intent_id: 'intent-7', supersedes_version_ids: [ID] })
      .expect(400);
    expect(lists.approve).not.toHaveBeenCalled();
    expect(offers.approve).not.toHaveBeenCalled();
  });

  it.each([
    ['a number instead of minor-unit text', { unit_minor: 12345 }],
    ['a decimal point in minor units', { unit_minor: '123.45' }],
    ['a zero minimum', { minimum_minor: '0' }],
    ['another currency', { currency: 'EUR' }],
    ['another period', { period: 'year' }],
    ['a setup fee', { setup_fee_minor: '1' }],
    ['postpaid', { prepaid: false }],
    ['an unknown price field', { discount: '1' }],
  ])('refuses %s with 400', async (_name, change) => {
    const bad = { ...price, ...change };
    await http()
      .post('/platform/pricing/versions')
      .send({ ...priceDraft, prices: { ...priceDraft.prices, AFRICA: bad } })
      .expect(400);
    expect(lists.draft).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing idempotency key', { intent_id: undefined }],
    ['an unknown kind', { kind: 'discounts' }],
    ['no payload for the kind', { prices: undefined }],
    ['a region missing', { prices: { KENYA: price, AFRICA: price } }],
    ['a date that is not a date', { effective_at: 'tomorrow' }],
  ])('refuses %s with 400', async (_name, change) => {
    await http()
      .post('/platform/pricing/versions')
      .send({ ...priceDraft, ...change })
      .expect(400);
    expect(lists.draft).not.toHaveBeenCalled();
  });

  it('checks trial terms and the country map', async () => {
    const base = { effective_at: priceDraft.effective_at, intent_id: 'i-5' };
    for (const body of [
      {
        ...base,
        kind: 'trial_terms',
        terms: { length_days: 0, sms_allowance: 1 },
      },
      { ...base, kind: 'trial_terms', terms: { length_days: 14 } },
      { ...base, kind: 'region_map' },
    ])
      await http().post('/platform/pricing/versions').send(body).expect(400);
    await http()
      .post('/platform/pricing/versions')
      .send({ ...base, kind: 'region_map', countries: { KE: 'KENYA' } })
      .expect(201);
    expect(lists.draft).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a region outside the three', { countries: { KE: 'MARS' } }],
    ['a country code that is not two capitals', { countries: { ke: 'KENYA' } }],
    ['a nested country value', { countries: { KE: [] } }],
    ['prices that are not a price list', { prices: { KENYA: [] } }],
    ['trial terms that are not terms', { terms: { length_days: [] } }],
  ])('refuses a region map draft with %s', async (_name, change) => {
    await http()
      .post('/platform/pricing/versions')
      .send({
        kind: 'region_map',
        effective_at: priceDraft.effective_at,
        intent_id: 'i-6',
        countries: { KE: 'KENYA' },
        ...change,
      })
      .expect(400);
    expect(lists.draft).not.toHaveBeenCalled();
  });

  it.each([
    ['a price sent by the caller', { price_amount: '1.00' }],
    ['no tax code', { tax_code: undefined }],
    ['a tax rate of one', { tax_rate: '1' }],
    ['no entitlement end', { entitlement_ends_at: undefined }],
    ['no idempotency key', { intent_id: undefined }],
  ])('refuses an offer draft with %s', async (_name, change) => {
    await http()
      .post(`/platform/pricing/schools/${ID}/offers`)
      .send({ ...offerDraft, ...change })
      .expect(400);
    expect(offers.draft).not.toHaveBeenCalled();
  });

  it('refuses a page above 100 and an id that is not an id', async () => {
    await http()
      .get('/platform/pricing/versions?kind=region_map&limit=101')
      .expect(400);
    await http().get('/platform/pricing/versions').expect(400);
    await http()
      .post('/platform/pricing/versions/not-an-id/approve')
      .send({ intent_id: 'i' })
      .expect(400);
    expect(lists.list).not.toHaveBeenCalled();
    expect(lists.approve).not.toHaveBeenCalled();
  });

  const calls = () =>
    [...Object.values(lists), ...Object.values(offers)].flatMap(
      (mock) => mock.mock.calls,
    );

  it.each([
    ['get', '/platform/pricing/versions?kind=region_map', undefined],
    ['get', '/platform/pricing/versions/in-force', undefined],
    ['post', '/platform/pricing/versions', priceDraft],
    ['post', `/platform/pricing/versions/${ID}/approve`, { intent_id: 'i' }],
    ['post', `/platform/pricing/schools/${ID}/offers`, offerDraft],
    [
      'post',
      `/platform/pricing/school-offers/${ID}/approve`,
      { intent_id: 'i' },
    ],
  ] as const)(
    'refuses an impersonated actor on %s %s',
    async (method, path, body) => {
      for (const subject of [
        { actorSub: ID },
        { impersonationSessionId: ID },
      ]) {
        impersonation = subject;
        await http()[method](path).send(body).expect(403);
      }
      expect(calls()).toEqual([]);
    },
  );

  it.each([
    `/platform/pricing/schools/not-an-id/offers`,
    `/platform/pricing/school-offers/not-an-id/approve`,
  ])('refuses the malformed id in %s', async (path) => {
    await http()
      .post(path)
      .send(path.endsWith('offers') ? offerDraft : { intent_id: 'i' })
      .expect(400);
    expect(calls()).toEqual([]);
  });

  it.each([
    `/platform/pricing/versions/${ID}/approve`,
    `/platform/pricing/school-offers/${ID}/approve`,
  ])('refuses a missing or malformed idempotency key on %s', async (path) => {
    for (const body of [{}, { intent_id: 'has space' }, { intent_id: '' }])
      await http().post(path).send(body).expect(400);
    expect(calls()).toEqual([]);
  });

  it.each([
    ['a malformed idempotency key', { intent_id: 'has space' }],
    ['a start that is not a date', { valid_from: 'tomorrow' }],
    ['an empty tax code', { tax_code: '' }],
    ['a tax code over 50 characters', { tax_code: 'T'.repeat(51) }],
    ['a terms reference under 3 characters', { terms_ref: 'ab' }],
    ['entitlements that are not an object', { entitlements: 'all' }],
    ['a nested entitlement value', { entitlements: { grades: { x: [] } } }],
  ])('refuses an offer draft with %s', async (_name, change) => {
    await http()
      .post(`/platform/pricing/schools/${ID}/offers`)
      .send({ ...offerDraft, ...change })
      .expect(400);
    expect(offers.draft).not.toHaveBeenCalled();
  });

  it('documents the superseded state of a version', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    expect(document.components?.schemas?.PriceListVersionDto).toMatchObject({
      properties: {
        state: { enum: ['draft', 'approved', 'superseded', 'unapproved'] },
      },
    });
  });

  it('projects a version onto its declared fields only', async () => {
    const response = await http()
      .post('/platform/pricing/versions')
      .send(priceDraft)
      .expect(201);
    expect(response.body).toMatchObject({
      data: {
        id: ID,
        state: 'draft',
        payload: { KENYA: { unit_minor: '1' } },
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('secret_column');
  });

  it('every route declares its own response type', () => {
    const declared = ROUTES.map(([controller, name]) => {
      const dto = Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        handlerOf(controller, name),
      ) as { name: string };
      return dto.name;
    });
    expect(declared).toEqual([
      'PriceListPageDto',
      'PriceListInForceDto',
      'PriceListVersionDto',
      'PriceListVersionDto',
      'SchoolOfferViewDto',
      'SchoolOfferViewDto',
    ]);
  });

  it('documents every route', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    for (const [, , method, path] of ROUTES) {
      const documented =
        document.paths[path.replace(/:(\w+)/g, '{$1}')]?.[
          method.toLowerCase() as 'get' | 'post'
        ];
      expect(documented?.summary).toBeTruthy();
    }
  });

  it('every route sits behind sign-in and a live operator grant; writes need MFA proof', () => {
    for (const [controller, name, method] of ROUTES) {
      expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toEqual([
        SupabaseGuard,
        PlatformOperatorGrantGuard,
      ]);
      const handler = handlerOf(controller, name);
      expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
        method === 'GET' ? RequestMethod.GET : RequestMethod.POST,
      );
      expect(Reflect.getMetadata(MFA_PROOF_MODE_KEY, handler)).toBe(
        method === 'GET' ? undefined : 'required',
      );
    }
  });

  it.each(ROUTES.map((r) => [r[2], r[3], r[0], r[1]] as const))(
    'a release-restricted runtime refuses %s %s while no manifest admits it',
    async (method, path, controller, name) => {
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const env = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const guardOver = (entries: typeof RELEASE_CATALOGUE_ENTRIES) =>
          new ReleaseOperationGuard(
            new Reflector(),
            {
              isDisabled: () => Promise.resolve(false),
              isDisabledFresh: () => Promise.resolve(false),
            } as Partial<ReleaseDisableStateService> as ReleaseDisableStateService,
            new ReleaseCatalogueGateService(
              entries,
              {} as ReleaseCatalogueAdmissionService,
            ),
          );
        const binding = `${method} /api/v1${path}`;
        const context = () =>
          routeContext({
            binding,
            controller,
            handler: handlerOf(controller, name),
          });
        // Without a row for the binding the catalogue gate itself refuses it.
        const without = RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.binding !== binding,
        );
        expect(without.length).toBe(RELEASE_CATALOGUE_ENTRIES.length - 1);
        const caught: unknown = await guardOver(without)
          .canActivate(context())
          .catch((e: unknown) => e);
        expect(caught).toBeInstanceOf(DomainException);
        expect((caught as DomainException).code).toBe(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
        // The row is deny_only, so the gate itself refuses it, and the release
        // admission refuses it too while no manifest is admitted.
        await expect(
          guardOver(RELEASE_CATALOGUE_ENTRIES).canActivate(context()),
        ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(context()),
        ).toThrow(ServiceUnavailableException);
      } finally {
        process.env.NODE_ENV = env;
        warn.mockRestore();
      }
    },
  );

  it.each(ROUTES.map((r) => [r[2], r[3], r[0], r[1]] as const))(
    'a release-restricted runtime refuses %s %s: its row is admitted by nothing',
    (method, path, controller, name) => {
      const binding = `${method} /api/v1${path}`;
      const rows = RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.binding === binding,
      );
      expect(rows.map((row) => row.operation_class)).toEqual(['BUSINESS_HTTP']);
      expect(
        decideCatalogueGate({
          binding,
          index: buildGateIndex(RELEASE_CATALOGUE_ENTRIES),
          admitted: new Set(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      const production = jest.replaceProperty(
        process.env,
        'NODE_ENV',
        'production',
      );
      try {
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(
            routeContext({
              binding,
              controller,
              handler: handlerOf(controller, name),
            }),
          ),
        ).toThrow(ServiceUnavailableException);
      } finally {
        production.restore();
      }
    },
  );
});
