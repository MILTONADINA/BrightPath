import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { PrismaService } from '../prisma/prisma.service';
import { evaluateCapability } from './integrations-capability-status.helper';
import { toPolicyDecision } from './provider-decisions.helper';

const FUTURE = '2027-11-12T00:00:00.000Z';

const evidence = (kinds: string[], environment = 'sandbox') =>
  kinds.map((kind) => ({
    kind,
    digest: `sha256:${kind}`,
    environment,
    valid_to: FUTURE,
    revoked: false,
  }));

const LIVE_KINDS = [
  'account_contract',
  'callback_contract',
  'credential_custody',
  'money_semantics',
  'refund_authority',
  'reconciliation_runbook',
];

/** The one approved M-Pesa KES collection (live, fully evidenced). */
const approvedMpesaCollection = () => ({
  id: 'd-mpesa-collection',
  tenant_id: 't1',
  catalogue_operation_id: 'payments.collection',
  provider: 'mpesa',
  product_version: 'daraja-v2',
  country: 'KE',
  currency: 'KES',
  account_ref: 'paybill-123',
  signing_key_ref: 'key-1',
  environment: 'live',
  status: 'LIVE_APPROVED',
  evidence_digest: 'sha256:decision',
  evidence: evidence(LIVE_KINDS, 'live'),
  required_evidence: LIVE_KINDS,
  admitted_purposes: [],
  valid_from: new Date('2026-01-01T00:00:00Z'),
  valid_to: null,
  created_at: new Date('2026-01-01T00:00:00Z'),
});

describe('IntegrationsCountryConfigService', () => {
  let service: IntegrationsCountryConfigService;
  let prisma: any;
  let decisionRows: Array<Record<string, unknown>>;

  const enforceReleaseAuthority = () =>
    Object.defineProperty(service, 'releaseAuthorityEnforced', {
      value: true,
    });

  beforeEach(async () => {
    decisionRows = [];
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsCountryConfigService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn() },
            tenants: { findUnique: jest.fn() },
            country_presets: { findUnique: jest.fn() },
            payment_gateways: { findMany: jest.fn() },
            integration_provider_decisions: {
              findMany: jest.fn(async ({ where }: any) => {
                const providers: string[] = where.AND[1].provider.in;
                return decisionRows.filter((r) =>
                  providers.includes(r.provider as string),
                );
              }),
            },
          },
        },
      ],
    }).compile();

    service = module.get(IntegrationsCountryConfigService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  const kenyaTenant = () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue({ country_code: 'KE' });
    prisma.country_presets.findUnique.mockResolvedValue({ name: 'Kenya' });
  };

  it('returns null when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
  });

  it('returns null when profile row has null tenant_id', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
  });

  it('returns null when the tenant row is missing', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue(null);
    const result = await service.countryConfig('u1');
    expect(result).toBeNull();
    expect(prisma.payment_gateways.findMany).not.toHaveBeenCalled();
  });

  it('maps country + gateways scoped to the tenant', async () => {
    kenyaTenant();
    prisma.payment_gateways.findMany.mockResolvedValue([
      { provider: 'mpesa', name: 'M-Pesa', is_active: true },
      { provider: 'stripe', name: 'Stripe', is_active: null },
    ]);

    const result = await service.countryConfig('u1');

    expect(prisma.payment_gateways.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' }, take: 100 }),
    );
    expect(prisma.country_presets.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'KE' } }),
    );
    expect(result).toEqual({
      id: 'KE',
      name: 'Kenya',
      // FR-019 / SC-006: a configured, active gateway with no current
      // provider decision stays a candidate and advertises nothing.
      payment_gateways: [
        {
          provider: 'mpesa',
          name: 'M-Pesa',
          is_active: false,
          custody_status: 'CANDIDATE',
          advertised_operations: [],
        },
        {
          provider: 'stripe',
          name: 'Stripe',
          is_active: false,
          custody_status: 'CANDIDATE',
          advertised_operations: [],
        },
      ],
    });
  });

  it('falls back to the country code when no preset name exists', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.tenants.findUnique.mockResolvedValue({ country_code: 'ZZ' });
    prisma.country_presets.findUnique.mockResolvedValue(null);
    prisma.payment_gateways.findMany.mockResolvedValue([]);

    const result = await service.countryConfig('u1');

    expect(result).toEqual({ id: 'ZZ', name: 'ZZ', payment_gateways: [] });
  });

  // FR-015 (BP-BLUEPRINT-0019-R01-AC-001), D3 anchor.
  it('advertises no operation without a current provider decision despite an installed SDK', async () => {
    // A provider SDK really is installed in this backend.
    const pkg = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
    );
    expect(Object.keys(pkg.dependencies)).toContain('africastalking');

    kenyaTenant();
    prisma.payment_gateways.findMany.mockResolvedValue([
      { provider: 'mpesa', name: 'M-Pesa', is_active: true },
      { provider: 'stripe', name: 'Stripe', is_active: true },
    ]);
    // Only an SDK/secret placeholder: a CANDIDATE row with custody evidence.
    decisionRows = [
      {
        ...approvedMpesaCollection(),
        id: 'd-placeholder',
        status: 'CANDIDATE',
        environment: 'sandbox',
        evidence: evidence(['credential_custody']),
        required_evidence: ['credential_custody'],
      },
    ];
    // Even an enforced release authority cannot advertise a candidate.
    enforceReleaseAuthority();

    const result = await service.countryConfig('u1');

    for (const g of result!.payment_gateways) {
      expect(g).toMatchObject({
        is_active: false,
        custody_status: 'CANDIDATE',
        advertised_operations: [],
      });
    }
  });

  // FR-018 (BP-BLUEPRINT-0448-AC-001), D3 anchor.
  it('keeps Airtel, MTN, card, payout and other-currency operations denied beside one approved M-Pesa collection', async () => {
    kenyaTenant();
    prisma.payment_gateways.findMany.mockResolvedValue([
      { provider: 'mpesa', name: 'M-Pesa', is_active: true },
      { provider: 'airtel_money', name: 'Airtel Money', is_active: true },
      { provider: 'mtn_momo', name: 'MTN MoMo', is_active: true },
      { provider: 'stripe', name: 'Card', is_active: true },
    ]);
    decisionRows = [approvedMpesaCollection()];

    // Today ADR-007 is not enforced: nothing at all is advertised.
    const today = await service.countryConfig('u1');
    expect(
      today!.payment_gateways.flatMap((g) => g.advertised_operations),
    ).toEqual([]);
    expect(today!.payment_gateways[0].custody_status).toBe(
      'LIVE_PENDING_RELEASE',
    );

    // Once enforced, exactly the one approved collection is advertised.
    enforceReleaseAuthority();
    const result = await service.countryConfig('u1');
    const advertised = Object.fromEntries(
      result!.payment_gateways.map((g) => [g.provider, g.advertised_operations]),
    );
    expect(advertised).toEqual({
      mpesa: ['payments.collection'],
      airtel_money: [],
      mtn_momo: [],
      stripe: [],
    });

    // Each other operation is independently denied before any effect.
    const decisions = decisionRows.map((r) => toPolicyDecision(r as never));
    const approved = {
      catalogue_operation_id: 'payments.collection',
      provider: 'mpesa',
      product_version: 'daraja-v2',
      country: 'KE',
      currency: 'KES',
      account_ref: 'paybill-123',
      signing_key_ref: 'key-1',
      environment: 'live' as const,
    };
    const now = new Date('2026-11-12T00:00:00Z');
    const verdict = (o: Record<string, unknown>) =>
      evaluateCapability({ ...approved, ...o }, decisions, now, true);

    expect(verdict({})).toMatchObject({ kind: 'allow' });
    expect(verdict({ provider: 'airtel_money' })).toMatchObject({
      kind: 'deny',
      reason: 'no_decision',
    });
    expect(verdict({ provider: 'mtn_momo' })).toMatchObject({
      kind: 'deny',
      reason: 'no_decision',
    });
    expect(
      verdict({ provider: 'stripe', catalogue_operation_id: 'payments.card' }),
    ).toMatchObject({ kind: 'deny' });
    expect(
      verdict({ catalogue_operation_id: 'payments.payout' }),
    ).toMatchObject({ kind: 'deny', reason: 'no_decision' });
    expect(verdict({ currency: 'UGX' })).toMatchObject({
      kind: 'deny',
      reason: 'currency_mismatch',
    });
  });
});
