import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('BillingCustomerOrgsService', () => {
  let service: BillingCustomerOrgsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    owner_customer_organizations: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      owner_customer_organizations: {
        create: jest.fn().mockResolvedValue({ id: 'o-1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'o-1' }]),
        findFirst: jest.fn().mockResolvedValue({ id: 'o-1' }),
        update: jest.fn().mockResolvedValue({ id: 'o-1', name: 'Renamed' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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

  it('lists the same table create writes to, tenant-scoped from the JWT', async () => {
    const rows = await service.list(U);
    expect(rows).toEqual([{ id: 'o-1' }]);
    const arg = prisma.owner_customer_organizations.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({ tenant_id: T });
    expect(arg.take).toBe(100);
  });

  it('list throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.list(U)).rejects.toThrow(ForbiddenException);
  });

  it('uses the request tenant snapshot without re-reading a mutable profile', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce({ tenant_id: 'stale' });
    await service.list(U, T);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.owner_customer_organizations.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T });
  });

  it('updates only the supplied fields, tenant-scoped, bumping updated_at', async () => {
    await service.update(U, 'o-1', { name: 'Renamed' });
    // Asserts ownership before mutating (no cross-tenant IDOR).
    expect(
      prisma.owner_customer_organizations.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'o-1', tenant_id: T });
    const upd = prisma.owner_customer_organizations.update.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'o-1', tenant_id: T });
    expect(upd.data.name).toBe('Renamed');
    // Untouched fields are not in the data payload.
    expect('currency' in upd.data).toBe(false);
    expect('is_active' in upd.data).toBe(false);
    expect(upd.data.updated_at).toBeInstanceOf(Date);
  });

  it('coerces explicit null optionals through (clearing email/phone)', async () => {
    await service.update(U, 'o-1', {
      billing_contact_email: undefined,
      is_active: false,
    });
    const data =
      prisma.owner_customer_organizations.update.mock.calls[0][0].data;
    expect('billing_contact_email' in data).toBe(false);
    expect(data.is_active).toBe(false);
  });

  it('update throws NotFound for an org outside the caller tenant', async () => {
    prisma.owner_customer_organizations.findFirst.mockResolvedValueOnce(null);
    await expect(service.update(U, 'other', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.owner_customer_organizations.update).not.toHaveBeenCalled();
  });

  it('update throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.update(U, 'o-1', { name: 'X' })).rejects.toThrow(
      ForbiddenException,
    );
  });
});
