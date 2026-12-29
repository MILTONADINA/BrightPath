import { Test } from '@nestjs/testing';
import { TermsService } from './terms.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/** INV-TENANCY-001: with no caller id there is no tenant scope to predicate. */
describe('TermsService without a caller id', () => {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    terms: { findMany: jest.fn(), count: jest.fn() },
  };
  let service: TermsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [TermsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(TermsService);
  });

  it('findAll refuses before any database call', async () => {
    await expect(
      Reflect.apply(service.findAll, service, []),
    ).rejects.toMatchObject({
      name: 'BadRequestException',
      message: 'User not found or not associated with a tenant',
    });
    expectNoPrismaCall(prisma);
  });
});
