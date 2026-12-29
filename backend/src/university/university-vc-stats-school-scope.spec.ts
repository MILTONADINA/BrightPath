import { Test } from '@nestjs/testing';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityController } from './university.controller';
import { UniversityService } from './university.service';

/*
 * INV-TENANCY-013 on GET /university/vc/stats: the route takes the schools from
 * the role rows that authorised it, and a count that cannot be read refuses.
 * The predicates themselves are proved on the migration chain by
 * university-vc-stats-school-scope.repo-contract.test.ts.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';

const COUNTED = [
  'students',
  'staff',
  'faculties',
  'academic_departments',
  'academic_programs',
  // FR-024: the course figure is one read of the published catalogue.
  'published_courses',
] as const;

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

describe('vice-chancellor statistics school scope (INV-TENANCY-013)', () => {
  it('INV-TENANCY-013 passes a school-bound role as its own schools only', async () => {
    const getVCStats = await route([
      { role: 'vice_chancellor', organization_id: SCHOOL },
    ]);

    expect(getVCStats).toHaveBeenCalledWith(TENANT, [SCHOOL]);
  });

  it('INV-TENANCY-013 passes an institution-wide role as every school', async () => {
    const getVCStats = await route([{ role: 'vice_chancellor' }]);

    expect(getVCStats).toHaveBeenCalledWith(TENANT, null);
  });

  it.each(COUNTED)(
    'INV-TENANCY-013 refuses the request when the %s count cannot be read',
    async (failing) => {
      const read = (model: string, value: unknown) =>
        model === failing
          ? jest.fn().mockRejectedValue(new Error(`${model} unreadable`))
          : jest.fn().mockResolvedValue(value);
      const prisma = {
        ...Object.fromEntries(
          COUNTED.map((model) => [model, { count: read(model, 1) }]),
        ),
        $queryRaw: read('published_courses', [{ courses: 1 }]),
      };
      const module = await Test.createTestingModule({
        providers: [
          UniversityDashboardService,
          { provide: PrismaService, useValue: prisma },
        ],
      }).compile();
      const service = module.get(UniversityDashboardService);

      await expect(service.getVCStats(TENANT, [SCHOOL])).rejects.toThrow(
        `${failing} unreadable`,
      );
    },
  );
});
