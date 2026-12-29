import { Test } from '@nestjs/testing';
import { ProgramsService } from './programs.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/** INV-TENANCY-001: with no caller id there is no tenant scope to predicate. */
describe('ProgramsService without a caller id', () => {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    user_roles: { findMany: jest.fn() },
    organizations: { findMany: jest.fn() },
    programs: { create: jest.fn() },
    student_program_enrollments: { groupBy: jest.fn() },
  };
  const refusal = {
    name: 'BadRequestException',
    message: 'User not found or not associated with a tenant',
  };
  let service: ProgramsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        ProgramsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ProgramsService);
  });

  it('create refuses before any database call', async () => {
    await expect(
      Reflect.apply(service.create, service, [
        undefined,
        { program_name: 'BSc CS' },
      ]),
    ).rejects.toMatchObject(refusal);
    expectNoPrismaCall(prisma);
  });

  it('getEnrollmentCounts refuses before any database call', async () => {
    await expect(
      Reflect.apply(service.getEnrollmentCounts, service, []),
    ).rejects.toMatchObject(refusal);
    expectNoPrismaCall(prisma);
  });
});
