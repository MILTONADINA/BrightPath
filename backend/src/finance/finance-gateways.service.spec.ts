import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceGatewaysService } from './finance-gateways.service';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewaysService', () => {
  let service: FinanceGatewaysService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    payment_gateways: { findFirst: jest.Mock };
    payment_gateway_settings: { findFirst: jest.Mock };
  };
  const settings = { upsertForTenant: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateways: {
        findFirst: jest.fn().mockResolvedValue({ provider: 'mpesa' }),
      },
      payment_gateway_settings: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceGatewaysService,
        { provide: PrismaService, useValue: prisma },
        { provide: FinanceGatewaySettingsService, useValue: settings },
      ],
    }).compile();
    service = module.get(FinanceGatewaysService);
  });

  afterEach(() => jest.clearAllMocks());

  it('toggle flips is_active scoped to the caller tenant', async () => {
    const res = await service.toggle(U, 'g-1', false);
    expect(res).toEqual({ success: true });
    expect(prisma.payment_gateways.findFirst).toHaveBeenCalledWith({
      where: { id: 'g-1', tenant_id: T },
      select: { provider: true },
    });
    expect(settings.upsertForTenant).toHaveBeenCalledWith(T, 'mpesa', {
      is_enabled: false,
    });
  });

  it('toggle 404s when the gateway is not in the tenant', async () => {
    prisma.payment_gateways.findFirst.mockResolvedValueOnce(null);
    await expect(service.toggle(U, 'g-x', true)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('toggle forbids a user with no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.toggle(U, 'g-1', true)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
