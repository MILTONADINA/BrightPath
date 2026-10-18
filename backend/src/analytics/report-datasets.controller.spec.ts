import { ForbiddenException } from '@nestjs/common';
import { ReportDatasetsController } from './report-datasets.controller';
import {
  ATTENDANCE_REPORT_ROLES,
  CLASS_PERFORMANCE_REPORT_ROLES,
} from './report-dataset-access.helper';
import { ReportDatasetsService } from './report-datasets.service';

const TENANT = '00000000-0000-4000-8000-000000000001';
const req = {
  user: { sub: 'user-1', tenant_id: TENANT },
  authorizedRoleRows: [{ role: 'principal', organization_id: 'school-1' }],
};

describe('ReportDatasetsController', () => {
  const reports = {
    attendance: jest.fn().mockResolvedValue({ totalStudents: 1 }),
    classPerformance: jest.fn().mockResolvedValue({ totalStudents: 2 }),
  };
  const controller = new ReportDatasetsController(
    reports as unknown as ReportDatasetsService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('delegates attendance with the server-attached tenant/school scope', async () => {
    const query = {
      classSectionId: 'section-1',
      startDate: '2026-08-01',
      endDate: '2026-08-14',
    };
    await expect(controller.attendance(req as never, query)).resolves.toEqual({
      totalStudents: 1,
    });
    expect(reports.attendance).toHaveBeenCalledWith(
      {
        tenantId: TENANT,
        userId: 'user-1',
        authorizedRoleRows: req.authorizedRoleRows,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-1'],
        },
      },
      query,
    );
  });

  it('delegates class performance through the same scoped context', async () => {
    const query = { classSectionId: 'section-1', academicYearId: 'year-1' };
    await expect(
      controller.classPerformance(req as never, query),
    ).resolves.toEqual({ totalStudents: 2 });
    expect(reports.classPerformance).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, userId: 'user-1' }),
      query,
    );
  });

  it('fails closed when role-row scope was not attached by RolesGuard', () => {
    expect(() =>
      controller.attendance(
        { user: { sub: 'user-1', tenant_id: TENANT } } as never,
        {
          classSectionId: 'section-1',
          startDate: '2026-08-01',
          endDate: '2026-08-14',
        },
      ),
    ).toThrow(ForbiddenException);
    expect(reports.attendance).not.toHaveBeenCalled();
  });

  it('publishes exact role capabilities, never hierarchy widening', () => {
    expect(
      Reflect.getMetadata(
        'roles',
        ReportDatasetsController.prototype.attendance,
      ),
    ).toEqual(ATTENDANCE_REPORT_ROLES);
    expect(
      Reflect.getMetadata(
        'roles',
        ReportDatasetsController.prototype.classPerformance,
      ),
    ).toEqual(CLASS_PERFORMANCE_REPORT_ROLES);
  });
});
