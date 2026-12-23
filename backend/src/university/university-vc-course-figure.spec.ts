import { Test } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityController } from './university.controller';
import { UniversityService } from './university.service';

/*
 * FR-024 (features/feature-88-tertiary-registration.md): the institution course
 * figure reads published catalogue versions only, over the schools the caller's
 * role rows cover. The SQL itself is proved on the migration chain by
 * university-vc-course-figure.repo-contract.test.ts.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';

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

async function route(rows: Array<{ role: string; organization_id?: string }>) {
  const getVCStats = jest.fn().mockResolvedValue({});
  const open = { canActivate: () => true };
  const module = await Test.createTestingModule({
    controllers: [UniversityController],
    providers: [{ provide: UniversityService, useValue: { getVCStats } }],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(open)
    .overrideGuard(RolesGuard)
    .useValue(open)
    .compile();
  const controller = module.get(UniversityController);
  await Reflect.apply(controller.getVCStats, controller, [
    { user: { tenant_id: TENANT, sub: 'u1' }, authorizedRoleRows: rows },
  ]);
  return getVCStats;
}

describe('vice-chancellor course figure (FR-024)', () => {
  it('reports the published catalogue count, never the old course table', async () => {
    const { service, prisma } = await build(
      jest.fn().mockResolvedValue([{ courses: 7 }]),
    );

    await expect(service.getVCStats(TENANT, null)).resolves.toEqual({
      students: 1,
      staff: 2,
      faculties: 3,
      departments: 4,
      programs: 5,
      courses: 7,
    });
    expect(prisma.university_courses.count).not.toHaveBeenCalled();
  });

  it('binds the caller tenant and schools into the published read', async () => {
    const read = jest.fn().mockResolvedValue([{ courses: 0 }]);
    const { service } = await build(read);

    await service.getVCStats(TENANT, null);
    await service.getVCStats(TENANT, [SCHOOL]);

    expect(read.mock.calls.map((call) => call.slice(1))).toEqual([
      [TENANT, true, []],
      [TENANT, false, [SCHOOL]],
    ]);
  });

  it('passes an institution-wide role as every school', async () => {
    const getVCStats = await route([{ role: 'vice_chancellor' }]);

    expect(getVCStats).toHaveBeenCalledWith(TENANT, null);
  });

  it('passes a school-bound role as its own schools only', async () => {
    const getVCStats = await route([
      { role: 'vice_chancellor', organization_id: SCHOOL },
    ]);

    expect(getVCStats).toHaveBeenCalledWith(TENANT, [SCHOOL]);
  });

  it('refuses the request instead of showing zero when the published read fails', async () => {
    const { service } = await build(
      jest.fn().mockRejectedValue(new Error('catalogue read failed')),
    );

    await expect(service.getVCStats(TENANT, null)).rejects.toThrow(
      'catalogue read failed',
    );
  });
});
