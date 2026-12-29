import { Test } from '@nestjs/testing';
import { CoursesService } from './courses.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from './prisma-untouched.spec-helper';

/** INV-TENANCY-001: with no caller id there is no tenant scope to predicate. */
describe('CoursesService without a caller id', () => {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    programs: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findMany: jest.fn() },
    courses: { create: jest.fn() },
  };
  let service: CoursesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [CoursesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(CoursesService);
  });

  it('create refuses before any database call', async () => {
    await expect(
      Reflect.apply(service.create, service, [
        undefined,
        { course_code: 'CS101', course_name: 'Intro', program_id: 'prog-1' },
      ]),
    ).rejects.toMatchObject({
      name: 'ForbiddenException',
      message: 'User not found or not associated with a tenant',
    });
    expectNoPrismaCall(prisma);
  });
});
