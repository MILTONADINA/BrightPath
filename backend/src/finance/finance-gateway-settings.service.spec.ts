import { scopedRowStore } from '../common/testing/scoped-row-store.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import axios from 'axios';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { emptyAdmissionStatus } from './gateway-operation-admission-status.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewaySettingsService', () => {
  let service: FinanceGatewaySettingsService;
  let prisma: any;
  const enc = {
    encrypt: jest.fn((s: string) => `ENC[${s}]`),
    decrypt: jest.fn((s: string) => s.replace(/^ENC\[/, '').replace(/\]$/, '')),
  };

  beforeEach(async () => {
    process.env.MPESA_CALLBACK_URL =
      'https://brightpath.example/functions/v1/mpesa-webhook';
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateway_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: 's-1', ...data, updated_at: null }),
          ),
        update: jest.fn().mockResolvedValue({ id: 's-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      mpesa_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      payment_gateways: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // Feature 75: the safe view reports current provider-operation
      // decisions; none exist here, so every operation is unadmitted.
      provider_operation_decisions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceGatewaySettingsService,
        { provide: PrismaService, useValue: prisma },
        { provide: EncryptionService, useValue: enc },
      ],
    }).compile();
    service = module.get(FinanceGatewaySettingsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('get returns a SAFE view (mpesa) — never the secrets', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });
    const res = await service.get(U, 'mpesa');
    expect(res).toEqual({
      is_enabled: true,
      is_configured: true,
      is_sandbox: true,
      business_shortcode: '174379',
      operation_admission: emptyAdmissionStatus(),
    });
    // The decrypted secrets must NOT appear in the client-facing payload.
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain('cs');
    expect(serialized).not.toContain('pk');
    expect(res).not.toHaveProperty('consumer_secret');
    expect(res).not.toHaveProperty('passkey');
    expect(prisma.provider_operation_decisions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: T, family: 'MONEY' }),
      }),
    );
  });

  it('get echoes only the non-secret publishable_key (stripe) + is_configured', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: 'pk_live_1',
          secret_key: 'sk_live_secret',
          webhook_secret: 'whsec_live_secret',
        })}]`,
      },
      is_active: false,
      test_mode: false,
    });
    const res = await service.get(U, 'stripe');
    expect(res).toEqual({
      is_enabled: false,
      is_configured: true,
      is_test_mode: false,
      publishable_key: 'pk_live_1',
      operation_admission: emptyAdmissionStatus(),
    });
    expect(JSON.stringify(res)).not.toContain('sk_live_secret');
  });

  it('fails stored swapped Stripe key roles closed without leaking the secret', async () => {
    const swappedSecret = 'sk_test_do-not-leak';
    prisma.payment_gateway_settings.findFirst.mockResolvedValue({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: swappedSecret,
          secret_key: 'pk_test_public',
          webhook_secret: 'whsec_signing',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });

    const safe = await service.get(U, 'stripe');
    expect(safe).toEqual({
      is_enabled: false,
      is_configured: false,
      is_test_mode: true,
      operation_admission: emptyAdmissionStatus(),
    });
    expect(JSON.stringify(safe)).not.toContain(swappedSecret);

    await expect(service.getForCharge(U, 'stripe')).resolves.toMatchObject({
      is_enabled: false,
      is_test_mode: true,
    });
  });

  it('get reports is_configured=false when only non-secret fields are stored', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: `ENC[${JSON.stringify({ business_shortcode: '1' })}]` },
      is_active: true,
      test_mode: false,
    });
    const res = await service.get(U, 'mpesa');
    expect(res).toMatchObject({ is_configured: false, is_sandbox: false });
  });

  it('get returns null when unset', async () => {
    expect(await service.get(U, 'stripe')).toBeNull();
  });

  // R7-02: the redacted get() strips secrets, but the charge initiators MUST be
  // able to read them — getForCharge() is the server-only decrypted accessor.
  it('getForCharge returns the FULL decrypted secrets that get() strips (mpesa)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValue({
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });
    const safe = await service.get(U, 'mpesa');
    expect(safe).not.toHaveProperty('consumer_secret');
    expect(safe).not.toHaveProperty('passkey');

    const charge = await service.getForCharge(U, 'mpesa');
    // Real secrets the OAuth/STK-push call needs — absent from the safe view.
    expect(charge).toMatchObject({
      consumer_key: 'ck',
      consumer_secret: 'cs',
      business_shortcode: '174379',
      passkey: 'pk',
      passkey: 'pk',
      business_shortcode: '174379',
      is_enabled: true,
      is_sandbox: true,
    });
  });

  it('keeps complete M-Pesa credentials dispatch-disabled without a callback URL', async () => {
    delete process.env.MPESA_CALLBACK_URL;
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });

    await expect(service.getForCharge(U, 'mpesa')).resolves.toMatchObject({
      is_enabled: false,
    });
  });

  it('migrates an incomplete legacy M-Pesa row as inactive', async () => {
    prisma.mpesa_settings.findFirst.mockResolvedValueOnce({
      consumer_key: 'legacy-key',
      consumer_secret: 'ENC[legacy-secret]',
      passkey: null,
      shortcode: null,
      environment: 'sandbox',
    });

    await expect(service.getForCharge(U, 'mpesa')).resolves.toMatchObject({
      consumer_key: 'legacy-key',
      is_enabled: false,
    });
    expect(prisma.payment_gateway_settings.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ gateway: 'mpesa', is_active: false }),
    });
  });

  it('getForCharge returns the stripe secret_key (not just the publishable key)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: 'pk_test_public',
          secret_key: 'sk_test_secret',
          webhook_secret: 'whsec_signing',
        })}]`,
      },
      is_active: true,
    });
    const charge = await service.getForCharge(U, 'stripe');
    expect(charge).toMatchObject({
      secret_key: 'sk_test_secret',
      is_enabled: true,
      is_test_mode: true,
    });
    // mpesa-only flag must NOT be added for stripe.
    expect(charge).not.toHaveProperty('is_sandbox');
  });

  it('fails closed for Stripe charge initiation until a webhook secret exists', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: 'pk_test_ready_except_webhook',
          secret_key: 'sk_test_ready_except_webhook',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });

    await expect(service.getForCharge(U, 'stripe')).resolves.toMatchObject({
      is_enabled: false,
      is_test_mode: true,
    });
  });

  it('getForCharge is tenant-scoped and returns null without a tenant', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: `ENC[${JSON.stringify({ secret_key: 'sk' })}]` },
      is_active: true,
    });
    await service.getForCharge(U, 'stripe');
    // The query is scoped to the caller's derived tenant, never a client-supplied one.
    expect(prisma.payment_gateway_settings.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T, gateway: 'stripe' } }),
    );
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.getForCharge(U, 'stripe')).toBeNull();
  });

  it('getForCharge returns null when the gateway row is unset', async () => {
    expect(await service.getForCharge(U, 'mpesa')).toBeNull();
  });

  it('upsert encrypts secrets (excluding flags) + creates a new row', async () => {
    await service.upsert(U, 'mpesa', {
      consumer_key: 'ck',
      consumer_secret: 'cs',
      business_shortcode: '174379',
      passkey: 'pk',
      is_enabled: true,
      is_sandbox: false,
    });
    expect(enc.encrypt).toHaveBeenCalledWith(
      JSON.stringify({
        consumer_key: 'ck',
        consumer_secret: 'cs',
        business_shortcode: '174379',
        passkey: 'pk',
      }),
    );
    const data = prisma.payment_gateway_settings.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      gateway: 'mpesa',
      is_active: true,
      test_mode: false,
    });
  });

  it('upsert updates an existing row', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      updated_at: new Date('2026-08-17T00:00:00Z'),
    });
    await service.upsert(U, 'stripe', { secret_key: 'sk', is_enabled: false });
    expect(prisma.payment_gateway_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 's-9',
          tenant_id: 'tenant-1',
          updated_at: new Date('2026-08-17T00:00:00Z'),
        },
      }),
    );
  });

  it('upsert never overwrites another tenant row with the same id (INV-TENANCY-001)', async () => {
    const version = new Date('2026-08-17T00:00:00Z');
    const store = scopedRowStore('payment_gateway_settings', [
      {
        id: 's-9',
        tenant_id: 'tenant-2',
        updated_at: version,
        is_active: true,
      },
    ]);
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      updated_at: version,
    });
    prisma.payment_gateway_settings.updateMany.mockImplementationOnce(
      store.updateMany,
    );
    await expect(
      service.upsert(U, 'stripe', { secret_key: 'sk', is_enabled: false }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.rows[0]).toEqual({
      id: 's-9',
      tenant_id: 'tenant-2',
      updated_at: version,
      is_active: true,
    });
  });

  it('upsert PRESERVES stored secrets when omitted (toggle-enable does not wipe)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
    });
    // Admin only flips is_enabled; no secret fields re-entered.
    await service.upsert(U, 'mpesa', { is_enabled: true, is_sandbox: true });
    expect(enc.encrypt).toHaveBeenCalledWith(
      JSON.stringify({
        consumer_key: 'ck',
        consumer_secret: 'cs',
        passkey: 'pk',
        business_shortcode: '174379',
      }),
    );
  });

  it('preserves the sandbox environment when an enablement-only patch omits it', async () => {
    const version = new Date('2026-08-20T10:00:00Z');
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-sandbox',
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
      is_active: true,
      test_mode: true,
      updated_at: version,
    });

    await service.upsert(U, 'mpesa', { is_enabled: false });

    expect(prisma.payment_gateway_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's-sandbox', tenant_id: 'tenant-1', updated_at: version },
        data: expect.objectContaining({ is_active: false, test_mode: true }),
      }),
    );
  });

  it('refuses to enable an incomplete provider configuration', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-incomplete',
      settings: {
        _enc: `ENC[${JSON.stringify({ consumer_secret: 'only-one' })}]`,
      },
      is_active: false,
      test_mode: true,
      updated_at: new Date('2026-08-20T10:00:00Z'),
    });

    await expect(
      service.upsert(U, 'mpesa', { is_enabled: true }),
    ).rejects.toThrow('Complete mpesa credentials');
    expect(prisma.payment_gateway_settings.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to enable Stripe when credential roles are swapped', async () => {
    await expect(
      service.upsert(U, 'stripe', {
        publishable_key: 'sk_test_secret',
        secret_key: 'pk_test_public',
        webhook_secret: 'whsec_signing',
        is_enabled: true,
        is_test_mode: true,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(prisma.payment_gateway_settings.create).not.toHaveBeenCalled();
    expect(prisma.payment_gateway_settings.updateMany).not.toHaveBeenCalled();
  });

  it('upsert overwrites only the re-entered secret, preserving the rest', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'old',
          passkey: 'pk',
          business_shortcode: '174379',
        })}]`,
      },
    });
    await service.upsert(U, 'mpesa', {
      consumer_secret: 'new',
      is_enabled: true,
      is_sandbox: false,
    });
    expect(enc.encrypt).toHaveBeenCalledWith(
      JSON.stringify({
        consumer_key: 'ck',
        consumer_secret: 'new',
        passkey: 'pk',
        business_shortcode: '174379',
      }),
    );
  });

  it('test returns not-configured when no settings', async () => {
    expect(await service.test(U, 'mpesa')).toEqual({
      success: false,
      message: 'Gateway configuration is incomplete',
    });
  });

  it('test succeeds on a 200 from the gateway (stripe)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({ publishable_key: 'pk_test_public', secret_key: 'sk_test_secret', webhook_secret: 'whsec_signing' })}]`,
      },
      is_active: true,
    });
    mockedAxios.get.mockResolvedValueOnce({ data: {} } as any);
    expect(await service.test(U, 'stripe')).toEqual({
      success: true,
      message: 'Connection successful',
    });
    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/balance',
      expect.objectContaining({
        headers: { Authorization: 'Bearer sk_test_secret' },
      }),
    );
  });

  it('test fails gracefully on a gateway error (mpesa)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          business_shortcode: '174379',
          passkey: 'pk',
        })}]`,
      },
      is_active: true,
      test_mode: true,
    });
    mockedAxios.get.mockRejectedValueOnce({
      response: { data: { errorMessage: 'Invalid credentials' } },
    });
    expect(await service.test(U, 'mpesa')).toEqual({
      success: false,
      message: 'Connection failed',
    });
  });

  it('configureGateway aliases the historical id into the canonical writer', async () => {
    prisma.payment_gateways.findFirst.mockImplementation(({ where }: any) =>
      Promise.resolve(
        where.id
          ? { provider: 'mtn' }
          : {
              config_encrypted: null,
              is_active: false,
              environment: 'sandbox',
            },
      ),
    );
    await service.configureGateway(U, 'g-1', { apiKey: 'x' });
    expect(prisma.payment_gateway_settings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 's-1' }),
      }),
    );
    expect(prisma.payment_gateways.updateMany).not.toHaveBeenCalled();
    prisma.payment_gateways.findFirst.mockResolvedValue(null);
    await expect(service.configureGateway(U, 'g-x', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it('preserves omitted credentials during a one-key rotation', async () => {
    prisma.payment_gateways.findFirst.mockResolvedValue({ provider: 'mpesa' });
    prisma.payment_gateway_settings.findFirst.mockImplementation(
      ({ where }: any) =>
        Promise.resolve(
          where.id
            ? null
            : {
                id: 'canonical-mpesa',
                tenant_id: T,
                gateway: 'mpesa',
                settings: {
                  _enc: `ENC[${JSON.stringify({
                    consumer_key: 'key-old',
                    consumer_secret: 'secret-keep',
                    passkey: 'passkey-keep',
                    business_shortcode: '174379',
                    currency: 'KES',
                  })}]`,
                },
                is_active: true,
                test_mode: true,
                updated_at: new Date('2026-08-01T00:00:00Z'),
              },
        ),
    );

    await service.configureGateway(U, 'g-mpesa', {
      consumer_key: 'key-rotated',
    });

    const encrypted = enc.encrypt.mock.calls.at(-1)?.[0];
    expect(encrypted).toBe(
      JSON.stringify({
        consumer_key: 'key-rotated',
        consumer_secret: 'secret-keep',
        passkey: 'passkey-keep',
        business_shortcode: '174379',
        currency: 'KES',
      }),
    );
  });

  it('preserves every credential during a currency-only update', async () => {
    prisma.payment_gateways.findFirst.mockResolvedValue({ provider: 'mtn' });
    prisma.payment_gateway_settings.findFirst.mockResolvedValue({
      id: 'canonical-mtn',
      tenant_id: T,
      gateway: 'mtn',
      settings: {
        _enc: `ENC[${JSON.stringify({
          api_key: 'api-keep',
          subscription_key: 'subscription-keep',
          currency: 'KES',
        })}]`,
      },
      updated_at: null,
    });

    await service.configureGateway(U, 'g-momo', { currency: 'UGX' });
    const encrypted = enc.encrypt.mock.calls.at(-1)?.[0] ?? '';
    expect(encrypted).toContain('api-keep');
    expect(encrypted).toContain('subscription-keep');
    expect(encrypted).toContain('UGX');
  });

  it.each(['mpesa', 'stripe', 'airtel', 'mtn'])(
    'keeps canonical %s state authoritative over a retained legacy row',
    async (provider) => {
      prisma.payment_gateway_settings.findFirst.mockResolvedValue({
        settings: {
          _enc: `ENC[${JSON.stringify({ api_key: 'stale-key-W007' })}]`,
        },
        is_active: true,
        test_mode: true,
      });
      prisma.payment_gateways.findFirst.mockResolvedValue({
        config_encrypted: `ENC[${JSON.stringify({ api_key: 'rotated-key-W007' })}]`,
        is_active: false,
      });

      const charge = await service.getForCharge(U, provider);

      expect(charge).toMatchObject({
        api_key: 'stale-key-W007',
        is_enabled: false,
      });
      expect(charge?.api_key).not.toBe('rotated-key-W007');
    },
  );

  it('returns 409 when a concurrent save changed the credential version', async () => {
    const version = new Date('2026-08-17T00:00:00Z');
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-concurrent-W007',
      settings: {
        _enc: `ENC[${JSON.stringify({ secret_key: 'sk_test_old_secret_W007', webhook_secret: 'whsec_old_W007' })}]`,
      },
      updated_at: version,
    });
    prisma.payment_gateway_settings.updateMany.mockResolvedValueOnce({
      count: 0,
    });

    await expect(
      service.upsert(U, 'stripe', {
        publishable_key: 'pk_test_new_public_W007',
        is_enabled: true,
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.payment_gateway_settings.create).not.toHaveBeenCalled();
  });

  // An undecryptable blob (rotated/missing ENCRYPTION_KEY) is an INFRASTRUCTURE
  // fault, not "no config". Masking it as {} made the UI render blank credential
  // fields whose next save overwrote the still-live secrets irrecoverably.
  it('get FAILS LOUDLY when the stored config cannot be decrypted', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: 'corrupt-ciphertext' },
      is_active: true,
      test_mode: true,
    });
    enc.decrypt.mockImplementationOnce(() => {
      throw new Error('bad key');
    });
    await expect(service.get(U, 'mpesa')).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('upsert REFUSES to overwrite an undecryptable stored config', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      settings: { _enc: 'corrupt-ciphertext' },
    });
    enc.decrypt.mockImplementationOnce(() => {
      throw new Error('bad key');
    });
    await expect(
      service.upsert(U, 'mpesa', { is_enabled: true, is_sandbox: true }),
    ).rejects.toThrow(InternalServerErrorException);
    // The live ciphertext must be left exactly as it is.
    expect(prisma.payment_gateway_settings.updateMany).not.toHaveBeenCalled();
    expect(prisma.payment_gateway_settings.create).not.toHaveBeenCalled();
  });

  it('getForCharge fails loudly rather than charging with an empty config', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: 'corrupt-ciphertext' },
      is_active: true,
    });
    enc.decrypt.mockImplementationOnce(() => {
      throw new Error('bad key');
    });
    await expect(service.getForCharge(U, 'stripe')).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('guards without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.get(U, 'mpesa')).toBeNull();
    await expect(service.upsert(U, 'mpesa', {})).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.configureGateway(U, 'g', {})).rejects.toThrow(
      ForbiddenException,
    );
  });
});
