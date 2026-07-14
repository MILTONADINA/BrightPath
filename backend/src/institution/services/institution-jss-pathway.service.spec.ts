import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { InstitutionJssPathwayService } from './institution-jss-pathway.service';
import { PrismaService } from '../../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('InstitutionJssPathwayService', () => {
  let service: InstitutionJssPathwayService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstitutionJssPathwayService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(InstitutionJssPathwayService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns null without a tenant (no student lookup)', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.studentPathway(U, 'stu-1')).toBeNull();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('verifies the student is in-tenant then returns null', async () => {
    expect(await service.studentPathway(U, 'stu-1')).toBeNull();
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: T, deleted_at: null },
      select: { id: true },
    });
  });

  it('404s when the student is not in the caller tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(service.studentPathway(U, 'stu-x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
