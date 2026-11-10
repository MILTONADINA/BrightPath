import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { organizationRecordScopeWhere } from '../common/organization-scope.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { resolveLevelVersionInForce } from './academic-level-version.helper';
import {
  AcademicLevelActor,
  assertSchoolVisible,
  STRUCTURE_SELECT,
  summary,
  toRef,
  viewStructure,
} from './academic-level-structure-read.helper';
import {
  LevelStructureInForceQueryDto,
  LevelStructureListQueryDto,
} from './dto/level-structure.dto';
import { toIsoDateString } from './academic-version-intent.helper';

/**
 * Reads for versioned level structures (BP-ACADEMIC-LEVEL-001, US-24.1). Every
 * read is predicated on the tenant and on the school scope the actor holds.
 */
@Injectable()
export class AcademicLevelStructureQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AcademicLevelActor, query: LevelStructureListQueryDto) {
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const where = {
      tenant_id: actor.tenantId,
      ...organizationRecordScopeWhere(actor.scope),
    };
    const [rows, total] = await Promise.all([
      this.prisma.academic_level_structures.findMany({
        where: {
          ...where,
          ...(query.after ? { id: { gt: query.after } } : {}),
        },
        select: STRUCTURE_SELECT,
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      this.prisma.academic_level_structures.count({ where }),
    ]);
    return toIdCursorPage(rows.map(summary), limit, total);
  }

  async findOne(actor: AcademicLevelActor, id: string) {
    return viewStructure(this.prisma, actor, id);
  }

  /** The version in force for a school on a calendar date (historical labels). */
  async inForce(
    actor: AcademicLevelActor,
    query: LevelStructureInForceQueryDto,
  ) {
    await assertSchoolVisible(this.prisma, actor, query.organization_id);
    const versions = await this.prisma.academic_level_structures.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
      },
      select: STRUCTURE_SELECT,
      orderBy: { version: 'asc' },
    });
    const refs = versions.map((row, index) =>
      toRef(
        row,
        versions[index + 1]
          ? toIsoDateString(versions[index + 1].effective_from)
          : null,
      ),
    );
    const match = resolveLevelVersionInForce(
      refs,
      query.on,
      query.organization_id,
    );
    return viewStructure(this.prisma, actor, match.id);
  }
}
