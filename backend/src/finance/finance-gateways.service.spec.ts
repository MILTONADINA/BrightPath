import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinanceGatewaysService } from './finance-gateways.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceGatewaysService', () => {
  let service: FinanceGatewaysService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    payment_gateways: { updateMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      payment_gateways: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceGatewaysService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceGatewaysService);
  });

  afterEach(() => jest.clearAllMocks());

  it('toggle flips is_active scoped to the caller tenant', async () => {
    const res = await service.toggle(U, 'g-1', false);
    expect(res).toEqual({ success: true });
    const call = prisma.payment_gateways.updateMany.mock.calls[0][0];
    expect(call.where).toEqual({ id: 'g-1', tenant_id: T });
    expect(call.data.is_active).toBe(false);
  });

  it('toggle 404s when the gateway is not in the tenant', async () => {
    prisma.payment_gateways.updateMany.mockResolvedValueOnce({ count: 0 });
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
