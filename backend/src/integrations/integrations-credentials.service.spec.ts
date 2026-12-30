import {
  evaluateWirePrerequisites as f49EvaluateWirePrerequisites,
  reconciliationOpen as f49ReconciliationOpen,
} from '../alumni-outcomes/alumni-wire-prerequisite.helper';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, pbkdf2Sync, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import { SettingsIntegrationsExtService } from '../settings/settings-integrations-ext.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import { bestStatus } from './provider-decisions.helper';
import {
  decideProviderOperation,
  decisionsInvalidatedBy,
  type ProviderEvidenceKind,
  type ProviderOperationDecision,
} from '../common/graph-provider-custody-policy-helper';
import { ProviderCustodyOAuthService } from './provider-custody-oauth.service';
import type { ProviderOAuthAdapter } from './provider-custody.helper';
import { ceremonyHash } from './provider-custody-oauth-policy.helper';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00Z');

/** Evidence set for one decision; `over` patches individual kinds. */
function evidence(
  env: 'sandbox' | 'live',
  kinds: ProviderEvidenceKind[],
  over: Partial<Record<ProviderEvidenceKind, object>> = {},
) {
  return kinds.map((kind) => ({
    kind,
    digest: `sha256:${kind}`,
    environment: env,
    valid_to: null,
    revoked: false,
    ...(over[kind] ?? {}),
  }));
}

const COLLECTION_EVIDENCE: ProviderEvidenceKind[] = [
  'account_contract',
  'callback_contract',
  'reconciliation_runbook',
];

/** One exact M-Pesa KES sandbox collection decision for account 174379. */
function mpesaDecision(
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision {
  return {
    id: 'd-mpesa-collect',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: '174379',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    evidence: evidence('sandbox', COLLECTION_EVIDENCE),
    required_evidence: COLLECTION_EVIDENCE,
    ...over,
  };
}

/**
 * In-memory ProviderDecisionsService over the real D2 policy helper, so the
 * verdicts, status projection and invalidation are the production rules.
 */
function fakeDecisions(rows: ProviderOperationDecision[]) {
  const of = (provider: string) => rows.filter((d) => d.provider === provider);
  return {
    rows,
    evaluate: jest.fn(async (_tenant: string, req: any) =>
      decideProviderOperation(req, of(req.provider), NOW),
    ),
    status: jest.fn(async (_tenant: string, provider: string) =>
      bestStatus(of(provider), NOW),
    ),
    invalidateOnChange: jest.fn(async (_tenant: string, change: any) => {
      const ids = decisionsInvalidatedBy(change, rows);
      rows
        .filter((d) => ids.includes(d.id))
        .forEach((d) => (d.status = 'INVALIDATED'));
      return ids.length;
    }),
    invalidateAllForProvider: jest.fn(
      async (_tenant: string, provider: string) => {
        const live = of(provider).filter((d) => d.status !== 'INVALIDATED');
        live.forEach((d) => (d.status = 'INVALIDATED'));
        return live.length;
      },
    ),
  };
}

describe('IntegrationsCredentialsService canonical persistence', () => {
  const rawKey = 'abcdefghijklmnopqrstuvwxyz012345';
  let service: IntegrationsCredentialsService;
  let prisma: any;
  let encryption: { encrypt: jest.Mock; decrypt: jest.Mock };
  let priorMpesaCallbackUrl: string | undefined;

  beforeEach(async () => {
    priorMpesaCallbackUrl = process.env.MPESA_CALLBACK_URL;
    process.env.MPESA_CALLBACK_URL =
      'https://api.brightpath.example/finance/mpesa/callback';
    prisma = {
      integration_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockImplementation(({ data }: any) => ({
          id: 'integration-updated-tag',
          ...data,
        })),
        create: jest.fn().mockImplementation(({ data }: any) => ({
          id: 'integration-created-tag',
          ...data,
        })),
        upsert: jest.fn().mockResolvedValue({ id: 'generic-tag' }),
      },
      payment_gateway_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }: any) => ({
          id: 'gateway-created-tag',
          created_at: new Date('2026-08-16T00:00:00Z'),
          updated_at: new Date('2026-08-16T00:00:00Z'),
          ...data,
        })),
        update: jest.fn(),
      },
      payment_gateways: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      mpesa_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
    };
    encryption = {
      encrypt: jest.fn((plain: string) => `canonical:${plain}`),
      decrypt: jest.fn((cipher: string) => {
        if (!cipher.startsWith('canonical:')) throw new Error('legacy framing');
        return cipher.slice('canonical:'.length);
      }),
    };
    const module = await Test.createTestingModule({
      providers: [
        IntegrationsCredentialsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EncryptionService, useValue: encryption },
        { provide: ProviderDecisionsService, useValue: fakeDecisions([]) },
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) => (key === 'ENCRYPTION_KEY' ? rawKey : null),
          },
        },
      ],
    }).compile();
    service = module.get(IntegrationsCredentialsService);
  });

  afterEach(() => {
    if (priorMpesaCallbackUrl === undefined) {
      delete process.env.MPESA_CALLBACK_URL;
    } else {
      process.env.MPESA_CALLBACK_URL = priorMpesaCallbackUrl;
    }
  });

  it('writes onboarding M-Pesa credentials to the live gateway store and reads them back', async () => {
    const result = await service.saveCredentials(
      'tenant-tag',
      'mpesa',
      'mpesa',
      {
        consumerKey: 'consumer-key-tag',
        consumerSecret: 'consumer-secret-tag',
        passkey: 'passkey-tag',
        shortcode: '174379',
        isSandbox: false,
      },
    );

    expect(prisma.integration_settings.upsert).not.toHaveBeenCalled();
    expect(prisma.payment_gateway_settings.create).toHaveBeenCalledTimes(1);
    const create = prisma.payment_gateway_settings.create.mock.calls[0][0].data;
    // FR-021: a live binding with no admitting decision (and ADR-007 still
    // Proposed) is stored but never enabled.
    expect(create).toMatchObject({
      tenant_id: 'tenant-tag',
      gateway: 'mpesa',
      is_active: false,
      test_mode: false,
    });
    const stored = JSON.parse(encryption.decrypt(create.settings._enc));
    expect(stored).toEqual({
      consumer_key: 'consumer-key-tag',
      consumer_secret: 'consumer-secret-tag',
      passkey: 'passkey-tag',
      business_shortcode: '174379',
    });
    expect(result).toMatchObject({
      id: 'gateway-created-tag',
      is_configured: true,
    });

    prisma.payment_gateway_settings.findFirst.mockResolvedValue({
      ...create,
      id: 'gateway-created-tag',
    });
    const live = await service.getCredentials('tenant-tag', 'mpesa', 'mpesa');
    expect(live).toMatchObject({
      consumer_key: 'consumer-key-tag',
      consumer_secret: 'consumer-secret-tag',
      passkey: 'passkey-tag',
    });
    const chargeReader = new FinanceGatewaySettingsService(
      prisma,
      encryption as any,
    );
    await expect(
      chargeReader.getForTenant('tenant-tag', 'mpesa'),
    ).resolves.toMatchObject({
      consumer_key: 'consumer-key-tag',
      consumer_secret: 'consumer-secret-tag',
      is_enabled: false,
    });
  });

  it('writes canonical email ciphertext with canonical snake_case keys', async () => {
    await service.saveCredentials('tenant-tag', 'email', 'smtp', {
      smtpHost: 'smtp.tag.test',
      smtpPort: 587,
      smtpUsername: 'user-tag',
      smtpPassword: 'password-tag',
      fromEmail: 'from@tag.test',
      fromName: 'From Tag',
      useTls: true,
    });

    expect(prisma.integration_settings.create).toHaveBeenCalledTimes(1);
    const data = prisma.integration_settings.create.mock.calls[0][0].data;
    expect(data.integration_type).toBe('email');
    const decoded = JSON.parse(encryption.decrypt(data.config_encrypted));
    expect(decoded).toMatchObject({
      smtp_host: 'smtp.tag.test',
      smtp_port: 587,
      smtp_username: 'user-tag',
      smtp_password: 'password-tag',
      from_email: 'from@tag.test',
      from_name: 'From Tag',
      use_tls: true,
    });
    expect(decoded).not.toHaveProperty('smtpHost');

    prisma.profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-tag' }),
    };
    prisma.integration_settings.findFirst.mockResolvedValueOnce({
      id: 'integration-created-tag',
      provider: 'smtp',
      is_active: true,
      config_encrypted: data.config_encrypted,
      created_at: new Date('2026-08-16T00:00:00Z'),
      updated_at: new Date('2026-08-16T00:00:00Z'),
    });
    const canonicalReader = new SettingsIntegrationsExtService(
      prisma,
      encryption as any,
    );
    await expect(
      canonicalReader.findEmailSettings('user-tag'),
    ).resolves.toMatchObject({
      smtp_host: 'smtp.tag.test',
      smtp_username: 'user-tag',
      is_configured: true,
    });
  });

  it('repairs an existing email row without trying to decrypt it first', async () => {
    prisma.integration_settings.findFirst.mockResolvedValueOnce({
      id: 'legacy-row-tag',
    });
    await service.saveCredentials('tenant-tag', 'email', 'smtp', {
      smtpHost: 'repaired.tag.test',
      smtpPassword: 'new-secret-tag',
    });
    expect(prisma.integration_settings.update).toHaveBeenCalledWith({
      where: { id: 'legacy-row-tag', tenant_id: 'tenant-tag' },
      data: expect.objectContaining({
        provider: 'smtp',
        config_encrypted: expect.stringMatching(/^canonical:/),
      }),
    });
    expect(encryption.decrypt).not.toHaveBeenCalled();
  });

  it('dual-reads a colon-hex email row, normalizes it, and migrates it in place', async () => {
    const iv = randomBytes(16);
    const key = pbkdf2Sync(
      rawKey,
      'brightpath-aes256-salt',
      100000,
      32,
      'sha256',
    );
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const plaintext = JSON.stringify({
      smtpHost: 'legacy.tag.test',
      smtpPassword: 'legacy-secret-tag',
    });
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const legacy = `${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${encrypted.toString('hex')}`;
    // getCredentials resolves provider-first then falls back, both via
    // findFirst — the LIVE unique index is still 3 columns while schema.prisma
    // declares 2, so a findUnique on the 2-column key would be ambiguous.
    prisma.integration_settings.findFirst.mockResolvedValueOnce({
      id: 'legacy-row-tag',
      config_encrypted: legacy,
    });

    const result = await service.getCredentials('tenant-tag', 'email', 'smtp');

    expect(result).toMatchObject({
      smtp_host: 'legacy.tag.test',
      smtp_password: 'legacy-secret-tag',
    });
    expect(prisma.integration_settings.update).toHaveBeenCalledWith({
      where: { id: 'legacy-row-tag', tenant_id: 'tenant-tag' },
      data: expect.objectContaining({
        config_encrypted: expect.stringMatching(/^canonical:/),
      }),
    });
  });

  it('preserves the generic store for a legitimate non-payment integration', async () => {
    await service.saveCredentials('tenant-tag', 'sms', 'africas-talking', {
      apiKey: 'sms-key-tag',
    });
    // Written to the GENERIC store (no existing row -> create), never routed to
    // the payment-gateway table. Asserted on create/update rather than upsert
    // because the save path is deliberately find-then-write: the unique
    // constraint it would need for ON CONFLICT is still an unapplied migration.
    expect(prisma.integration_settings.create).toHaveBeenCalledTimes(1);
    expect(prisma.integration_settings.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        integration_type: 'sms',
        provider: 'africas-talking',
      }),
    });
    expect(prisma.payment_gateway_settings.create).not.toHaveBeenCalled();
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0730-AC-001 chapter or abroad location consent supplies no wire authority and a possible prior effect stays reconcilable', () => {
    const request = {
      country_code: 'GB',
      currency: 'GBP',
      account_ref: 'ACC-1',
    };
    for (const basis of [
      'chapter:ch-uk',
      'location_consent:abroad',
      'consent:country',
    ]) {
      expect(
        f49EvaluateWirePrerequisites(
          { ...request, authority_basis: [basis] },
          null,
        ),
      ).toEqual(
        expect.arrayContaining([
          'WIRE_SETTLEMENT_DISABLED',
          'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY',
        ]),
      );
    }
    // Stored gateway credentials are not a wire prerequisite either.
    expect(
      f49EvaluateWirePrerequisites(
        { ...request, authority_basis: ['gateway-credentials'] },
        null,
      ),
    ).toContain('UNKNOWN_ACCOUNT');
    expect(f49ReconciliationOpen('INDETERMINATE')).toBe(true);
    for (const state of ['DENIED', 'SETTLED', 'FAILED'] as const) {
      expect(f49ReconciliationOpen(state)).toBe(false);
    }
  });
});

// ===========================================================================
// Feature 73 D3 anchors (FR-018, FR-020, BP-BLUEPRINT-0444-AC-001)
// ===========================================================================

const canonicalEncryption = {
  encrypt: (plain: string) => `canonical:${plain}`,
  decrypt: (cipher: string) => cipher.slice('canonical:'.length),
};

/** Tenant-scoped prisma double holding one canonical M-Pesa gateway row. */
function custodyPrisma(stored?: Record<string, unknown>) {
  let row: any = stored
    ? {
        id: 'gw-1',
        tenant_id: 't1',
        gateway: 'mpesa',
        settings: { _enc: canonicalEncryption.encrypt(JSON.stringify(stored)) },
        is_active: true,
        test_mode: true,
        created_at: NOW,
        updated_at: NOW,
      }
    : null;
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
    },
    mpesa_settings: { findFirst: jest.fn().mockResolvedValue(null) },
    payment_gateways: { findFirst: jest.fn().mockResolvedValue(null) },
    payment_gateway_settings: {
      findFirst: jest.fn(async () => row),
      create: jest.fn(async ({ data }: any) => {
        row = { id: 'gw-1', created_at: NOW, updated_at: NOW, ...data };
        return row;
      }),
      updateMany: jest.fn(async ({ data }: any) => {
        row = { ...row, ...data };
        return { count: 1 };
      }),
    },
    integration_settings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: any) => ({ id: 'is-1', ...data })),
      update: jest.fn(async ({ data }: any) => ({ id: 'is-1', ...data })),
    },
  };
}

function custodyService(
  prisma: ReturnType<typeof custodyPrisma>,
  decisions: ReturnType<typeof fakeDecisions>,
) {
  const service = new IntegrationsCredentialsService(
    prisma as any,
    { get: () => null } as any,
    canonicalEncryption as any,
    decisions as any,
  );
  return (type: string, provider: string, creds: Record<string, unknown>) =>
    service.saveCredentials('t1', type, provider, creds) as Promise<any>;
}

const MPESA_SANDBOX_KES = {
  consumer_key: 'ck-tag',
  consumer_secret: 'cs-tag',
  passkey: 'pk-tag',
  shortcode: '174379',
  environment: 'sandbox',
  currency: 'KES',
};

describe('IntegrationsCredentialsService', () => {
  it('M-Pesa sandbox success does not enable MTN MoMo or a different currency', async () => {
    const prisma = custodyPrisma();
    const decisions = fakeDecisions([mpesaDecision()]);
    const save = custodyService(prisma, decisions);

    // The exact sandbox binding is admitted, and only as SANDBOX.
    const sandbox = await save('mpesa', 'mpesa', MPESA_SANDBOX_KES);
    expect(sandbox.is_enabled).toBe(true);
    expect(sandbox.provider_custody.provider_status).toBe('SANDBOX');
    expect(sandbox.provider_custody.operations).toEqual([
      {
        catalogue_operation_id: 'finance.collection.mobile_money',
        admitted: true,
        reason: null,
      },
      // A refund needs its own decision; collection proof is not refund proof.
      {
        catalogue_operation_id: 'finance.refund.mobile_money',
        admitted: false,
        reason: 'no_decision',
      },
    ]);

    // MTN MoMo: the M-Pesa decision never substitutes for MTN proof.
    const mtn = await save('mtn', 'mtn_momo', {
      api_key: 'mtn-key',
      subscription_key: 'mtn-sub',
      currency: 'KES',
      environment: 'production',
    });
    expect(mtn.is_active).toBe(false);
    expect(mtn.provider_custody.provider).toBe('mtn_momo');
    expect(mtn.provider_custody.provider_status).toBe('CANDIDATE');
    expect(
      mtn.provider_custody.operations.every((o: any) => o.admitted === false),
    ).toBe(true);
    expect(decisions.invalidateAllForProvider).toHaveBeenCalledWith(
      't1',
      'mtn_momo',
      'binding_undefined',
      expect.any(Date),
    );
    // The M-Pesa decision is untouched by an MTN save.
    expect(decisions.rows[0].status).toBe('SANDBOX_VERIFIED');

    // Live M-Pesa on the same account: a sandbox pass is not live proof.
    const live = await save('mpesa', 'mpesa', {
      ...MPESA_SANDBOX_KES,
      environment: 'production',
    });
    expect(live.is_enabled).toBe(false);
    expect(live.provider_custody.operations[0]).toMatchObject({
      admitted: false,
      reason: 'environment_mismatch',
    });

    // Another currency: denied, and the KES decision is invalidated (FR-020).
    const ugx = await save('mpesa', 'mpesa', {
      ...MPESA_SANDBOX_KES,
      currency: 'UGX',
    });
    expect(ugx.is_enabled).toBe(false);
    expect(ugx.provider_custody.operations[0].admitted).toBe(false);
    expect(ugx.provider_custody.provider_status).not.toBe('ENABLED');
    expect(decisions.rows[0].status).toBe('INVALIDATED');
  });

  const STORED = {
    consumer_key: 'ck-tag',
    consumer_secret: 'cs-tag',
    passkey: 'pk-tag',
    business_shortcode: '174379',
  };

  it.each([
    ['account', { shortcode: '600000' }, {}, 'account'],
    ['currency', { currency: 'UGX' }, {}, null],
    ['signing key', { passkey: 'pk-rotated' }, {}, 'signing_key'],
    ['API version', {}, { product_version: 'daraja-v0' }, null],
  ])(
    'invalidates the operation decision when account, currency, signing key or API version changes (%s)',
    async (_label, nextOver, decisionOver, changedField) => {
      const prisma = custodyPrisma(STORED);
      const decisions = fakeDecisions([mpesaDecision(decisionOver)]);
      const save = custodyService(prisma, decisions);

      const result = await save('mpesa', 'mpesa', {
        ...MPESA_SANDBOX_KES,
        ...nextOver,
      });

      expect(decisions.invalidateOnChange).toHaveBeenCalledWith(
        't1',
        expect.objectContaining({ provider: 'mpesa' }),
        expect.stringMatching(/^binding_changed:/),
        expect.any(Date),
      );
      expect(decisions.rows[0].status).toBe('INVALIDATED');
      expect(result.provider_custody).toMatchObject({
        revalidation_required: true,
        decisions_invalidated: 1,
        provider_status: 'NEEDS_REVALIDATION',
      });
      if (changedField) {
        expect(result.provider_custody.binding_changed).toContain(changedField);
      }
      // New effects stay refused until the exact matrix is revalidated.
      expect(result.provider_custody.operations[0].admitted).toBe(false);
      expect(result.is_enabled).toBe(false);
      // Never the signing secret itself in the change or the report.
      expect(
        JSON.stringify(decisions.invalidateOnChange.mock.calls),
      ).not.toContain('pk-rotated');
      expect(JSON.stringify(result.provider_custody)).not.toContain('pk-');
    },
  );

  it('invalidates the operation decision when account, currency, signing key or API version changes (control: unchanged binding keeps the decision)', async () => {
    const prisma = custodyPrisma(STORED);
    const decisions = fakeDecisions([mpesaDecision()]);
    const save = custodyService(prisma, decisions);

    const result = await save('mpesa', 'mpesa', MPESA_SANDBOX_KES);

    expect(decisions.rows[0].status).toBe('SANDBOX_VERIFIED');
    expect(result.provider_custody).toMatchObject({
      revalidation_required: false,
      decisions_invalidated: 0,
      binding_changed: [],
    });
    expect(result.is_enabled).toBe(true);
  });

  it('OAuth callback refuses a state replayed under another principal, browser or redirect', async () => {
    const REDIRECT =
      'https://api.example.test/api/v1/integrations/oauth/callback';
    const starts: any[] = [];
    const exchangeCode = jest.fn().mockResolvedValue({
      access_token: ['ya29', 'SECRET-ACCESS'].join('.'),
      refresh_token: '1//SECRET-REFRESH',
      expires_at: null,
      account_ref: 'acct-1',
      scopes: ['classroom.courses.readonly'],
    });
    const adapter: ProviderOAuthAdapter = {
      provider: 'google_classroom',
      integration_type: 'lms',
      environment: 'sandbox',
      product_version: 'classroom-v1',
      scopes: ['classroom.courses.readonly'],
      authorizationUrl: (p) =>
        `https://sandbox.provider.test/auth?state=${p.state}&code_challenge=${p.pkce_challenge}`,
      exchangeCode,
    };
    const prisma: any = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ country_code: 'KE' }),
      },
      integration_oauth_starts: {
        create: jest.fn(async ({ data }: any) => {
          const row = { id: `s${starts.length + 1}`, ...data };
          starts.push(row);
          return row;
        }),
        findFirst: jest.fn(
          async ({ where }: any) =>
            starts.find(
              (s) =>
                s.tenant_id === where.tenant_id &&
                s.state_hash === where.state_hash,
            ) ?? null,
        ),
        updateMany: jest.fn(async ({ where, data }: any) => {
          const row = starts.find(
            (s) =>
              s.id === where.id &&
              s.tenant_id === where.tenant_id &&
              !s.consumed_at &&
              s.expires_at > where.expires_at.gt,
          );
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        }),
      },
      integration_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const encryption: any = {
      encrypt: (v: string) => `enc(${Buffer.from(v).toString('base64')})`,
      decrypt: (v: string) => Buffer.from(v.slice(4, -1), 'base64').toString(),
    };
    let redirect = REDIRECT;
    const oauth = new ProviderCustodyOAuthService(
      prisma,
      encryption,
      { get: () => redirect } as any,
      { assertAdmitted: jest.fn().mockResolvedValue('dec-1') } as any,
      new Map([['google_classroom', adapter]]),
    );
    const alice = { tenantId: 't1', principalId: 'u1' };
    const started = await oauth.start(
      alice,
      'google_classroom',
      'acct-1',
      'browser-A',
      NOW,
    );
    const state = new URL(started.redirect_url).searchParams.get(
      'state',
    ) as string;
    expect(starts[0].state_hash).toBe(ceremonyHash(state));

    const refused = { code: ErrorCode.INTEGRATION_OAUTH_STATE_INVALID };
    // Another principal in the same tenant.
    await expect(
      oauth.callback(
        { tenantId: 't1', principalId: 'u2' },
        state,
        'code',
        'browser-A',
        NOW,
      ),
    ).rejects.toMatchObject(refused);
    // Another browser.
    await expect(
      oauth.callback(alice, state, 'code', 'browser-B', NOW),
    ).rejects.toMatchObject(refused);
    // Another redirect.
    redirect = 'https://evil.example.test/cb';
    await expect(
      oauth.callback(alice, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    // None of the replays reached the provider.
    expect(exchangeCode).not.toHaveBeenCalled();

    // The genuine callback wins once; its replay is refused without a call.
    redirect = REDIRECT;
    await expect(
      oauth.callback(alice, state, 'code', 'browser-A', NOW),
    ).resolves.toEqual({
      provider: 'google_classroom',
      oauth_status: 'CONNECTED',
    });
    await expect(
      oauth.callback(alice, state, 'code', 'browser-A', NOW),
    ).rejects.toMatchObject(refused);
    expect(exchangeCode).toHaveBeenCalledTimes(1);
  });
});
