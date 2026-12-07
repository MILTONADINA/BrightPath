import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsCountryConfigController } from './integrations-country-config.controller';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { ENABLED_MATRIX_EVIDENCE } from '../common/graph-provider-custody-policy-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderCustodyAdmissionGuard } from './provider-custody-admission.guard';

describe('IntegrationsCountryConfigController', () => {
  let controller: IntegrationsCountryConfigController;
  let service: { countryConfig: jest.Mock; reconciliationView: jest.Mock };

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  beforeEach(async () => {
    service = { countryConfig: jest.fn(), reconciliationView: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsCountryConfigController],
      providers: [
        { provide: IntegrationsCountryConfigService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsCountryConfigController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with req.user.sub (never the path param)', async () => {
    const config = { id: 'KE', name: 'Kenya', payment_gateways: [] };
    service.countryConfig.mockResolvedValue(config);

    const result = await controller.countryConfig(
      '11111111-1111-1111-1111-111111111111',
      req,
    );

    expect(service.countryConfig).toHaveBeenCalledWith('u1');
    expect(service.countryConfig).not.toHaveBeenCalledWith(
      '11111111-1111-1111-1111-111111111111',
    );
    expect(result).toEqual(config);
  });

  it('returns null when the service has no config', async () => {
    service.countryConfig.mockResolvedValue(null);
    const result = await controller.countryConfig(
      '22222222-2222-2222-2222-222222222222',
      req,
    );
    expect(result).toBeNull();
  });
});

// ===========================================================================
// Feature 73 D4 anchors (FR-014, FR-018, US-73.6) against the real service
// and the real decision policy; only the database rows are fixtures.
// ===========================================================================
describe('IntegrationsCountryConfigController', () => {
  const TENANT_PARAM = '33333333-3333-3333-3333-333333333333';
  // The service reads the real clock: pin it and derive FUTURE from it.
  const NOW = new Date('2026-12-01T00:00:00.000Z');
  const FUTURE = new Date(NOW.getTime() + 365 * 86_400_000).toISOString();
  const PAST = '2026-02-01T00:00:00.000Z';
  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  beforeAll(() => pinClock(NOW));
  afterAll(restoreClock);

  let controller: IntegrationsCountryConfigController;
  let service: IntegrationsCountryConfigService;
  let decisionRows: Array<Record<string, unknown>>;
  let prisma: any;

  const ev = (
    kind: string,
    environment = 'sandbox',
    extra: Record<string, unknown> = {},
  ) => ({
    kind,
    digest: `sha256:${kind}`,
    environment,
    valid_to: FUTURE,
    revoked: false,
    ...extra,
  });

  const row = (o: Record<string, unknown>) => ({
    id: 'd-x',
    tenant_id: 't1',
    catalogue_operation_id: 'payments.collection',
    provider: 'mpesa',
    product_version: 'daraja-v2',
    country: 'KE',
    currency: 'KES',
    account_ref: 'paybill-123',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    evidence_digest: 'sha256:decision',
    evidence: [ev('account_contract'), ev('callback_contract')],
    required_evidence: ['account_contract', 'callback_contract'],
    admitted_purposes: [],
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...o,
  });

  beforeEach(async () => {
    decisionRows = [];
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      country_presets: {
        findUnique: jest.fn().mockResolvedValue({ name: 'Kenya' }),
      },
      payment_gateways: { findMany: jest.fn().mockResolvedValue([]) },
      integration_provider_decisions: {
        findMany: jest.fn(async ({ where }: any) => {
          const providers: string[] = where.AND[1].provider.in;
          return decisionRows.filter((r) =>
            providers.includes(r.provider as string),
          );
        }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [IntegrationsCountryConfigController],
      providers: [
        IntegrationsCountryConfigService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(IntegrationsCountryConfigController);
    service = module.get(IntegrationsCountryConfigService);
  });

  afterEach(() => jest.clearAllMocks());

  // FR-014 / US-73.6 (BP-GATE-AC-001), D4 anchor.
  it('keeps reconciliation reachable when evidence for a started effect is stale', async () => {
    decisionRows = [
      // The callback contract of the collection EXPIRED after effects started.
      row({
        id: 'd-collection',
        evidence: [
          ev('account_contract'),
          ev('callback_contract', 'sandbox', { valid_to: PAST }),
        ],
      }),
      // An unrelated capability of the same provider stays usable.
      row({
        id: 'd-status',
        catalogue_operation_id: 'payments.status_query',
      }),
    ];

    // The reconcile route is reachable: no provider-custody admission guard.
    const handler = IntegrationsCountryConfigController.prototype
      .reconciliation as unknown as object;
    const guards: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, handler) ?? [];
    expect(guards).not.toContain(ProviderCustodyAdmissionGuard);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, IntegrationsCountryConfigController),
    ).not.toContain(ProviderCustodyAdmissionGuard);

    const view = await controller.reconciliation(
      { tenantId: TENANT_PARAM, provider: 'mpesa' },
      req,
    );

    const byOp = Object.fromEntries(
      view!.capabilities.map((c) => [c.catalogue_operation_id, c]),
    );
    expect(byOp['payments.collection']).toMatchObject({
      new_effects_admitted: false,
      denial_reason: 'evidence_expired',
      reconciliation_admitted: true,
      status: 'NEEDS_REVALIDATION',
    });
    expect(byOp['payments.status_query']).toMatchObject({
      new_effects_admitted: true,
      denial_reason: null,
      reconciliation_admitted: true,
    });
    // Tenant comes from the JWT subject, never the path parameter.
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } }),
    );
    expect(prisma.integration_provider_decisions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            { OR: [{ tenant_id: 't1' }, { tenant_id: null }] },
            { provider: { in: ['mpesa'] } },
          ],
        },
      }),
    );
  });

  // FR-018 (BP-BLUEPRINT-0448-AC-001), D4 anchor.
  it('advertises only the one approved M-Pesa collection', async () => {
    const LIVE = [
      'account_contract',
      'callback_contract',
      'credential_custody',
      'money_semantics',
      'refund_authority',
      'reconciliation_runbook',
    ];
    const FULL_LIVE = [...new Set([...LIVE, ...ENABLED_MATRIX_EVIDENCE])];
    decisionRows = [
      row({
        id: 'd-approved',
        environment: 'live',
        status: 'LIVE_APPROVED',
        // FR-013: every matrix column is named for an ENABLED operation.
        evidence: FULL_LIVE.map((k) => ev(k, 'live')),
        required_evidence: FULL_LIVE,
      }),
      // Same provider, other currency: sandbox only, never advertised.
      row({ id: 'd-ugx', currency: 'UGX', country: 'UG' }),
      // Same provider, payout: sandbox only, never advertised.
      row({ id: 'd-payout', catalogue_operation_id: 'payments.payout' }),
      // Airtel: named, no account contract.
      row({
        id: 'd-airtel',
        provider: 'airtel_money',
        status: 'CANDIDATE',
        evidence: [],
      }),
    ];
    prisma.payment_gateways.findMany.mockResolvedValue([
      { provider: 'mpesa', name: 'M-Pesa', is_active: true },
      { provider: 'airtel_money', name: 'Airtel Money', is_active: true },
      { provider: 'mtn_momo', name: 'MTN MoMo', is_active: true },
      { provider: 'stripe', name: 'Card', is_active: true },
    ]);

    // Today (ADR-007 not enforced) nothing is advertised at all.
    const today = await controller.countryConfig(TENANT_PARAM, req);
    expect(
      today!.payment_gateways.flatMap((g) => g.advertised_operations),
    ).toEqual([]);

    // With the release authority enforced, exactly one operation appears.
    Object.defineProperty(service, 'releaseAuthorityEnforced', { value: true });
    const result = await controller.countryConfig(TENANT_PARAM, req);
    expect(
      result!.payment_gateways.map((g) => [
        g.provider,
        g.is_active,
        g.advertised_operations,
      ]),
    ).toEqual([
      ['mpesa', true, ['payments.collection']],
      ['airtel_money', false, []],
      ['mtn_momo', false, []],
      ['stripe', false, []],
    ]);
  });
});
