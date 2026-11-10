import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import { mapUniqueViolation } from './academic-version-intent.helper';
import {
  AssignSubjectSchoolDto,
  SubjectQuarantineQueryDto,
} from './dto/subject-definition.dto';
import {
  assertSubjectCodeFree,
  assertSubjectSchoolVisible,
  SubjectActor,
} from './subject-definition-scope.helper';
import {
  quarantineSelect,
  SUBJECT_CODE_TAKEN,
  SUBJECT_SELECT,
  subjectView,
} from './subject-definition.helper';

/**
 * Quarantine queue for subjects with no resolvable school (FR-013). A quarantined
 * subject belongs to no school, so only tenant-wide authority reads or assigns it.
 */
@Injectable()
export class SubjectQuarantineService {
  constructor(private readonly prisma: PrismaService) {}

  async listQuarantined(actor: SubjectActor, query: SubjectQuarantineQueryDto) {
    assertTenantWideOrganizationScope(actor.scope);
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const where = { tenant_id: actor.tenantId, needs_school_assignment: true };
    const [rows, total] = await Promise.all([
      this.prisma.subjects.findMany({
        where: {
          ...where,
          ...(query.after ? { id: { gt: query.after } } : {}),
        },
        select: quarantineSelect,
        orderBy: { id: 'asc' },
        take: limit + 1,
      }),
      this.prisma.subjects.count({ where }),
    ]);
    return toIdCursorPage(rows, limit, total);
  }

  async assignSchool(
    actor: SubjectActor,
    id: string,
    dto: AssignSubjectSchoolDto,
  ) {
    assertTenantWideOrganizationScope(actor.scope);
    await assertSubjectSchoolVisible(this.prisma, actor, dto.organization_id);
    const quarantined = await this.prisma.subjects.findFirst({
      where: {
        id,
        tenant_id: actor.tenantId,
        needs_school_assignment: true,
        organization_id: null,
      },
      select: SUBJECT_SELECT,
    });
    if (!quarantined) throw new NotFoundException('Subject not found');
    await assertSubjectCodeFree(
      this.prisma,
      actor.tenantId,
      dto.organization_id,
      quarantined.code,
    );
    const assigned = await mapUniqueViolation(
      this.prisma.$transaction(async (tx) => {
        const flipped = await tx.subjects.updateMany({
          where: {
            id,
            tenant_id: actor.tenantId,
            needs_school_assignment: true,
            organization_id: null,
          },
          data: {
            organization_id: dto.organization_id,
            needs_school_assignment: false,
          },
        });
        if (flipped.count !== 1)
          throw new NotFoundException('Subject not found');
        await tx.audit_logs.create({
          data: {
            tenant_id: actor.tenantId,
            user_id: actor.actorUserId,
            action: 'academic.subject.school_assigned',
            resource_type: 'subject',
            resource_id: id,
            status: 'success',
            changes: { organization_id: dto.organization_id },
          },
        });
        return tx.subjects.findFirstOrThrow({
          where: { id },
          select: SUBJECT_SELECT,
        });
      }),
      SUBJECT_CODE_TAKEN,
    );
    return subjectView(assigned);
  }
}
