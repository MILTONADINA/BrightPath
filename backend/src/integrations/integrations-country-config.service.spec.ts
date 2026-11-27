import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  VIDEO_APPROVAL_INPUTS,
  VIDEO_OPERATIONS,
  evaluateVideoOperation,
} from '../common/graph-lms-video-provider-policy-helper';
import { LMS_VIDEO_RELEASE_PROFILE_LISTED } from '../common/capabilities/lms-video-provider.capabilities';
import { LmsVideoProviderProfileService } from './lms-video-provider-profile.service';
import {
  profileRowToFacts,
  type ProfileFactRow,
} from './lms-video-provider.helper';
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
  // Feature 73 FR-013: every matrix column is named for an enabled provider.
  'limits',
  'cost_ownership',
  'health_signal',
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
      result!.payment_gateways.map((g) => [
        g.provider,
        g.advertised_operations,
      ]),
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

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D3 anchor, FR-001 / US-72.1. Exercises
// the server-side profile primitive: the tenant- and school-scoped evidence
// read and the row -> facts projection. Written, not run (owner order).
// ---------------------------------------------------------------------------

const V72_TENANT = '11111111-1111-4111-8111-111111111111';
const V72_ORG = '22222222-2222-4222-8222-222222222222';

const V72_FIELD: Record<string, keyof ProfileFactRow> = {
  provider: 'provider_ref',
  account: 'account_ref',
  country: 'country_code',
  age: 'age_policy_ref',
  privacy: 'privacy_evidence_ref',
  accessibility: 'accessibility_evidence_ref',
  credential_custody: 'custody_ref',
  webhook_reconciliation: 'webhook_reconciliation_ref',
  outage: 'outage_ref',
  residency_retention: 'residency_retention_ref',
  cost_owner: 'cost_owner_ref',
  kill_switch: 'kill_switch_ref',
};

function v72FullRow(operation: string): ProfileFactRow {
  return {
    operation,
    provider_ref: 'prov_ref_0001',
    account_ref: 'acct_ref_0001',
    country_code: 'KE',
    age_policy_ref: 'age_ref_0001',
    privacy_evidence_ref: 'priv_ref_0001',
    accessibility_evidence_ref: 'a11y_ref_0001',
    custody_ref: 'cust_ref_0001',
    webhook_reconciliation_ref: 'hook_ref_0001',
    outage_ref: 'outg_ref_0001',
    residency_retention_ref: 'resd_ref_0001',
    cost_owner_ref: 'cost_ref_0001',
    kill_switch_ref: 'kill_ref_0001',
    kill_switch_tripped: false,
  };
}

function v72EmptyRow(
  operation: string,
  provider_ref: string | null,
): ProfileFactRow {
  const row = v72FullRow(operation);
  for (const field of Object.values(V72_FIELD)) {
    (row as unknown as Record<string, unknown>)[field] = null;
  }
  return { ...row, provider_ref };
}

describe('BPB-LMS-VIDEO-PROVIDER D3 server primitives', () => {
  it('BP-BLUEPRINT-0663-AC-001: Install a video SDK without current provider account, privacy or accessibility evidence', async () => {
    // Given a provider SDK is installed and a brand is named, but no current
    // account, privacy or accessibility evidence is recorded.
    const sdkInstalled = VIDEO_OPERATIONS.map((operation) => ({
      ...v72FullRow(operation),
      provider_ref: 'Zoom',
      account_ref: null,
      privacy_evidence_ref: null,
      accessibility_evidence_ref: '',
    }));
    const findMany = jest.fn().mockResolvedValue(sdkInstalled);
    const service = new LmsVideoProviderProfileService({
      lms_video_provider_profiles: { findMany },
    } as never);
    const view = await service.readProfile({
      userId: '44444444-4444-4444-8444-444444444444',
      tenantId: V72_TENANT,
      organizationId: V72_ORG,
      operation: 'lms-video-provider.profile.read',
    });

    // The read is explicitly tenant- and school-scoped and bounded.
    const args = findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: V72_TENANT,
      organization_id: V72_ORG,
    });
    expect(args.take).toBe(VIDEO_OPERATIONS.length);

    // When a teacher tries to schedule, join or record: nothing is enabled,
    // and the denial names the missing evidence for each operation.
    expect(view.operations.map((o) => o.operation)).toEqual([
      ...VIDEO_OPERATIONS,
    ]);
    for (const op of view.operations) {
      expect(op.enabled).toBe(false);
      expect(op.missing).toEqual(
        expect.arrayContaining(['account', 'privacy', 'accessibility']),
      );
      // The release profile (first school: no video operation) is also missing.
      expect(op.missing).toContain('release_profile');
      expect(op.present).not.toContain('account');
    }
    expect(LMS_VIDEO_RELEASE_PROFILE_LISTED.size).toBe(0);

    // Each omitted required input independently keeps its dependent operation
    // disabled. The release-profile fact is forced listed here ONLY to isolate
    // the stored-evidence input under test; it is never read from the row.
    for (const operation of VIDEO_OPERATIONS) {
      for (const input of VIDEO_APPROVAL_INPUTS) {
        if (input === 'release_profile') continue;
        const row = { ...v72FullRow(operation), [V72_FIELD[input]]: null };
        const facts = profileRowToFacts(row);
        expect(facts?.release_profile_lists_operation).toBe(false);
        const verdict = evaluateVideoOperation(operation, {
          ...(facts as NonNullable<typeof facts>),
          release_profile_lists_operation: true,
        });
        expect(verdict.enabled).toBe(false);
        expect(verdict.missing).toEqual([input]);
      }
    }

    // A provider brand supplies none of the facts: a row naming only a listed
    // candidate brand still misses every other input.
    for (const brand of ['Zoom', 'Google Meet', 'Microsoft Teams', 'Jitsi']) {
      const facts = profileRowToFacts(v72EmptyRow('schedule', brand));
      const verdict = evaluateVideoOperation('schedule', {
        ...(facts as NonNullable<typeof facts>),
        release_profile_lists_operation: true,
      });
      expect(verdict.enabled).toBe(false);
      expect(verdict.missing).toEqual(
        VIDEO_APPROVAL_INPUTS.filter(
          (i) => i !== 'release_profile' && i !== 'provider',
        ),
      );
    }

    // An unknown operation value in a stored row projects to no facts at all.
    expect(profileRowToFacts(v72FullRow('screen_share'))).toBeNull();
  });
});
