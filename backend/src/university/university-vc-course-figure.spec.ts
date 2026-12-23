import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';

/*
 * FR-024 (features/feature-88-tertiary-registration.md): the institution course
 * figure reads published catalogue versions only. The SQL itself is proved on
 * the migration chain by university-vc-course-figure.repo-contract.test.ts.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';

async function build(read: jest.Mock) {
  const counter = (value: number) => ({
    count: jest.fn().mockResolvedValue(value),
  });
  const prisma = {
    students: counter(1),
    staff: counter(2),
    faculties: counter(3),
    academic_departments: counter(4),
    academic_programs: counter(5),
    university_courses: counter(99),
    $queryRaw: read,
  };
  const module = await Test.createTestingModule({
    providers: [
      UniversityDashboardService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { service: module.get(UniversityDashboardService), prisma };
}

describe('vice-chancellor course figure (FR-024)', () => {
  it('reports the published catalogue count, never the old course table', async () => {
    const { service, prisma } = await build(
      jest.fn().mockResolvedValue([{ courses: 7 }]),
    );

    await expect(service.getVCStats(TENANT)).resolves.toEqual({
      students: 1,
      staff: 2,
      faculties: 3,
      departments: 4,
      programs: 5,
      courses: 7,
    });
    expect(prisma.university_courses.count).not.toHaveBeenCalled();
  });

  it('binds only the caller tenant into the published read', async () => {
    const read = jest.fn().mockResolvedValue([{ courses: 0 }]);
    const { service } = await build(read);

    await service.getVCStats(TENANT);

    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0].slice(1)).toEqual([TENANT]);
  });

  it('refuses the request instead of showing zero when the published read fails', async () => {
    const { service } = await build(
      jest.fn().mockRejectedValue(new Error('catalogue read failed')),
    );

    await expect(service.getVCStats(TENANT)).rejects.toThrow(
      'catalogue read failed',
    );
  });
});
