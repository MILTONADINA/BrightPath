import 'reflect-metadata';
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { LibraryCapability } from '../common/capabilities/library.capabilities';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LIBRARY_CAPABILITY_GRANTS } from './library-capability.guard';
import { LibraryLossesController } from './library-losses.controller';
import { LibraryLossesService } from './library-losses.service';
import { LibraryCopyLoansController } from './library-copy-loans.controller';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import { LibraryAllocationReservationsController } from './library-allocation-reservations.controller';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { LibraryFineAppealsController } from './library-fine-appeals.controller';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import { LibraryLicenceSeatsController } from './library-licence-seats.controller';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';

/**
 * FR-001 / FR-002 / FR-005 / FR-007 route-level proof for the target library
 * operations, over real HTTP routing, guards and the application validation
 * pipe: while no row is released every route is 404, once past the gate the
 * declared capability is required (a role is not authority), a malformed body is
 * 400 before the service, and a granted caller reaches the service with the
 * tenant and actor taken from the verified session, never from the body.
 */
const TENANT = 'tenant-routes';
const ACTOR = 'actor-routes';
const ID = '11111111-1111-4111-8111-111111111111';
const INTENT = '22222222-2222-4222-8222-222222222222';

interface RouteCase {
  name: string;
  method: 'post';
  path: string;
  capability: LibraryCapability;
  service: symbol | (new (...args: never[]) => object);
  handler: string;
  body: Record<string, unknown>;
  invalid: Record<string, unknown>;
}

const ROUTES: RouteCase[] = [
  {
    name: 'record loss',
    method: 'post',
    path: '/library/losses',
    capability: 'library.loss.record',
    service: LibraryLossesService,
    handler: 'record',
    body: { copy_id: ID, kind: 'lost', expected_version: 1, intent_id: INTENT },
    invalid: { copy_id: 'not-a-uuid', kind: 'lost', intent_id: INTENT },
  },
  {
    name: 'review loss',
    method: 'post',
    path: `/library/losses/${ID}/review`,
    capability: 'library.loss.review',
    service: LibraryLossesService,
    handler: 'review',
    body: { decision: 'confirmed', intent_id: INTENT },
    invalid: { decision: 'maybe', intent_id: INTENT },
  },
  {
    name: 'correct loss',
    method: 'post',
    path: `/library/losses/${ID}/corrections`,
    capability: 'library.loss.correct',
    service: LibraryLossesService,
    handler: 'correct',
    body: { base_version: 1, kind: 'damaged', reason: 'x', intent_id: INTENT },
    invalid: {
      base_version: 0,
      kind: 'damaged',
      reason: '',
      intent_id: INTENT,
    },
  },
  {
    name: 'commit copy loan',
    method: 'post',
    path: '/library/loans',
    capability: 'library.loan.commit',
    service: LibraryCopyLoansService,
    handler: 'commitCopyLoan',
    body: {
      copy_id: ID,
      borrower_id: ID,
      borrower_type: 'student',
      due_date: '2026-12-01',
      expected_version: 1,
      intent_id: INTENT,
    },
    invalid: { copy_id: ID, borrower_type: 'robot', intent_id: INTENT },
  },
  {
    name: 'reserve an allocation',
    method: 'post',
    path: '/library/allocation-reservations',
    capability: 'library.reserve',
    service: LibraryAllocationReservationsService,
    handler: 'reserve',
    body: {
      resource_kind: 'copy',
      resource_id: ID,
      borrower_id: ID,
      borrower_type: 'student',
      intent_id: INTENT,
    },
    invalid: {
      resource_kind: 'copy',
      resource_id: ID,
      borrower_id: ID,
      borrower_type: 'student',
      intent_id: INTENT,
      expires_at: '2030-01-01T00:00:00Z',
    },
  },
  {
    name: 'publish a reservation policy',
    method: 'post',
    path: '/library/allocation-reservations/policies',
    capability: 'library.reserve',
    service: LibraryAllocationReservationsService,
    handler: 'publishPolicy',
    body: { organization_id: ID, hold_hours: 48, intent_id: INTENT },
    invalid: { organization_id: ID, hold_hours: 0, intent_id: INTENT },
  },
  {
    name: 'cancel an allocation reservation',
    method: 'post',
    path: `/library/allocation-reservations/${ID}/cancel`,
    capability: 'library.reserve',
    service: LibraryAllocationReservationsService,
    handler: 'cancel',
    body: { intent_id: INTENT },
    invalid: { intent_id: 'nope' },
  },
  {
    name: 'publish a fine policy',
    method: 'post',
    path: '/library/fine-policies',
    capability: 'library.fine.assess',
    service: LibraryFineAppealsService,
    handler: 'publishPolicy',
    body: {
      organization_id: ID,
      currency: 'KES',
      max_amount_per_source: '500.00',
      appeal_window_days: 14,
      late_appeal_rule: 'refuse',
      intent_id: INTENT,
    },
    invalid: { organization_id: ID, currency: 'kes', intent_id: INTENT },
  },
  {
    name: 'assess a fine',
    method: 'post',
    path: '/library/fines',
    capability: 'library.fine.assess',
    service: LibraryFineAppealsService,
    handler: 'assess',
    body: { loan_id: ID, amount: '10.00', currency: 'KES', intent_id: INTENT },
    invalid: { loan_id: ID, amount: '-1', currency: 'KES', intent_id: INTENT },
  },
  {
    name: 'file a fine appeal',
    method: 'post',
    path: `/library/fines/${ID}/appeals`,
    capability: 'library.fine.assess',
    service: LibraryFineAppealsService,
    handler: 'fileAppeal',
    body: { reason: 'Returned on time', intent_id: INTENT },
    invalid: { intent_id: INTENT },
  },
  {
    name: 'decide a fine appeal',
    method: 'post',
    path: `/library/fine-appeals/${ID}/decision`,
    capability: 'library.fine.decide-appeal',
    service: LibraryFineAppealsService,
    handler: 'decideAppeal',
    body: { outcome: 'upheld', reason: 'Evidence reviewed', intent_id: INTENT },
    invalid: { outcome: 'upheld', intent_id: INTENT },
  },
  {
    name: 'grant a licence seat',
    method: 'post',
    path: `/library/licences/${ID}/seats`,
    capability: 'library.licence.write',
    service: LibraryLicenceSeatsService,
    handler: 'grantSeat',
    body: { holder_id: ID, intent_id: INTENT },
    invalid: { holder_id: 'x', intent_id: INTENT },
  },
  {
    name: 'release a licence seat',
    method: 'post',
    path: `/library/licences/seats/${ID}/release`,
    capability: 'library.licence.write',
    service: LibraryLicenceSeatsService,
    handler: 'releaseSeat',
    body: { intent_id: INTENT },
    invalid: { intent_id: 'x' },
  },
];

const SERVICES = [
  LibraryLossesService,
  LibraryCopyLoansService,
  LibraryAllocationReservationsService,
  LibraryFineAppealsService,
  LibraryLicenceSeatsService,
];

async function buildApp(released: boolean, granted: () => LibraryCapability[]) {
  const mocks = new Map<unknown, Record<string, jest.Mock>>();
  const providers = SERVICES.map((service) => {
    const mock: Record<string, jest.Mock> = {};
    for (const route of ROUTES.filter((r) => r.service === service)) {
      mock[route.handler] = jest.fn().mockResolvedValue({ ok: true });
    }
    mocks.set(service, mock);
    return { provide: service, useValue: mock };
  });
  let builder = Test.createTestingModule({
    controllers: [
      LibraryLossesController,
      LibraryCopyLoansController,
      LibraryAllocationReservationsController,
      LibraryFineAppealsController,
      LibraryLicenceSeatsController,
    ],
    providers: [
      ...providers,
      {
        provide: LIBRARY_CAPABILITY_GRANTS,
        useValue: { grantedCapabilities: async () => granted() },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest().user = {
          sub: ACTOR,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true });
  if (released) {
    builder = builder
      .overrideGuard(LibraryReleaseGuard)
      .useValue({ canActivate: () => true });
  }
  const moduleRef = await builder.compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, mocks };
}

describe('FR-001 FR-005 library routes answer 404 while no row is released', () => {
  let app: INestApplication;
  let mocks: Map<unknown, Record<string, jest.Mock>>;
  beforeAll(async () => {
    ({ app, mocks } = await buildApp(false, () => []));
  });
  afterAll(() => app.close());

  it.each(ROUTES)(
    'FR-005 $path ($name) is 404 LIBRARY_NOT_RELEASED even for a granted body and never reaches the service',
    async (route) => {
      const res = await request(app.getHttpServer())
        [route.method](route.path)
        .send(route.body);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('LIBRARY_NOT_RELEASED');
      expect(JSON.stringify(res.body)).not.toMatch(new RegExp(TENANT));
      expect(mocks.get(route.service)?.[route.handler]).not.toHaveBeenCalled();
    },
  );
});

describe('FR-001 FR-007 library routes require the declared capability grant', () => {
  let app: INestApplication;
  let mocks: Map<unknown, Record<string, jest.Mock>>;
  let granted: LibraryCapability[] = [];
  beforeAll(async () => {
    ({ app, mocks } = await buildApp(true, () => granted));
  });
  afterAll(() => app.close());
  beforeEach(() => {
    granted = [];
    for (const mock of mocks.values()) {
      for (const fn of Object.values(mock)) fn.mockClear();
    }
  });

  it.each(ROUTES)(
    'FR-001 $path ($name) is 403 LIBRARY_CAPABILITY_REQUIRED with no grant, whatever the role',
    async (route) => {
      const res = await request(app.getHttpServer())
        [route.method](route.path)
        .send(route.body);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('LIBRARY_CAPABILITY_REQUIRED');
      expect(mocks.get(route.service)?.[route.handler]).not.toHaveBeenCalled();
    },
  );

  it.each(ROUTES)(
    'FR-001 $path ($name) is refused when only a different capability is granted',
    async (route) => {
      granted = ['library.catalogue.write', 'library.copy.write'].filter(
        (c) => c !== route.capability,
      ) as LibraryCapability[];
      const res = await request(app.getHttpServer())
        [route.method](route.path)
        .send(route.body);
      expect(res.status).toBe(403);
      expect(mocks.get(route.service)?.[route.handler]).not.toHaveBeenCalled();
    },
  );

  it.each(ROUTES)(
    'FR-002 $path ($name) rejects a malformed or unknown-field body with 400 before the service',
    async (route) => {
      granted = [route.capability];
      const res = await request(app.getHttpServer())
        [route.method](route.path)
        .send(route.invalid);
      expect(res.status).toBe(400);
      expect(mocks.get(route.service)?.[route.handler]).not.toHaveBeenCalled();
    },
  );

  it.each(ROUTES)(
    'FR-001 $path ($name) reaches the service for a granted caller with tenant and actor from the session',
    async (route) => {
      granted = [route.capability];
      const res = await request(app.getHttpServer())
        [route.method](route.path)
        .send(route.body);
      expect(res.status).toBe(201);
      const handler = mocks.get(route.service)?.[route.handler];
      expect(handler).toHaveBeenCalledTimes(1);
      const args = handler?.mock.calls[0] as unknown[];
      expect(args).toContain(TENANT);
      expect(args).toContain(ACTOR);
    },
  );

  it('FR-001 a body-supplied tenant or actor is refused and never replaces the session identity', async () => {
    granted = ['library.loan.commit'];
    const res = await request(app.getHttpServer())
      .post('/library/loans')
      .send({ ...ROUTES[3].body, tenant_id: 'other-tenant' });
    expect(res.status).toBe(400);
    expect(
      mocks.get(LibraryCopyLoansService)?.commitCopyLoan,
    ).not.toHaveBeenCalled();
  });
});
