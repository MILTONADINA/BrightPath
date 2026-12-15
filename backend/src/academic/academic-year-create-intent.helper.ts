import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import {
  academicIntentDigest,
  assertSameIntentDigest,
  fromDbDate,
  isUniqueViolation,
  toDbDate,
} from '../academic-versions/academic-version-common.helper';
import {
  AcademicYearCreateDto,
  AcademicYearCreateViewDto,
} from '../academic-versions/dto/academic-year-create.dto';
import { assertYearDatesValid } from './academic-year-write.helper';

const logger = new Logger('authz.grant.denied');

/** INV-TENANCY-098: the granted school must itself be the tenant root.
 * The root lock serializes intent replay and current-year changes in this route.
 * Both the year and its durable replay receipt commit in the same transaction.
 */
export async function createAcademicYearWithIntent(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: AcademicYearCreateDto,
): Promise<AcademicYearCreateViewDto> {
  const organizationId = await attendanceSchoolScope(
    prisma,
    actorId,
    tenantId,
    scope,
  );
  const start = toDbDate(dto.start_date);
  const end = toDbDate(dto.end_date);
  assertYearDatesValid(start, end);
  const digest = academicIntentDigest(dto);
  try {
    return await prisma.$transaction(async (tx) => {
      const roots = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM public.organizations
        WHERE tenant_id = ${tenantId}::uuid AND id = ${organizationId}::uuid
          AND parent_organization_id IS NULL AND type = 'school'
          AND is_active = true AND archived_at IS NULL
        FOR UPDATE`;
      if (roots.length !== 1) {
        logger.warn(
          'denied capability=BP-ACADEMIC-CALENDAR-001 reason=year-root-required',
        );
        throw new ConflictException({
          code: 'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED',
          message:
            'Academic year creation is supported only at a standalone tenant root school.',
        });
      }
      const key = {
        tenant_id: tenantId,
        organization_id: organizationId,
        operation: 'ACADEMIC_YEAR_CREATE',
        idempotency_key: dto.intent_id,
      };
      const previous = await tx.academic_effect_intents.findUnique({
        where: { tenant_id_organization_id_operation_idempotency_key: key },
        select: { effect_digest: true, response: true },
      });
      if (previous) {
        assertSameIntentDigest(previous.effect_digest, digest);
        return replayView(previous.response);
      }
      if (dto.is_current === true) {
        await tx.academic_years.updateMany({
          where: { tenant_id: tenantId, is_current: true },
          data: { is_current: false },
        });
      }
      const year = await tx.academic_years.create({
        data: {
          tenant_id: tenantId,
          name: dto.name,
          start_date: start,
          end_date: end,
          is_current: dto.is_current ?? false,
          status: 'active',
        },
        select: {
          id: true,
          name: true,
          start_date: true,
          end_date: true,
          is_current: true,
        },
      });
      const response = {
        ...year,
        start_date: fromDbDate(year.start_date),
        end_date: fromDbDate(year.end_date),
      };
      await tx.academic_effect_intents.create({
        data: { ...key, actor_id: actorId, effect_digest: digest, response },
      });
      return response;
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictException({
        code: 'ACADEMIC_YEAR_NAME_CONFLICT',
        message:
          'An academic year with this name or current-year selection already exists.',
      });
    }
    throw error;
  }
}

/** Validate the persisted projection instead of trusting JSON with a type cast. */
function replayView(value: Prisma.JsonValue): AcademicYearCreateViewDto {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.start_date !== 'string' ||
    typeof value.end_date !== 'string' ||
    typeof value.is_current !== 'boolean'
  ) {
    throw new Error('Invalid academic year intent response');
  }
  return {
    id: value.id,
    name: value.name,
    start_date: value.start_date,
    end_date: value.end_date,
    is_current: value.is_current,
  };
}
