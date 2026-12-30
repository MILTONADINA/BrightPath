import type { INestApplication, Provider, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request from 'supertest';
import { ErrorCode } from '../common/errors/error-codes';
import { EncryptionService } from '../common/encryption.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { FileScanResultController } from '../files/lifecycle/file-scan-result.controller';
import { FileScanResultService } from '../files/lifecycle/file-scan-result.service';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';
import { MobileMoneySettlementService } from '../finance/mobile-money-settlement.service';
import { StripeSettlementController } from '../finance/stripe-settlement.controller';
import { StripeSettlementService } from '../finance/stripe-settlement.service';
import { PaymentProviderCallbackController } from '../finance-collection/provider/provider-callback.controller';
import { ProviderAdapterRegistry } from '../finance-collection/provider/provider-adapter.registry';
import {
  PROVIDER_ADMISSION_REGISTER,
  ProviderAdmissionService,
} from '../finance-collection/provider/provider-admission.service';
import { ProviderCallbackService } from '../finance-collection/provider/provider-callback.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  SandboxProviderAdapter,
} from '../finance-collection/provider/provider-sandbox.adapter';
import {
  admission,
  OPERATION,
  SCHOOL,
  SIGNING_KEY,
  signedCallback,
  successEvent,
  TENANT,
} from '../finance-collection/provider/provider.spec-harness';
import { RecruitmentPublicController } from '../recruitment/recruitment-public.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsAiService } from '../settings/settings-ai.service';
import { SettingsCommsService } from '../settings/settings-comms.service';
import { SettingsIntegrationsController } from '../settings/settings-integrations.controller';
import { SettingsIntegrationsExtController } from '../settings/settings-integrations-ext.controller';
import { SettingsIntegrationsExtService } from '../settings/settings-integrations-ext.service';
import { SettingsService } from '../settings/settings.service';
import { SupabaseStrategy } from './supabase.strategy';
import {
  recordingBoundary,
  throttle,
} from './public-surface-recording.G25.spec-helper';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

/**
 * Preflight G2.5 part 4c: the nine public/pre-auth routes assigned to this
 * slice. Each proof boots the REAL controller and REAL service over the
 * recording Prisma port (public-surface-recording.G25.spec-helper.ts) and sends
 * real HTTP through the route's own guards (supertest). A refusal therefore
 * means the guard answered before any service method ran, and every Prisma
 * call is recorded. Zero writes is the default; the one exception is the
 * provider callback's rejection audit row (see that proof).
 */

const SERVICE_ROLE = 'g25-synthetic-service-role-current';
const SUPABASE_URL = 'https://g25-project.supabase.test';
const HS_SECRET = 'g25-synthetic-hs-'.padEnd(39, 'x');
const FOREIGN_SECRET = 'g25-synthetic-foreign-project-secret';

const KNOWN_FILE = '0a0a0a0a-0000-4000-8000-00000000f001';
const UNKNOWN_FILE = '0a0a0a0a-0000-4000-8000-00000000f002';
const KNOWN_TENANT = '11111111-1111-4111-8111-111111111111';
const UNKNOWN_TENANT = '99999999-9999-4999-8999-999999999999';
const KNOWN_INVOICE = '44444444-4444-4444-8444-444444444444';
const UNKNOWN_INVOICE = '88888888-8888-4888-8888-888888888888';

const MACHINE_CREDENTIALS: ReadonlyArray<
  readonly [name: string, headers: Record<string, string>]
> = [
  ['anonymous', {}],
  ['wrong', { authorization: 'Bearer g25-wrong-machine-value' }],
  ['expired', { authorization: 'Bearer g25-rotated-out-machine-value' }],
  ['foreign', { authorization: 'Bearer g25-other-project-machine-value' }],
];

/** A DTO-valid mobile-money fee settlement; used by the refusal and control runs. */
const settlement = (tenant: string) => ({
  kind: 'fee',
  provider: 'mpesa',
  payment_id: KNOWN_INVOICE,
  tenant_id: tenant,
  provider_reference: 'MPESA-G25-PROOF-1',
  processed_at: '2026-11-30T10:00:00Z',
  provider_amount: '10.00',
  provider_currency: 'KES',
  metadata: {},
});

const PRESET_KE = {
  id: 'KE',
  name: 'Kenya',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  education_system: null,
  academic_year_start: null,
  academic_year_end: null,
  grading_system: {},
};

type Reply = { status: number; body: unknown };

const env = {
  SUPABASE_SERVICE_ROLE_KEY: SERVICE_ROLE,
  SUPABASE_URL,
  SUPABASE_JWT_SECRET: HS_SECRET,
  AUTH_JWKS_VALIDATION: 'dual',
  ENCRYPTION_KEY: 'g25-synthetic-enc-'.padEnd(36, 'x'),
};
const saved: Record<string, string | undefined> = {};

beforeAll(() => {
  for (const [key, value] of Object.entries(env)) {
    saved[key] = process.env[key];
    process.env[key] = value;
  }
});

afterAll(() => {
  for (const key of Object.keys(env)) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

/** Nest app with the production route prefix and validation pipe. */
async function boot(
  controllers: Type<unknown>[],
  providers: Provider[],
  rawBody = false,
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    controllers,
    providers,
  }).compile();
  const app = module.createNestApplication({ rawBody });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

async function get(
  app: INestApplication,
  path: string,
  headers: Record<string, string>,
): Promise<Reply> {
  const res = await request(app.getHttpServer()).get(path).set(headers);
  return { status: res.status, body: res.body };
}

async function post(
  app: INestApplication,
  path: string,
  headers: Record<string, string>,
  body: object,
): Promise<Reply> {
  const res = await request(app.getHttpServer())
    .post(path)
    .set(headers)
    .send(body);
  return { status: res.status, body: res.body };
}

/** Machine refusal: identical 401 for known and unknown identifiers. */
async function assertMachineRefusedIdentically(
  send: (id: string, headers: Record<string, string>) => Promise<Reply>,
  ids: { known: string; unknown: string },
) {
  for (const [name, headers] of MACHINE_CREDENTIALS) {
    const known = await send(ids.known, headers);
    const unknown = await send(ids.unknown, headers);
    expect({ credential: name, status: known.status }).toEqual({
      credential: name,
      status: 401,
    });
    expect({ credential: name, reply: unknown }).toEqual({
      credential: name,
      reply: known,
    });
  }
}

function userToken(secret: string, expiresAt: number): string {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: 'g25-synthetic-user',
      role: 'authenticated',
      aud: 'authenticated',
      iss: `${SUPABASE_URL}/auth/v1`,
      iat: now - 3600,
      exp: expiresAt,
    },
    secret,
    { algorithm: 'HS256' },
  );
}

const past = () => Math.floor(Date.now() / 1000) - 600;
const future = () => Math.floor(Date.now() / 1000) + 600;

describe('G2.5 part 4c public and machine route boundary proofs', () => {
  it('POST internal/files/:id/scan-result: anonymous, wrong, expired and foreign bearers are refused 401 before any read or write, identically for known and unknown ids; a valid bearer passes the guard and stops at the service admission check', async () => {
    const db = await recordingBoundary((model, operation, args) => {
      const where = (args as { where?: { id?: string } }).where;
      return model === 'file_objects' &&
        operation === 'findUnique' &&
        where?.id === KNOWN_FILE
        ? { id: KNOWN_FILE, tenant_id: TENANT, organization_id: SCHOOL }
        : null;
    });
    const app = await boot(
      [FileScanResultController],
      [FileScanResultService, { provide: PrismaService, useValue: db.prisma }],
    );
    try {
      const body = {
        policy_version: 'g25-policy-1',
        outcome: 'CLEAN',
        evidence_ref: 'scan:g25-evidence-1',
      };
      await assertMachineRefusedIdentically(
        (id, headers) =>
          post(app, `/api/v1/internal/files/${id}/scan-result`, headers, body),
        { known: KNOWN_FILE, unknown: UNKNOWN_FILE },
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
      // Control: the valid bearer passes the machine guard and is refused only
      // by the service's own release-profile admission (first statement of
      // record(), before any read): 404 RELEASE.OPERATION.DISABLED.
      const control = await post(
        app,
        `/api/v1/internal/files/${UNKNOWN_FILE}/scan-result`,
        { authorization: `Bearer ${SERVICE_ROLE}` },
        body,
      );
      expect(control.status).toBe(404);
      expect(control.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(db.calls).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('POST internal/mobile-money/settle: anonymous, wrong, expired and foreign bearers are refused 401 before the settlement service runs, identically for known and unknown tenants; a valid bearer reaches the service', async () => {
    const db = await recordingBoundary();
    const subscriptionCache = { invalidateTenantCache: jest.fn() };
    const app = await boot(
      [MobileMoneySettlementController],
      [
        MobileMoneySettlementService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: SubscriptionCacheService, useValue: subscriptionCache },
      ],
    );
    try {
      await assertMachineRefusedIdentically(
        (tenant, headers) =>
          post(
            app,
            '/api/v1/internal/mobile-money/settle',
            headers,
            settlement(tenant),
          ),
        { known: KNOWN_TENANT, unknown: UNKNOWN_TENANT },
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
      expect(subscriptionCache.invalidateTenantCache).not.toHaveBeenCalled();
      const control = await post(
        app,
        '/api/v1/internal/mobile-money/settle',
        { authorization: `Bearer ${SERVICE_ROLE}` },
        settlement(UNKNOWN_TENANT),
      );
      expect(control.status).not.toBe(401);
      expect(control.status).not.toBe(400);
      expect(db.calls.length).toBeGreaterThan(0);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('POST internal/stripe/reserve-subscription: anonymous, wrong, expired and foreign bearers are refused 401 before the reservation service runs, identically for known and unknown tenants; a valid bearer reaches the service', async () => {
    // $transaction resolves to an empty settlement result, as a committed no-op.
    const db = await recordingBoundary((model) =>
      model === '$transaction' ? {} : null,
    );
    const app = await boot(
      [StripeSettlementController],
      [
        StripeSettlementService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: SubscriptionCacheService, useValue: {} },
      ],
    );
    try {
      await assertMachineRefusedIdentically(
        (tenant, headers) =>
          post(app, '/api/v1/internal/stripe/reserve-subscription', headers, {
            invoice_id: KNOWN_INVOICE,
            tenant_id: tenant,
          }),
        { known: KNOWN_TENANT, unknown: UNKNOWN_TENANT },
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
      const control = await post(
        app,
        '/api/v1/internal/stripe/reserve-subscription',
        { authorization: `Bearer ${SERVICE_ROLE}` },
        { invoice_id: UNKNOWN_INVOICE, tenant_id: UNKNOWN_TENANT },
      );
      expect(control.status).not.toBe(401);
      expect(db.calls.length).toBeGreaterThan(0);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('POST internal/stripe/reconcile-subscription: anonymous, wrong, expired and foreign bearers are refused 401 before the reconciliation service runs, identically for known and unknown tenants; a valid bearer reaches the service', async () => {
    // $transaction resolves to an empty settlement result, as a committed no-op.
    const db = await recordingBoundary((model) =>
      model === '$transaction' ? {} : null,
    );
    const app = await boot(
      [StripeSettlementController],
      [
        StripeSettlementService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: SubscriptionCacheService, useValue: {} },
      ],
    );
    try {
      const reconcile = (tenant: string) => ({
        tenant_id: tenant,
        payment_reference: 'pi_g25_reference',
        from_status: 'pending',
        status: 'completed',
        provider_amount: '10.00',
        provider_currency: 'USD',
        provider_livemode: false,
        provider_source: 'platform',
      });
      await assertMachineRefusedIdentically(
        (tenant, headers) =>
          post(
            app,
            '/api/v1/internal/stripe/reconcile-subscription',
            headers,
            reconcile(tenant),
          ),
        { known: KNOWN_TENANT, unknown: UNKNOWN_TENANT },
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
      const control = await post(
        app,
        '/api/v1/internal/stripe/reconcile-subscription',
        { authorization: `Bearer ${SERVICE_ROLE}` },
        reconcile(UNKNOWN_TENANT),
      );
      expect(control.status).not.toBe(401);
      expect(db.calls.length).toBeGreaterThan(0);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('POST internal/stripe/apply-financial-effect: anonymous, wrong, expired and foreign bearers are refused 401 before the effect service runs, identically for known and unknown tenants; a valid bearer reaches the service', async () => {
    // $transaction resolves to an empty settlement result, as a committed no-op.
    const db = await recordingBoundary((model) =>
      model === '$transaction' ? {} : null,
    );
    const app = await boot(
      [StripeSettlementController],
      [
        StripeSettlementService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: SubscriptionCacheService, useValue: {} },
      ],
    );
    try {
      const effect = (tenant: string) => ({
        payment_domain: 'fee',
        payment_id: KNOWN_INVOICE,
        tenant_id: tenant,
        provider_livemode: false,
        provider_source: 'tenant',
        provider_currency: 'USD',
        event_id: 'evt_g25_proof',
        effect_type: 'refund',
        effect_id: 're_g25_proof',
        original_amount: '10.00',
        refunded_amount: '0.00',
      });
      await assertMachineRefusedIdentically(
        (tenant, headers) =>
          post(
            app,
            '/api/v1/internal/stripe/apply-financial-effect',
            headers,
            effect(tenant),
          ),
        { known: KNOWN_TENANT, unknown: UNKNOWN_TENANT },
      );
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
      const control = await post(
        app,
        '/api/v1/internal/stripe/apply-financial-effect',
        { authorization: `Bearer ${SERVICE_ROLE}` },
        effect(UNKNOWN_TENANT),
      );
      expect(control.status).not.toBe(401);
      expect(db.calls.length).toBeGreaterThan(0);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('POST payments/providers/:operationId/callbacks: anonymous, wrong, expired and foreign callbacks get the same acknowledgement; only a known admitted operation writes its one reason-classed rejection audit row, scoped by the server', async () => {
    const db = await recordingBoundary();
    const adapter = new SandboxProviderAdapter('sandbox', SIGNING_KEY, () =>
      Promise.reject(new Error('no initiation in the callback proof')),
    );
    const app = await boot(
      [PaymentProviderCallbackController],
      [
        ProviderCallbackService,
        ProviderAdmissionService,
        {
          provide: ProviderAdapterRegistry,
          useValue: new ProviderAdapterRegistry([adapter]),
        },
        { provide: PROVIDER_ADMISSION_REGISTER, useValue: [admission()] },
        { provide: 'FINANCE_COLLECTION_ROW_ACTIVATABLE', useValue: () => true },
        { provide: PrismaService, useValue: db.prisma },
      ],
      true,
    );
    try {
      const signed = signedCallback(successEvent('g25-effect-0001'));
      const original = signed.raw.toString('utf8');
      const tampered = original.replace('1500.00', '1.00');
      const foreign = signedCallback(
        successEvent('g25-effect-0001'),
        Buffer.from('g25-attacker-key'),
      );
      const cases: ReadonlyArray<
        readonly [
          name: string,
          reason: string,
          headers: Record<string, string>,
          raw: string,
        ]
      > = [
        ['anonymous', 'malformed', {}, original],
        ['wrong', 'signature_invalid', { ...signed.headers }, tampered],
        [
          'expired',
          'timestamp_out_of_window',
          { ...signed.headers, [SANDBOX_TIMESTAMP_HEADER]: '1000' },
          original,
        ],
        [
          'foreign',
          'signature_invalid',
          {
            [SANDBOX_SIGNATURE_HEADER]: String(
              foreign.headers[SANDBOX_SIGNATURE_HEADER],
            ),
            [SANDBOX_TIMESTAMP_HEADER]: String(
              foreign.headers[SANDBOX_TIMESTAMP_HEADER],
            ),
          },
          foreign.raw.toString('utf8'),
        ],
      ];
      const send = (
        path: string,
        headers: Record<string, string>,
        raw: string,
      ) =>
        request(app.getHttpServer())
          .post(path)
          .set({ ...headers, 'Content-Type': 'application/json' })
          .send(raw)
          .then((res) => ({ status: res.status, body: res.body as unknown }));
      const known = `/api/v1/payments/providers/${OPERATION}/callbacks`;
      const unknown = '/api/v1/payments/providers/sandbox.unknown.v1/callbacks';

      for (const [name, reason, headers, raw] of cases) {
        const before = db.writes.length;
        const knownReply = await send(known, headers, raw);
        const knownWrites = db.writes.slice(before);
        const midpoint = db.writes.length;
        const unknownReply = await send(unknown, headers, raw);
        const unknownWrites = db.writes.slice(midpoint);

        expect({ name, reply: knownReply }).toEqual({
          name,
          reply: { status: 200, body: { received: true } },
        });
        expect({ name, reply: unknownReply }).toEqual({
          name,
          reply: knownReply,
        });
        // G25-MACHINE-001 / feature-19 spec line 387: the only permitted
        // write is the reason-classed rejection audit row, scoped by the
        // admitted account's tenant and school (never by the caller).
        expect(knownWrites.map((w) => `${w.model}.${w.operation}`)).toEqual([
          'audit_logs.create',
        ]);
        expect(knownWrites[0].args).toMatchObject({
          data: {
            tenant_id: TENANT,
            school_id: SCHOOL,
            action: 'payment.evidence.rejected',
            resource_type: 'FinanceProviderEvidence',
            status: 'denied',
            error_message: reason,
          },
        });
        expect(unknownWrites).toEqual([]);
      }

      // Control: a verified callback for the admitted operation is accepted
      // through the one recorded evidence transaction, with the same 200 ack.
      const before = db.writes.length;
      const accepted = await send(known, signed.headers, original);
      expect(accepted).toEqual({
        status: 200,
        body: { received: true },
      });
      expect(
        db.writes.slice(before).map((w) => `${w.model}.${w.operation}`),
      ).toEqual(['$transaction.raw']);

      throttle(
        PaymentProviderCallbackController.prototype.receive,
        'medium',
        60,
        10000,
      );
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('GET recruitment/public/requisitions: anonymous and credential-bearing requests get the same disabled refusal before any handler or read', async () => {
    const db = await recordingBoundary();
    const app = await boot([RecruitmentPublicController], []);
    try {
      const path = '/api/v1/recruitment/public/requisitions';
      const replies: Reply[] = [];
      for (const [, headers] of [
        ...MACHINE_CREDENTIALS,
        [
          'valid-looking',
          { authorization: `Bearer ${userToken(HS_SECRET, future())}` },
        ],
      ] as const) {
        replies.push(await get(app, path, headers));
      }
      for (const reply of replies) {
        expect(reply.status).toBe(404);
        expect(reply.body).toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        });
      }
      expect(new Set(replies.map((r) => JSON.stringify(r))).size).toBe(1);
      expect(db.calls).toEqual([]);
      expect(db.writes).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('GET settings/countries: anonymous reads the global preset list; wrong, expired and foreign bearers are refused 401 without any preset read', async () => {
    const db = await recordingBoundary((model, operation) =>
      model === 'country_presets' && operation === 'findMany'
        ? [PRESET_KE]
        : null,
    );
    const app = await boot(
      [SettingsIntegrationsController],
      [
        SettingsService,
        SettingsAiService,
        SettingsCommsService,
        EncryptionService,
        SupabaseStrategy,
        { provide: PrismaService, useValue: db.prisma },
      ],
    );
    try {
      const path = '/api/v1/settings/countries';
      const anonymous = await get(app, path, {});
      expect(anonymous.status).toBe(200);
      expect(anonymous.body).toEqual([expect.objectContaining({ id: 'KE' })]);
      expect(db.writes).toEqual([]);
      const readsBefore = db.calls.length;

      const refusals: Reply[] = [];
      for (const headers of [
        { authorization: 'Bearer g25-not-a-jwt' },
        {
          authorization: `Bearer ${userToken(HS_SECRET, past())}`,
        },
        {
          authorization: `Bearer ${userToken(FOREIGN_SECRET, future())}`,
        },
      ]) {
        refusals.push(await get(app, path, headers));
      }
      for (const reply of refusals) expect(reply.status).toBe(401);
      expect(new Set(refusals.map((r) => JSON.stringify(r))).size).toBe(1);
      expect(db.calls.length).toBe(readsBefore);
      expect(db.writes).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);

  it('GET settings/countries/:id: anonymous reads one global preset by code; wrong, expired and foreign bearers are refused 401 identically for known and unknown codes', async () => {
    const db = await recordingBoundary((model, operation, args) => {
      const where = (args as { where?: { id?: string } }).where;
      return model === 'country_presets' &&
        operation === 'findUnique' &&
        where?.id === 'KE'
        ? PRESET_KE
        : null;
    });
    const app = await boot(
      [SettingsIntegrationsExtController],
      [
        SettingsIntegrationsExtService,
        EncryptionService,
        SupabaseStrategy,
        { provide: PrismaService, useValue: db.prisma },
      ],
    );
    try {
      const known = await get(app, '/api/v1/settings/countries/KE', {});
      expect(known.status).toBe(200);
      expect(known.body).toMatchObject({ id: 'KE', currency: 'KES' });
      // Unknown code: same status, empty answer. Global reference data, so
      // existence of a preset is not a protected identifier (GLOBAL_REFERENCE_READ).
      const unknown = await get(app, '/api/v1/settings/countries/ZZ', {});
      expect(unknown.status).toBe(200);
      expect(unknown.body).toEqual({});
      expect(db.writes).toEqual([]);
      const readsBefore = db.calls.length;

      for (const headers of [
        { authorization: 'Bearer g25-not-a-jwt' },
        {
          authorization: `Bearer ${userToken(HS_SECRET, past())}`,
        },
        {
          authorization: `Bearer ${userToken(FOREIGN_SECRET, future())}`,
        },
      ]) {
        const forKnown = await get(
          app,
          '/api/v1/settings/countries/KE',
          headers,
        );
        const forUnknown = await get(
          app,
          '/api/v1/settings/countries/ZZ',
          headers,
        );
        expect(forKnown.status).toBe(401);
        expect(forUnknown).toEqual(forKnown);
      }
      expect(db.calls.length).toBe(readsBefore);
      expect(db.writes).toEqual([]);
    } finally {
      await app.close();
      await db.close();
    }
  }, 60000);
});
