import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingCustomerOrgsService', () => {
  let service: BillingCustomerOrgsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    owner_customer_organizations: { create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      owner_customer_organizations: {
        create: jest.fn().mockResolvedValue({ id: 'o-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingCustomerOrgsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingCustomerOrgsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates with tenant_id from the JWT and a currency default', async () => {
    await service.create(U, { name: 'Acme', billing_contact_email: 'b@x.com' });
    const data =
      prisma.owner_customer_organizations.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe(T);
    expect(data.name).toBe('Acme');
    expect(data.currency).toBe('KES');
    expect(data.is_active).toBe(true);
  });

  it('honours an explicit currency', async () => {
    await service.create(U, { name: 'Naija', currency: 'NGN' });
    expect(
      prisma.owner_customer_organizations.create.mock.calls[0][0].data.currency,
    ).toBe('NGN');
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.create(U, { name: 'X' })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
