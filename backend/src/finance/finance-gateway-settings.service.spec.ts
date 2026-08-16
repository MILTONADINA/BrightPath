import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import axios from 'axios';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';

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
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateway_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 's-1' }),
        update: jest.fn().mockResolvedValue({ id: 's-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      mpesa_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      payment_gateways: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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
    });
    // The decrypted secrets must NOT appear in the client-facing payload.
    const serialized = JSON.stringify(res);
    expect(serialized).not.toContain('cs');
    expect(serialized).not.toContain('pk');
    expect(res).not.toHaveProperty('consumer_secret');
    expect(res).not.toHaveProperty('passkey');
  });

  it('get echoes only the non-secret publishable_key (stripe) + is_configured', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: 'pk_live_1',
          secret_key: 'sk_live_secret',
        })}]`,
      },
      is_active: false,
    });
    const res = await service.get(U, 'stripe');
    expect(res).toEqual({
      is_enabled: false,
      is_configured: true,
      publishable_key: 'pk_live_1',
    });
    expect(JSON.stringify(res)).not.toContain('sk_live_secret');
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
      passkey: 'pk',
      business_shortcode: '174379',
      is_enabled: true,
      is_sandbox: true,
    });
  });

  it('getForCharge returns the stripe secret_key (not just the publishable key)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({
          publishable_key: 'pubk',
          secret_key: 'sk',
        })}]`,
      },
      is_active: true,
    });
    const charge = await service.getForCharge(U, 'stripe');
    expect(charge).toMatchObject({
      secret_key: 'sk',
      is_enabled: true,
    });
    // mpesa-only flag must NOT be added for stripe.
    expect(charge).not.toHaveProperty('is_sandbox');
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
      is_enabled: true,
      is_sandbox: false,
    });
    expect(enc.encrypt).toHaveBeenCalledWith(
      JSON.stringify({ consumer_key: 'ck', consumer_secret: 'cs' }),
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
          updated_at: new Date('2026-08-17T00:00:00Z'),
        },
      }),
    );
  });

  it('upsert PRESERVES stored secrets when omitted (toggle-enable does not wipe)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'cs',
          passkey: 'pk',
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
      }),
    );
  });

  it('upsert overwrites only the re-entered secret, preserving the rest', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-9',
      settings: {
        _enc: `ENC[${JSON.stringify({
          consumer_key: 'ck',
          consumer_secret: 'old',
          passkey: 'pk',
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
      }),
    );
  });

  it('test returns not-configured when no settings', async () => {
    expect(await service.test(U, 'mpesa')).toEqual({
      success: false,
      message: 'Gateway not configured',
    });
  });

  it('test succeeds on a 200 from the gateway (stripe)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: `ENC[${JSON.stringify({ secret_key: 'sk' })}]` },
      is_active: true,
    });
    mockedAxios.get.mockResolvedValueOnce({ data: {} } as any);
    expect(await service.test(U, 'stripe')).toEqual({
      success: true,
      message: 'Connection successful',
    });
    expect(mockedAxios.get).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/balance',
      expect.objectContaining({ headers: { Authorization: 'Bearer sk' } }),
    );
  });

  it('test fails gracefully on a gateway error (mpesa)', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: {
        _enc: `ENC[${JSON.stringify({ consumer_key: 'ck', consumer_secret: 'cs' })}]`,
      },
      is_active: true,
      test_mode: true,
    });
    mockedAxios.get.mockRejectedValueOnce({
      response: { data: { errorMessage: 'Invalid credentials' } },
    });
    expect(await service.test(U, 'mpesa')).toEqual({
      success: false,
      message: 'Invalid credentials',
    });
  });

  it('configureGateway encrypts config + 404s when absent', async () => {
    await service.configureGateway(U, 'g-1', { apiKey: 'x' });
    expect(
      prisma.payment_gateways.updateMany.mock.calls[0][0].data.config_encrypted,
    ).toContain('ENC[');
    prisma.payment_gateways.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.configureGateway(U, 'g-x', {})).rejects.toThrow(
      NotFoundException,
    );
  });

  it.each(['mpesa', 'stripe', 'airtel', 'mtn'])(
    'makes legacy %s toggle/config authoritative for live charge reads',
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
        api_key: 'rotated-key-W007',
        is_enabled: false,
      });
      expect(charge?.api_key).not.toBe('stale-key-W007');
    },
  );

  it('returns 409 when a concurrent save changed the credential version', async () => {
    const version = new Date('2026-08-17T00:00:00Z');
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      id: 's-concurrent-W007',
      settings: {
        _enc: `ENC[${JSON.stringify({ secret_key: 'old-secret-W007' })}]`,
      },
      updated_at: version,
    });
    prisma.payment_gateway_settings.updateMany.mockResolvedValueOnce({
      count: 0,
    });

    await expect(
      service.upsert(U, 'stripe', {
        publishable_key: 'new-public-W007',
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
