import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { assertLeafSchool } from '../auth/role-grants/role-grant-rules.helper';
import { assertCoversEveryTenantSchool } from './academic-year-tenant-authority.helper';
import type { AcademicCreateGradeLevelDto } from './dto/academic.dto';

export const GRADE_LEVEL_SHARED_REFUSAL =
  'A grade level without a school is shared by every school of the tenant; creating one needs the level capability at each of them.';

const SCHOOL_NOT_GRANTED =
  'The level capability is not granted at the named school.';

/**
 * BP-ACADEMIC-LEVEL-001 grade-level write admitted by the role-grant store.
 * A named school must be one of the caller's granted leaf schools (active,
 * unarchived, inside the session tenant); a NULL school is tenant-wide content,
 * so the granted schools must then cover every leaf school of the tenant. Only
 * the DTO's own fields are written, with the session tenant, never a body one.
 */
export async function createGrantedGradeLevel(
  prisma: Pick<PrismaService, 'organizations' | 'grade_levels'>,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  data: AcademicCreateGradeLevelDto,
) {
  const schoolId = data.organization_id ?? null;
  if (schoolId === null) {
    await assertCoversEveryTenantSchool(
      prisma,
      tenantId,
      scope,
      GRADE_LEVEL_SHARED_REFUSAL,
    );
  } else {
    if (!(scope?.organizationIds ?? []).includes(schoolId)) {
      throw new ForbiddenException({
        statusCode: 403,
        error: 'Forbidden',
        code: ErrorCode.OPERATION_NOT_PERMITTED,
        message: SCHOOL_NOT_GRANTED,
      });
    }
    await assertLeafSchool(prisma, tenantId, schoolId);
  }
  return prisma.grade_levels.create({
    data: {
      tenant_id: tenantId,
      organization_id: schoolId,
      name: data.name,
      code: data.code,
      level: data.level,
      education_level: data.education_level,
      ...(data.is_active !== undefined && { is_active: data.is_active }),
    },
  });
}
