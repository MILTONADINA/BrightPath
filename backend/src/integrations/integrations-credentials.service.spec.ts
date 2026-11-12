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
    expect(create).toMatchObject({
      tenant_id: 'tenant-tag',
      gateway: 'mpesa',
      is_active: true,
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
      is_enabled: true,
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
      where: { id: 'legacy-row-tag' },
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
      where: { id: 'legacy-row-tag' },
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
    const request = { country_code: 'GB', currency: 'GBP', account_ref: 'ACC-1' };
    for (const basis of ['chapter:ch-uk', 'location_consent:abroad', 'consent:country']) {
      expect(f49EvaluateWirePrerequisites({ ...request, authority_basis: [basis] }, null)).toEqual(
        expect.arrayContaining(['WIRE_SETTLEMENT_DISABLED', 'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY']),
      );
    }
    // Stored gateway credentials are not a wire prerequisite either.
    expect(f49EvaluateWirePrerequisites({ ...request, authority_basis: ['gateway-credentials'] }, null)).toContain(
      'UNKNOWN_ACCOUNT',
    );
    expect(f49ReconciliationOpen('INDETERMINATE')).toBe(true);
    for (const state of ['DENIED', 'SETTLED', 'FAILED'] as const) {
      expect(f49ReconciliationOpen(state)).toBe(false);
    }
  });
});
