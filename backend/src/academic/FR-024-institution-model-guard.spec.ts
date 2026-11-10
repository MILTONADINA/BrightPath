import { Test, TestingModule } from '@nestjs/testing';
import { UnprocessableEntityException } from '@nestjs/common';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { PrismaService } from '../prisma/prisma.service';

// Row FR-024 (BP-INSTITUTION-MODEL-SEMANTICS-001): a class membership is a
// school model. A tertiary or TVET organization gets an explicit unavailable
// outcome and no class placement row is written.
describe('FR-024 class membership institution model', () => {
  let service: AcademicEnrollmentCreateService;
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    enrollment_history: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((fn: any) => fn(prisma)),
  };
  const dto = { student_id: 's-1', class_id: 'c-1' };

  beforeEach(async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'registrar', organization_id: 'org-1' },
    ]);
    prisma.students.findFirst.mockResolvedValue({
      id: 's-1',
      organization_id: 'org-1',
    });
    prisma.classes.findFirst.mockResolvedValue({
      id: 'c-1',
      capacity: null,
      organization_id: 'org-1',
    });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicEnrollmentCreateService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AcademicEnrollmentCreateService);
  });

  afterEach(() => jest.clearAllMocks());

  it('places a learner in a class of a primary/secondary school', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ type: 'school' });
    prisma.enrollment_history.create.mockResolvedValue({ id: 'eh-1' });
    await expect(service.create('user-1', dto)).resolves.toEqual({
      id: 'eh-1',
    });
    expect(prisma.enrollment_history.create).toHaveBeenCalledTimes(1);
  });

  it.each(['university', 'college', 'polytechnic', 'tvet'])(
    'refuses a %s registration as a class membership with an explicit unavailable outcome',
    async (organizationType) => {
      prisma.organizations.findFirst.mockResolvedValue({
        type: organizationType,
      });
      await expect(service.create('user-1', dto)).rejects.toThrow(
        UnprocessableEntityException,
      );
      await expect(service.create('user-1', dto)).rejects.toThrow(
        'academic.institution_model_unavailable',
      );
      expect(prisma.enrollment_history.create).not.toHaveBeenCalled();
    },
  );

  it('scopes the institution lookup to the tenant and the class school', async () => {
    prisma.organizations.findFirst.mockResolvedValue({ type: 'school' });
    prisma.enrollment_history.create.mockResolvedValue({ id: 'eh-1' });
    await service.create('user-1', dto);
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: 'org-1',
      tenant_id: 't-1',
    });
  });
});
