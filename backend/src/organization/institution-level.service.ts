import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  type LeafContext,
  auditSetup,
} from './organization-institutions-scope.helper';
import type { SetInstitutionLevelDto } from './dto/institution-level.dto';

/**
 * Feature 30 FR-096: set the unset institution level of one school leaf.
 * PROVISIONAL default: a level is set once; changing a set level is refused,
 * so no stored classification is ever rewritten by this door.
 */
@Injectable()
export class InstitutionLevelService {
  constructor(private readonly prisma: PrismaService) {}

  async set(ctx: LeafContext, dto: SetInstitutionLevelDto) {
    const where = {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    };
    const level = dto.institution_level;
    const answer = {
      organization_id: ctx.organizationId,
      institution_level: level,
    };
    return this.prisma.$transaction(async (tx) => {
      // The null predicate makes a concurrent second writer lose.
      const written = await tx.schools.updateMany({
        where: { ...where, level: null },
        data: { level, updated_at: new Date() },
      });
      const school = await tx.schools.findFirst({
        where,
        select: { id: true, level: true },
      });
      if (!school) {
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'School not found',
        );
      }
      if (school.level !== level) {
        throw new DomainException(
          ErrorCode.RESOURCE_ALREADY_EXISTS,
          'This school already has a different institution level.',
          { institution_level: school.level },
        );
      }
      if (written.count > 0) {
        await auditSetup(
          tx,
          ctx,
          'institution.level.set',
          'school',
          school.id,
          { institution_level: level },
        );
      }
      return answer;
    });
  }
}
