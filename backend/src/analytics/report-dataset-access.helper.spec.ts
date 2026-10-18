import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import {
  ATTENDANCE_REPORT_ROLES,
  CLASS_PERFORMANCE_REPORT_ROLES,
  resolveAuthorizedReportSection,
} from './report-dataset-access.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';

function context(tenantWide = false): AnalyticsAccessContext {
  return {
    tenantId: TENANT,
    userId: 'user-1',
    authorizedRoleRows: [
      { role: 'principal', organization_id: tenantWide ? null : SCHOOL_A },
    ],
    organizationScope: {
      tenantWide,
      organizationIds: tenantWide ? [] : [SCHOOL_A],
    },
  };
}

describe('report dataset section authorization', () => {
  it('keeps capability sets explicit and excludes unrelated roles', () => {
    expect(ATTENDANCE_REPORT_ROLES).toContain('principal');
    expect(ATTENDANCE_REPORT_ROLES).not.toContain('teacher');
    expect(ATTENDANCE_REPORT_ROLES).not.toContain('finance');
    expect(CLASS_PERFORMANCE_REPORT_ROLES).toContain('hod');
    expect(CLASS_PERFORMANCE_REPORT_ROLES).toContain('exam_officer');
    expect(CLASS_PERFORMANCE_REPORT_ROLES).not.toContain('teacher');
  });

  it('returns a tenant-owned class section in the authorized school', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      class_id: 'class-1',
      program_id: null,
      classes: { tenant_id: TENANT, organization_id: SCHOOL_A },
      programs: null,
    });
    const result = await resolveAuthorizedReportSection(
      { class_sections: { findFirst } } as unknown as PrismaService,
      context(),
      'section-1',
    );

    expect(result).toEqual({ classId: 'class-1', organizationId: SCHOOL_A });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'section-1', tenant_id: TENANT },
      }),
    );
  });

  it('supports a tenant-owned program section for university/TVET reports', async () => {
    const result = await resolveAuthorizedReportSection(
      {
        class_sections: {
          findFirst: jest.fn().mockResolvedValue({
            class_id: null,
            program_id: 'program-1',
            classes: null,
            programs: { tenant_id: TENANT, organization_id: SCHOOL_A },
          }),
        },
      } as unknown as PrismaService,
      context(),
      'section-1',
    );
    expect(result).toEqual({ classId: null, organizationId: SCHOOL_A });
  });

  it('does not reveal a missing or cross-tenant section owner', async () => {
    const missing = {
      class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    await expect(
      resolveAuthorizedReportSection(missing, context(), 'section-1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const poisoned = {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          class_id: 'class-1',
          program_id: null,
          classes: { tenant_id: 'other-tenant', organization_id: SCHOOL_A },
          programs: null,
        }),
      },
    } as unknown as PrismaService;
    await expect(
      resolveAuthorizedReportSection(poisoned, context(true), 'section-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('fails closed on unresolved or contradictory dual ownership', async () => {
    for (const section of [
      { class_id: null, program_id: null, classes: null, programs: null },
      {
        class_id: 'class-1',
        program_id: 'program-1',
        classes: { tenant_id: TENANT, organization_id: SCHOOL_A },
        programs: { tenant_id: TENANT, organization_id: SCHOOL_B },
      },
    ]) {
      const prisma = {
        class_sections: { findFirst: jest.fn().mockResolvedValue(section) },
      } as unknown as PrismaService;
      await expect(
        resolveAuthorizedReportSection(prisma, context(true), 'section-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    }
  });

  it('rejects a school-A role before school-B report data is read', async () => {
    const prisma = {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          class_id: 'class-b',
          program_id: null,
          classes: { tenant_id: TENANT, organization_id: SCHOOL_B },
          programs: null,
        }),
      },
    } as unknown as PrismaService;
    await expect(
      resolveAuthorizedReportSection(prisma, context(), 'section-b'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
