/** TEST ONLY: in-memory rows, a documented-contract simulator and the test app. */
import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Global,
  type INestApplication,
  Module,
  UnauthorizedException,
  type Type,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import axios from 'axios';
import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CacheService } from '../cache/cache.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';
import { MpesaPlatformCallbackIntake } from '../platform-payments/mpesa-platform-callback';
import { MpesaPlatformPaymentAdapter } from '../platform-payments/mpesa-platform-payment.adapter';
import { MpesaSandboxSubscriptionInitiation } from '../platform-payments/mpesa-sandbox-subscription';
import type {
  PlatformPaymentBinding,
  PlatformPaymentExpected,
  PlatformPaymentScope,
  PlatformPaymentTransport,
  PlatformSettlementState,
} from '../platform-payments/platform-payment-contract';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';
import {
  PlatformPaymentJournalLedger,
  type PlatformPaymentJournalEntry,
} from '../platform-payments/platform-payment-ledger';
import {
  asJsonb,
  expected,
  kenya,
  mpesaCustody,
  MpesaSimulator,
  stripeCustody,
  stripeIntent,
  StripeSimulator,
} from '../platform-payments/platform-payment.spec-helper';
import { StripePlatformPaymentAdapter } from '../platform-payments/stripe-platform-payment.adapter';
import { StripeSandboxSubscriptionInitiation } from '../platform-payments/stripe-sandbox-subscription';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterSource,
} from '../auth/role-grants/authority-source.ports';
import { memoryRosterMark } from '../auth/role-grants/authority-source.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformPaymentApiModule } from './platform-payment-api.module';
import {
  PLATFORM_PAYMENT_BINDING,
  PLATFORM_PAYMENT_STORES,
  type PlatformPaymentAttention,
  type PlatformPaymentProviderBinding,
  type PlatformPaymentStores,
  type PlatformSchoolReach,
  UNBOUND_PLATFORM_PAYMENT_PROVIDERS,
} from './platform-payment-api.ports';
import { PlatformPaymentOperatorGuard } from './platform-payment-operator.guard';
import { mountPlatformPaymentRawBody } from './platform-payment-raw-body';

export const ORG_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const ORG_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const OTHER_TENANT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const INTENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const PUBLISHABLE = ['pk', 'test', 'fixture'].join('_');

export interface TestActor {
  sub: string;
  tenant_id: string;
  role: string;
  tenantWide?: boolean;
  organizationIds?: string[];
  operatorGrant?: boolean;
}
export const actor = (over: Partial<TestActor> = {}): string =>
  JSON.stringify({
    sub: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    tenant_id: expected.tenantId,
    role: 'owner',
    organizationIds: [ORG_A],
    ...over,
  });

/** Many payments, one process. `touches` records every store read and write. */
export class MemoryPlatformStores implements PlatformPaymentStores {
  touches: string[] = [];
  terms = new Map<
    string,
    { expected: PlatformPaymentExpected; organizationId: string }
  >();
  events = new Map<string, PlatformPaymentJournalEntry[]>();
  dispositions: string[] = [];
  unfinished: string[] = [];

  publish(terms: PlatformPaymentExpected, organizationId = ORG_A) {
    this.terms.set(terms.paymentId, { expected: terms, organizationId });
  }

  private find(scope: PlatformPaymentScope) {
    const found = this.terms.get(scope.paymentId)?.expected;
    return found?.tenantId === scope.tenantId &&
      found.schoolId === scope.schoolId
      ? found
      : undefined;
  }

  quotes = {
    load: (scope: PlatformPaymentScope) => {
      this.touches.push('quotes.load');
      const found = this.find(scope);
      return found
        ? Promise.resolve({ ...found })
        : Promise.reject(
            new PlatformPaymentError('PLATFORM_PAYMENT_NOT_FOUND'),
          );
    },
    assertOutstanding: () => Promise.resolve(),
  };

  journal = {
    transact: <T>(
      scope: PlatformPaymentScope,
      change: (events: readonly PlatformPaymentJournalEntry[]) => {
        entries: PlatformPaymentJournalEntry[];
        value: T;
      },
    ): Promise<T> => {
      const stored = this.events.get(scope.paymentId) ?? [];
      try {
        const result = change(asJsonb(stored));
        if (result.entries.length) {
          this.touches.push('journal.write');
          this.events.set(scope.paymentId, [
            ...stored,
            ...structuredClone(result.entries),
          ]);
        } else this.touches.push('journal.read');
        return Promise.resolve(result.value);
      } catch (error) {
        return Promise.reject(
          error instanceof Error ? error : new Error('test journal failed'),
        );
      }
    },
    locate: (
      _provider: string,
      _merchant: string,
      binding: PlatformPaymentBinding,
    ) => {
      this.touches.push('journal.locate');
      for (const [paymentId, events] of this.events)
        if (
          events.some(
            (e) =>
              e.kind === 'bound' &&
              e.binding.providerRef === binding.providerRef,
          )
        ) {
          const { tenantId, schoolId } = this.terms.get(paymentId)!.expected;
          return Promise.resolve({ paymentId, tenantId, schoolId });
        }
      return Promise.reject(
        new PlatformPaymentError('PLATFORM_PAYMENT_NOT_FOUND'),
      );
    },
    locateReleased: () => Promise.resolve(null),
  };

  receipts = {
    locate: (_merchant: string, digest: string) => {
      this.touches.push('receipts.locate');
      for (const [paymentId, events] of this.events)
        if (
          events.some(
            (e) => e.kind === 'dispatched' && e.callbackDigest === digest,
          )
        ) {
          const { tenantId, schoolId } = this.terms.get(paymentId)!.expected;
          return Promise.resolve({ paymentId, tenantId, schoolId });
        }
      return Promise.resolve(null);
    },
    record: (receipt: { disposition: string }) => {
      this.touches.push('receipts.record');
      this.dispositions.push(receipt.disposition);
      return Promise.resolve();
    },
  };

  exits = {
    facts: (rows: readonly PlatformPaymentAttention[]) =>
      Promise.resolve(
        new Map(
          rows.map((row) => [
            row.paymentId,
            { offer: 'return_only' as const, exit: null, invoices: [] },
          ]),
        ),
      ),
    find: (exitId: string) => {
      this.touches.push('exits.find');
      return Promise.resolve({
        exit_id: exitId,
        payment_id: expected.paymentId,
        tenant_id: expected.tenantId,
        school_id: expected.schoolId,
        exit: 'return_owed' as const,
        invoice_id: null,
        reason: 'why',
        drafted_by: 'another-operator',
        approved_by: null,
        provider_return_ref: null,
      });
    },
    draft: () => {
      this.touches.push('exits.draft');
      return Promise.resolve(INTENT);
    },
    approve: () => {
      this.touches.push('exits.approve');
      return Promise.resolve();
    },
    recordReturn: () => {
      this.touches.push('exits.recordReturn');
      return Promise.resolve();
    },
  };

  billing = {
    bills: (reach: PlatformSchoolReach) => {
      this.touches.push('billing.bills');
      return Promise.resolve(
        [...this.terms.values()]
          .filter(
            (term) =>
              term.expected.tenantId === reach.tenantId &&
              term.expected.paymentId === expected.paymentId &&
              (reach.tenantWide ||
                reach.organizationIds.includes(term.organizationId)),
          )
          .map((term) => ({
            schoolId: term.expected.schoolId,
            schoolName: 'School A',
            invoiceId: term.expected.invoiceId,
            invoiceNumber: 'INV-1',
            dueDate: '2027-01-31',
            currency: term.expected.currency,
            dueMinor: term.expected.amountMinor,
            paymentId: term.expected.paymentId,
          })),
      );
    },
    publishQuote: (
      reach: PlatformSchoolReach,
      schoolId: string,
      invoiceId: string,
    ) => {
      const found = [...this.terms.values()].find(
        (term) =>
          term.expected.tenantId === reach.tenantId &&
          term.expected.schoolId === schoolId &&
          term.expected.invoiceId === invoiceId &&
          (reach.tenantWide ||
            reach.organizationIds.includes(term.organizationId)),
      );
      if (!found) return Promise.resolve(null);
      this.touches.push('billing.publish');
      return Promise.resolve(found.expected.paymentId);
    },
  };

  reads = {
    schoolQuote: (reach: PlatformSchoolReach, paymentId: string) => {
      this.touches.push('reads.schoolQuote');
      const found = this.terms.get(paymentId);
      const visible =
        found?.expected.tenantId === reach.tenantId &&
        (reach.tenantWide ||
          reach.organizationIds.includes(found.organizationId));
      return Promise.resolve(
        visible
          ? {
              schoolId: found.expected.schoolId,
              country: found.expected.country,
              currency: found.expected.currency,
              amountMinor: found.expected.amountMinor,
            }
          : null,
      );
    },
    attention: (after: string | undefined, limit: number) => {
      this.touches.push('reads.attention');
      const from = after ? this.unfinished.indexOf(after) + 1 : 0;
      return Promise.resolve(
        this.unfinished.slice(from, from + limit).map((paymentId) => {
          const { tenantId, schoolId } = this.terms.get(paymentId)!.expected;
          return { paymentId, tenantId, schoolId };
        }),
      );
    },
    unsettledPaid: () => {
      this.touches.push('reads.unsettledPaid');
      return Promise.resolve([]);
    },
    journals: (rows: readonly PlatformPaymentAttention[]) =>
      Promise.resolve(
        new Map(
          rows.map((row) => [
            row.paymentId,
            asJsonb(this.events.get(row.paymentId) ?? []),
          ]),
        ),
      ),
  };
}

type Sent = Parameters<PlatformPaymentTransport['request']>[0];

/**
 * Stands in for the wrapped provider clients too, so no test here can reach a
 * provider, however a sandbox initiation calls out. Any other host throws.
 */
function holdProviderClients(
  stripe: PlatformPaymentTransport,
  mpesa: PlatformPaymentTransport,
) {
  const hosts: Record<string, PlatformPaymentTransport> = {
    'api.stripe.com': stripe,
    'sandbox.safaricom.co.ke': mpesa,
  };
  const answer = (input: Sent) => {
    const { hostname } = new URL(input.url);
    const target = hosts[hostname];
    return target
      ? target.request(input)
      : Promise.reject(new Error(`unstubbed provider call: ${hostname}`));
  };
  const text = (headers: object = {}) =>
    Object.fromEntries(
      Object.entries(headers).map(([name, value]) => [name, String(value)]),
    );
  const viaAxios = async (input: Sent) => {
    const result = await answer(input);
    if (result.status !== 200)
      throw Object.assign(new Error('provider refused'), {
        response: { status: result.status, data: result.body },
      });
    return { data: result.body };
  };
  jest.spyOn(axios, 'post').mockImplementation((url, body, config) =>
    viaAxios({
      method: 'POST',
      url,
      body: String(body),
      headers: text(config?.headers),
      timeoutMs: 15000,
    }),
  );
  jest.spyOn(axios, 'get').mockImplementation((url, config) =>
    viaAxios({
      method: 'GET',
      url,
      headers: text(config?.headers),
      timeoutMs: 15000,
    }),
  );
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const result = await answer({
      method: init?.method === 'POST' ? 'POST' : 'GET',
      url:
        typeof url === 'string' ? url : url instanceof URL ? url.href : url.url,
      headers: Object.fromEntries(new Headers(init?.headers)),
      body: typeof init?.body === 'string' ? init.body : undefined,
      timeoutMs: 15000,
    });
    return new Response(JSON.stringify(result.body), { status: result.status });
  });
}

/** Provider simulators behind the piece's own sandbox initiations. */
export function simulator(now: () => Date) {
  const stripe = new StripeSimulator();
  stripe.intent = {
    ...stripeIntent(),
    status: 'requires_payment_method',
    client_secret: 'pi_test1_secret_fixture',
  };
  const mpesa = new MpesaSimulator();
  mpesa.result = {
    CheckoutRequestID: 'checkout-1',
    MerchantRequestID: 'merchant-1',
    ResponseCode: '0',
    ResultCode: '0',
    CustomerMessage: 'Request accepted',
  };
  holdProviderClients(stripe, mpesa);
  const binding: PlatformPaymentProviderBinding = (stores) => {
    const runtime = { mode: 'practice' as const, now };
    const ledger = new PlatformPaymentJournalLedger(stores.journal, runtime);
    const card = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      PUBLISHABLE,
      stores.quotes,
      stores.journal,
      stripe,
    );
    const mobile = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      new MpesaSandboxSubscriptionInitiation(
        runtime,
        mpesaCustody,
        stores.quotes,
        stores.journal,
      ),
      mpesa,
    );
    return {
      runtime,
      providers: [
        new StripePlatformPaymentAdapter(runtime, stripeCustody, card, stripe),
        mobile,
      ],
      mpesaCallbacks: new MpesaPlatformCallbackIntake(
        runtime,
        mobile,
        ledger,
        stores.receipts,
      ),
      cardCheckout: card,
    };
  };
  return { stripe, mpesa, binding };
}

const readActor = (context: ExecutionContext): TestActor | undefined => {
  const header = context
    .switchToHttp()
    .getRequest<{ headers: Record<string, string | undefined> }>().headers[
    'x-test-actor'
  ];
  return header ? (JSON.parse(header) as TestActor) : undefined;
};
const authStub: CanActivate = {
  canActivate(context) {
    const found = readActor(context);
    if (!found) throw new UnauthorizedException();
    context.switchToHttp().getRequest<{ user: unknown }>().user = {
      sub: found.sub,
      tenant_id: found.tenant_id,
    };
    return true;
  },
};
/** Enforces the route's own @Roles metadata and publishes the school scope. */
const rolesStub: CanActivate = {
  canActivate(context) {
    const found = readActor(context)!;
    const required = new Reflector().getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    // A school route declares no role; this stand-in treats `owner` as the
    // person who holds its grant. The real door is proven in guards.http.
    const byGrant = new Reflector().getAllAndOverride<string>(
      SCHOOL_GRANT_DOOR_KEY,
      [context.getHandler(), context.getClass()],
    );
    const admitted = byGrant ? ['owner'] : (required ?? []);
    if (!admitted.includes(found.role)) throw new ForbiddenException();
    context
      .switchToHttp()
      .getRequest<{ organizationScope: unknown }>().organizationScope = {
      tenantWide: found.tenantWide === true,
      organizationIds: found.organizationIds ?? [],
    };
    return true;
  },
};
const grantStub: CanActivate = {
  canActivate(context) {
    if (!readActor(context)?.operatorGrant) throw new ForbiddenException();
    return true;
  },
};

@Global()
@Module({
  providers: [
    { provide: PrismaService, useValue: {} },
    {
      provide: CacheService,
      useValue: { isAvailable: () => false },
    },
  ],
  exports: [PrismaService, CacheService],
})
class TestGlobals {}

export interface TestPlatformApp {
  app: INestApplication;
  stores: MemoryPlatformStores;
  settled: PlatformPaymentScope[];
  settlement: { state: PlatformSettlementState };
}

/**
 * With `real`, only the session is stubbed: every authorization guard is the
 * product's own, reading the given stored rows.
 */
export async function platformApp(
  binding: PlatformPaymentProviderBinding = UNBOUND_PLATFORM_PAYMENT_PROVIDERS,
  real?: {
    prisma: object;
    session: CanActivate;
    roster: OperatorRosterSource;
  },
  siblings: Type[] = [],
): Promise<TestPlatformApp> {
  const stores = new MemoryPlatformStores();
  stores.publish(expected);
  stores.publish(
    { ...kenya, paymentId: '55555555-5555-4555-8555-555555555555' },
    ORG_A,
  );
  const settled: PlatformPaymentScope[] = [];
  const settlement: TestPlatformApp['settlement'] = { state: 'settled' };
  const builder = Test.createTestingModule({
    imports: [TestGlobals, PlatformPaymentApiModule, ...siblings],
  })
    .overrideProvider(PLATFORM_PAYMENT_STORES)
    .useValue(stores)
    .overrideProvider(PLATFORM_PAYMENT_BINDING)
    .useValue(binding)
    .overrideProvider(PlatformPaymentSettlementBinding)
    .useValue({
      settle: (scope: PlatformPaymentScope) => {
        settled.push(scope);
        return Promise.resolve(settlement.state);
      },
    })
    .overrideGuard(SupabaseGuard)
    .useValue(real?.session ?? authStub);
  if (real)
    builder
      .overrideProvider(PrismaService)
      .useValue(real.prisma)
      .overrideProvider(OPERATOR_ROSTER_SOURCE)
      .useValue(real.roster)
      .overrideProvider(OPERATOR_ROSTER_MARK)
      .useValue(memoryRosterMark());
  else
    builder
      .overrideGuard(RolesGuard)
      .useValue(rolesStub)
      .overrideGuard(PlatformPaymentOperatorGuard)
      .useValue(grantStub);
  const module = await builder.compile();
  const app = module.createNestApplication({ logger: false });
  mountPlatformPaymentRawBody(app);
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.setGlobalPrefix('api/v1');
  await app.init();
  return { app, stores, settled, settlement };
}
