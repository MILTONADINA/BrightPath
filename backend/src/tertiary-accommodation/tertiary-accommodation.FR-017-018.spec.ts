/**
 * Feature 06 FR-017 (authority and scope) and FR-018 (release), over the real
 * module, guards and validation pipe.
 */
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
  ServiceUnavailableException,
  type Type,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import {
  declaredResponseKeys,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  FINANCE_COLLECTION_REQUIREMENT_KEY,
  FinanceCollectionApplicabilityGuard,
} from '../finance-collection/applicability/finance-collection-applicability.guard';
import { OPERATION_DISABLED_MESSAGE } from '../identity/identity-requirement-gate';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  AccommodationStore,
  ACTOR,
  SCHOOL,
  TENANT,
  VERSION,
} from './tertiary-accommodation.spec-helper';
import { TertiaryAccommodationGrants } from './tertiary-accommodation.grants';
import type * as AccommodationModule from './tertiary-accommodation.module';
import {
  TERTIARY_ACCOMMODATION_CONTROLLERS,
  TertiaryAccommodationModule,
} from './tertiary-accommodation.module';

const ID = '11111111-1111-4111-8111-111111111111';
const HOSTEL = {
  organization_id: SCHOOL,
  hostel_code: 'H1',
  hostel_name: 'Baobab Hall',
};

type Method = 'get' | 'post' | 'patch';
const READ = ['tertiary.accommodation.read'];
const DRAFT = ['tertiary.accommodation.draft'];
const APPROVE = ['tertiary.accommodation.approve'];
// A read admits either grant, so the source is asked for both.
const VIEW = [...READ, ...DRAFT, ...APPROVE];
const ROUTES: Array<[Method, string, object | undefined, string[]]> = [
  ['post', '/tertiary/hostels', HOSTEL, DRAFT],
  ['patch', `/tertiary/hostels/${ID}`, {}, DRAFT],
  ['post', `/tertiary/hostels/${ID}/retire`, {}, DRAFT],
  ['post', `/tertiary/hostels/${ID}/reopen`, {}, DRAFT],
  ['get', `/tertiary/hostels/${ID}/rooms`, undefined, VIEW],
  [
    'post',
    `/tertiary/hostels/${ID}/rooms`,
    { room_number: '1', capacity: 1 },
    DRAFT,
  ],
  ['post', `/tertiary/hostels/${ID}/rooms/${ID}/close`, {}, DRAFT],
  ['post', `/tertiary/hostels/${ID}/rooms/${ID}/reopen`, {}, DRAFT],
  ['get', '/tertiary/hostel-allocations', undefined, VIEW],
  [
    'post',
    '/tertiary/hostel-allocations',
    {
      room_id: ID,
      bed_number: 'A',
      semester_id: ID,
      student_program_enrollment_id: ID,
    },
    DRAFT,
  ],
  [
    'post',
    `/tertiary/hostel-allocations/${ID}/check-in`,
    { check_in_date: '2026-01-10' },
    APPROVE,
  ],
  [
    'post',
    `/tertiary/hostel-allocations/${ID}/check-out`,
    { check_out_date: '2026-01-10' },
    APPROVE,
  ],
  ['post', `/tertiary/hostel-allocations/${ID}/cancel`, {}, APPROVE],
  ['get', '/tertiary/hostels', undefined, VIEW],
  ['get', '/tertiary/accommodation-options', undefined, VIEW],
  ['post', `/tertiary/hostels/${ID}/approve`, { version: 0 }, APPROVE],
  [
    'post',
    `/tertiary/hostel-allocations/${ID}/approve`,
    { version: 0 },
    APPROVE,
  ],
  ['get', '/tertiary/hostel-changes', undefined, VIEW],
  ['post', `/tertiary/hostels/${ID}/changes`, { kind: 'retire' }, DRAFT],
  ['post', `/tertiary/hostel-changes/${ID}/approve`, { version: 0 }, APPROVE],
  ['post', `/tertiary/hostel-changes/${ID}/reject`, {}, APPROVE],
];

interface Session {
  sub: string;
  tenant_id: string;
  actorSub?: string;
}

class FakeSession implements CanActivate {
  user: Session = { sub: ACTOR, tenant_id: TENANT };
  canActivate(context: ExecutionContext): boolean {
    const req = context
      .switchToHttp()
      .getRequest<{ user: Session; organizationScope?: unknown }>();
    req.user = this.user;
    return true;
  }
}

async function boot(
  grants?: {
    hostel: TertiaryAccommodationCapability[];
    finance: boolean;
  },
  // Models a signed invoice-issue row, so the capability behind it is reachable.
  invoiceIssueApplicable = true,
) {
  const store = AccommodationStore.seeded();
  const session = new FakeSession();
  const asked: string[] = [];
  const financeAsked: string[] = [];
  let builder = Test.createTestingModule({
    imports: [PrismaModule, TertiaryAccommodationModule],
  })
    .overrideProvider(PrismaService)
    .useValue(store.client)
    .overrideProvider(FinanceCollectionCapabilityService)
    .useValue({
      organizationsWith: (_t: string, _a: string, capability: string) => {
        financeAsked.push(capability);
        return Promise.resolve(grants?.finance ? [SCHOOL] : []);
      },
    })
    .overrideGuard(SupabaseGuard)
    .useValue(session);
  if (invoiceIssueApplicable) {
    builder = builder
      .overrideGuard(FinanceCollectionApplicabilityGuard)
      .useValue({ canActivate: () => true });
  }
  if (grants) {
    builder = builder.overrideProvider(TertiaryAccommodationGrants).useValue({
      schoolsWith: (
        _t: string,
        _a: string,
        capability: TertiaryAccommodationCapability,
      ) => {
        asked.push(capability);
        return Promise.resolve(
          grants.hostel.includes(capability) ? [SCHOOL] : [],
        );
      },
    });
  }
  const moduleRef = await builder.compile();
  const app: INestApplication<App> = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  const send = (method: Method, path: string, body?: object) => {
    const call = request(app.getHttpServer())[method](path);
    return body ? call.send(body) : call;
  };
  return { app, store, session, asked, financeAsked, send };
}

const EVERY: TertiaryAccommodationCapability[] = [
  'tertiary.accommodation.read',
  'tertiary.accommodation.draft',
  'tertiary.accommodation.approve',
];

describe('FR-017 authority (J088, J104)', () => {
  it('denies every route while no grant source exists', async () => {
    const { app, store, send } = await boot();

    for (const [method, path, body] of ROUTES) {
      expect((await send(method, path, body)).status).toBe(403);
    }
    expect(
      (
        await send('post', `/tertiary/hostel-allocations/${ID}/charge`, {
          fee_policy_version_id: VERSION,
        })
      ).status,
    ).toBe(403);
    expect(store.rows.university_hostels).toHaveLength(0);
    await app.close();
  });

  it('asks each route for exactly its own capability', async () => {
    const { app, asked, send } = await boot({ hostel: [], finance: false });

    for (const [method, path, body, capability] of ROUTES) {
      asked.length = 0;
      await send(method, path, body);
      expect([path, asked]).toEqual([path, capability]);
    }
    await app.close();
  });

  it('charges only on finance.invoice.issue, whatever hostel capabilities are held', async () => {
    const { app, asked, financeAsked, send } = await boot({
      hostel: EVERY,
      finance: false,
    });

    const res = await send(
      'post',
      `/tertiary/hostel-allocations/${ID}/charge`,
      {
        fee_policy_version_id: VERSION,
      },
    );

    expect(res.status).toBe(403);
    expect(financeAsked).toEqual(['finance.invoice.issue']);
    expect(asked).toEqual([]);
    await app.close();
  });

  it('refuses the charge to a finance holder while the invoice-issue row is pending', async () => {
    const { app, financeAsked, send } = await boot(
      { hostel: EVERY, finance: true },
      false,
    );

    const res = await send(
      'post',
      `/tertiary/hostel-allocations/${ID}/charge`,
      { fee_policy_version_id: VERSION },
    );

    expect(res.status).toBe(404);
    expect(financeAsked).toEqual([]);
    await app.close();
  });

  it('serves a granted actor and refuses the same actor while impersonating', async () => {
    const { app, store, session, send } = await boot({
      hostel: EVERY,
      finance: true,
    });

    const made = await send('post', '/tertiary/hostels', HOSTEL);
    session.user = { ...session.user, actorSub: 'support' };
    const refused = await send('post', '/tertiary/hostels', {
      ...HOSTEL,
      hostel_code: 'H2',
    });

    expect(made.status).toBe(201);
    expect(refused.status).toBe(403);
    expect(store.rows.university_hostels).toHaveLength(1);
    await app.close();
  });

  it('rejects unknown, private and malformed input before any write', async () => {
    const { app, store, send } = await boot({ hostel: EVERY, finance: true });
    const allocate = {
      room_id: ID,
      bed_number: 'A',
      semester_id: ID,
      student_program_enrollment_id: ID,
    };

    const statuses = await Promise.all(
      [
        send('post', '/tertiary/hostel-allocations', {
          ...allocate,
          special_requirements: 'wheelchair',
        }),
        send('post', '/tertiary/hostel-allocations', {
          ...allocate,
          bed_number: '   ',
        }),
        send('post', `/tertiary/hostel-allocations/${ID}/check-in`, {
          check_in_date: '2026-02-30',
        }),
        send('post', '/tertiary/hostels', { ...HOSTEL, tenant_id: ID }),
        send('post', `/tertiary/hostels/${ID}/rooms`, {
          room_number: '1',
          capacity: 0,
        }),
        send('get', '/tertiary/hostel-allocations?limit=101'),
      ].map(async (call) => (await call).status),
    );

    expect(statuses).toEqual([400, 400, 400, 400, 400, 400]);
    expect(store.rows.hostel_allocations).toHaveLength(0);
    await app.close();
  });
});

describe('FR-018 release (J088, J104)', () => {
  const names = TERTIARY_ACCOMMODATION_CONTROLLERS.map((c) => c.name);

  it('is routed in a release-restricted build, and refused there until a manifest admits it', () => {
    expect(names).toEqual([
      'TertiaryHostelsController',
      'TertiaryHostelRoomsController',
      'TertiaryHostelAllocationsController',
      'TertiaryAccommodationChargeController',
      'TertiaryHousingController',
      'TertiaryHostelChangesController',
    ]);
    const saved = {
      NODE_ENV: process.env.NODE_ENV,
      VERCEL: process.env.VERCEL,
    };
    process.env.NODE_ENV = 'production';
    process.env.VERCEL = '1';
    try {
      let mounted: string[] = [];
      jest.isolateModules(() => {
        const built = jest.requireActual<typeof AccommodationModule>(
          './tertiary-accommodation.module',
        ).TertiaryAccommodationModule;
        mounted = (
          Reflect.getMetadata('controllers', built) as Type<unknown>[]
        ).map((c) => c.name);
      });
      expect(mounted).toEqual(names);

      // The global admission guard, with no admitter provided.
      const admission = new ReleaseAdmissionGuard(new Reflector());
      let refused = 0;
      for (const controller of TERTIARY_ACCOMMODATION_CONTROLLERS) {
        const prototype = controller.prototype as object;
        for (const name of Object.getOwnPropertyNames(prototype)) {
          if (name === 'constructor') continue;
          const handler = Object.getOwnPropertyDescriptor(prototype, name)
            ?.value as () => unknown;
          expect(() =>
            admission.canActivate(
              new ExecutionContextHost([], controller, handler),
            ),
          ).toThrow(ServiceUnavailableException);
          refused += 1;
        }
      }
      expect(refused).toBe(22);
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it('lists each of its twenty-two routes once, behind manifest admission', () => {
    const listed = RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      / \/api\/v1\/tertiary\/(hostel|accommodation-options)/.test(e.binding),
    );
    const expected = [
      ...ROUTES.map(([method, path]) =>
        `${method.toUpperCase()} /api/v1${path}`
          .replace(`/hostels/${ID}`, '/hostels/:hostelId')
          .replace(`/rooms/${ID}`, '/rooms/:roomId')
          .replace(`/hostel-changes/${ID}`, '/hostel-changes/:changeId')
          .replace(`/hostel-allocations/${ID}`, '/hostel-allocations/:id'),
      ),
      'POST /api/v1/tertiary/hostel-allocations/:id/charge',
    ];

    expect(listed.map((e) => e.binding).sort()).toEqual(expected.sort());
    for (const entry of listed) {
      // Housing rows cite the capability that opens them; the rest their own id.
      const op = entry.catalogue_operation_id;
      const housing =
        op.startsWith('tertiary.hostel') && !op.endsWith('.charge');
      const duty = /\.(list|options)$/.test(op)
        ? 'read'
        : /\.(approve|reject|check_in|check_out|cancel)$/.test(op)
          ? 'approve'
          : 'draft';
      expect(entry.requirement_id).toBe(
        housing ? `tertiary.accommodation.${duty}` : op,
      );
      expect(entry.gates).toContain('manifest-admission');
      expect(entry.boot_rule).toBeUndefined();
    }
  });

  it('projects every response onto a DTO with no money or private column', () => {
    const handlers = TERTIARY_ACCOMMODATION_CONTROLLERS.flatMap(
      (controller) => {
        const prototype = controller.prototype as object;
        return Object.getOwnPropertyNames(prototype)
          .filter((name) => name !== 'constructor')
          .map((name) => ({
            name: `${controller.name}.${name}`,
            handler: Object.getOwnPropertyDescriptor(prototype, name)
              ?.value as object,
          }));
      },
    );
    const declared = handlers.map(({ name, handler }) => {
      const dto = Reflect.getMetadata(RESPONSE_DTO_KEY, handler) as
        Type<unknown> | undefined;
      return { name, keys: dto ? declaredResponseKeys(dto) : [] };
    });

    expect(handlers).toHaveLength(22);
    expect(declared.filter((d) => d.keys.length === 0)).toEqual([]);
    for (const { keys } of declared) {
      for (const column of [
        'special_requirements',
        'payment_status',
        'amount_due',
        'amount_paid',
        'fee_per_semester',
      ]) {
        expect(keys).not.toContain(column);
      }
    }
  });

  it('puts the charge behind the invoice-issue applicability decision', () => {
    const controller = TERTIARY_ACCOMMODATION_CONTROLLERS.find(
      (c) => c.name === 'TertiaryAccommodationChargeController',
    ) as Type<unknown>;
    const handler = Object.getOwnPropertyDescriptor(
      controller.prototype as object,
      'charge',
    )?.value as () => unknown;
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      controller,
    ) as Type<unknown>[];

    expect(guards.map((guard) => guard.name)).toEqual([
      'SupabaseGuard',
      'FinanceCollectionApplicabilityGuard',
      'FinanceCollectionCapabilityGuard',
    ]);
    expect(
      Reflect.getMetadata(FINANCE_COLLECTION_REQUIREMENT_KEY, controller),
    ).toBe('BP-INVOICE-ISSUE-001');
    const applicability = new FinanceCollectionApplicabilityGuard(
      new Reflector(),
    );
    expect(() =>
      applicability.canActivate(
        new ExecutionContextHost([], controller, handler),
      ),
    ).toThrow(OPERATION_DISABLED_MESSAGE);
    expect(
      RELEASE_CATALOGUE_ENTRIES.find(
        (e) => e.catalogue_operation_id === 'tertiary.hostel_allocation.charge',
      )?.gates,
    ).toContain('release-applicability');
  });
});
