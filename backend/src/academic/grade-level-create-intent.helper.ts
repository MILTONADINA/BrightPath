import {
  ConflictException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import {
  academicIntentDigest,
  assertSameIntentDigest,
  isUniqueViolation,
} from '../academic-versions/academic-version-common.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { GradeLevelSetupCreateDto } from './dto/grade-level-setup.dto';

const OPERATION = 'GRADE_LEVEL_CREATE';

/**
 * INV-AUTHZ-615: the school's grant lock, then the live grant, then the stored
 * intent, then the row and its intent, in one transaction. A repeat passes the
 * same lock and the same grant read before it sees the stored answer.
 */
export async function createGradeLevelOnGrant(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  dto: GradeLevelSetupCreateDto,
): Promise<Prisma.JsonObject> {
  const { intent_id, organization_id, name, code, level, education_level } =
    dto;
  const digest = academicIntentDigest(dto);
  try {
    return await prisma.$transaction(async (tx) => {
      await lockSchoolGrants(tx, tenantId, organization_id);
      const grants = await schoolCapabilityGrants(tx, {
        tenantId,
        principalId: actorId,
        capabilities: ['BP-ACADEMIC-LEVEL-001'],
      });
      if (!grants.some((g) => g.organizationId === organization_id)) {
        throw new ForbiddenException(
          'The capability for this operation is not granted.',
        );
      }
      // Any school: one intent names one change.
      const previous = await tx.academic_effect_intents.findFirst({
        where: {
          tenant_id: tenantId,
          operation: OPERATION,
          idempotency_key: intent_id,
        },
        select: { actor_id: true, effect_digest: true, response: true },
      });
      if (previous) {
        assertSameIntentDigest(
          previous.actor_id === actorId ? previous.effect_digest : null,
          digest,
        );
        return previous.response as Prisma.JsonObject;
      }
      const row = await tx.grade_levels.create({
        data: {
          tenant_id: tenantId,
          organization_id,
          name,
          code,
          level,
          education_level,
        },
      });
      const response = JSON.parse(JSON.stringify(row)) as Prisma.JsonObject;
      await tx.academic_effect_intents.create({
        data: {
          tenant_id: tenantId,
          organization_id,
          operation: OPERATION,
          idempotency_key: intent_id,
          actor_id: actorId,
          effect_digest: digest,
          response,
        },
      });
      return response;
    });
  } catch (error) {
    throw withNoEffect(
      isUniqueViolation(error)
        ? new ConflictException({
            code: 'GRADE_LEVEL_CODE_CONFLICT',
            message: 'This school already has a grade level with this code.',
          })
        : error,
    );
  }
}

/** A refusal or a database constraint rolled the transaction back. */
function withNoEffect(error: unknown): unknown {
  if (
    error instanceof HttpException ||
    error instanceof Prisma.PrismaClientKnownRequestError
  )
    Object.assign(error, { provenNoEffect: true });
  return error;
}
