import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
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
      },
      payment_gateways: {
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

  it('get decrypts settings + merges is_enabled/is_sandbox', async () => {
    prisma.payment_gateway_settings.findFirst.mockResolvedValueOnce({
      settings: { _enc: `ENC[${JSON.stringify({ consumer_key: 'ck' })}]` },
      is_active: true,
      test_mode: true,
    });
    const res = await service.get(U, 'mpesa');
    expect(res).toEqual({
      consumer_key: 'ck',
      is_enabled: true,
      is_sandbox: true,
    });
  });

  it('get returns null when unset', async () => {
    expect(await service.get(U, 'stripe')).toBeNull();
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
    });
    await service.upsert(U, 'stripe', { secret_key: 'sk', is_enabled: false });
    expect(prisma.payment_gateway_settings.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 's-9' } }),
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
