import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsCompatController } from './academic-years-compat.controller';
import { AcademicYearsService } from './academic-years.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AcademicYearsCompatController', () => {
  let controller: AcademicYearsCompatController;

  const mockYearsService = { create: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicYearsCompatController],
      providers: [
        { provide: AcademicYearsService, useValue: mockYearsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AcademicYearsCompatController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('creates a year using the JWT tenant and defaulting status, ignoring body tenant/school', () => {
    mockYearsService.create.mockResolvedValue({ id: 'ay-1' });
    const req = {
      user: { tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    controller.create(
      {
        name: '2026/2027',
        start_date: '2026-01-15',
        end_date: '2026-12-10',
        is_current: true,
        tenant_id: 'evil-tenant',
        school_id: '11111111-1111-1111-1111-111111111111',
      },
      req,
    );

    expect(mockYearsService.create).toHaveBeenCalledWith({
      tenant_id: 'tenant-1',
      name: '2026/2027',
      start_date: '2026-01-15',
      end_date: '2026-12-10',
      is_current: true,
      status: 'active',
    });
  });

  it('defaults is_current to false and status to active when omitted', () => {
    mockYearsService.create.mockResolvedValue({ id: 'ay-2' });
    const req = {
      user: { tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    controller.create(
      { name: 'Y', start_date: '2026-01-01', end_date: '2026-12-31' },
      req,
    );

    expect(mockYearsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ is_current: false, status: 'active' }),
    );
  });

  it('rejects a principal whose route-authorizing row is school-scoped', () => {
    const req = {
      user: { tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
    } as any;

    expect(() =>
      controller.create(
        { name: 'Y', start_date: '2026-01-01', end_date: '2026-12-31' },
        req,
      ),
    ).toThrow('Tenant-wide authority is required');
    expect(mockYearsService.create).not.toHaveBeenCalled();
  });
});
