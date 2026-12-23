import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';
import {
  SECTION_LINK_APPROVER_FAMILY,
  SectionLinkApprovers,
} from './section-link-approvers.port';

export interface SectionLinkDraft {
  organizationId: string;
  cohortVersionId: string;
  classSectionId: string;
}

function refused(code: string, message: string) {
  return new ConflictException({ code, message });
}

/** The database owns the same-school, same-academic-year rule. */
function mapTargetError(error: unknown): unknown {
  return error instanceof Error &&
    error.message.includes('enrolment.section_link_target_invalid')
    ? refused(
        'ENROLMENT_SECTION_LINK_TARGET_INVALID',
        'The class section is not in this school and academic year',
      )
    : error;
}

/**
 * Feature 96 FR-013: the versioned cohort-to-section link. Drafted by a holder
 * of the enrolment capability, published by a different, school-named person.
 */
@Injectable()
export class CohortSectionLinkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: SectionLinkApprovers,
  ) {}

  async draft(tenantId: string, actorId: string, input: SectionLinkDraft) {
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(scope, input.organizationId, 'the school');
    const school = {
      tenant_id: tenantId,
      organization_id: input.organizationId,
    };
    return withNaturalKeyLock(
      this.prisma,
      'cohort-section-link',
      [tenantId, input.cohortVersionId],
      async (tx) => {
        const cohort = await tx.academic_cohort_versions.findFirst({
          where: { ...school, id: input.cohortVersionId },
          select: { id: true },
        });
        if (!cohort) throw new NotFoundException('Cohort version not found');
        const newest = await tx.cohort_section_link_versions.findFirst({
          where: { ...school, cohort_version_id: cohort.id },
          select: { version_no: true },
          orderBy: { version_no: 'desc' },
        });
        try {
          return await tx.cohort_section_link_versions.create({
            data: {
              ...school,
              cohort_version_id: cohort.id,
              class_section_id: input.classSectionId,
              version_no: (newest?.version_no ?? 0) + 1,
              status: 'draft',
              drafted_by: actorId,
            },
          });
        } catch (error) {
          throw mapTargetError(error);
        }
      },
    );
  }

  async publish(
    tenantId: string,
    actorId: string,
    input: { organizationId: string; linkId: string },
  ) {
    const school = {
      tenant_id: tenantId,
      organization_id: input.organizationId,
    };
    const named = await this.approvers.isNamedApprover(
      input.organizationId,
      SECTION_LINK_APPROVER_FAMILY,
      actorId,
    );
    if (!named) {
      throw new ForbiddenException({
        code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED',
        message: 'The school has not named you to approve this link',
      });
    }
    const link = await this.prisma.cohort_section_link_versions.findFirst({
      where: { ...school, id: input.linkId },
    });
    if (!link) throw new NotFoundException('Section link not found');
    if (link.drafted_by === actorId) {
      throw refused(
        'ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED',
        'A different person must publish the link',
      );
    }
    return withNaturalKeyLock(
      this.prisma,
      'cohort-section-link',
      [tenantId, link.cohort_version_id],
      async (tx) => {
        const draft = await tx.cohort_section_link_versions.findFirst({
          where: { ...school, id: link.id, status: 'draft' },
          select: { id: true },
        });
        if (!draft) {
          throw refused(
            'ENROLMENT_SECTION_LINK_NOT_DRAFT',
            'Only a draft link can be published',
          );
        }
        await tx.cohort_section_link_versions.updateMany({
          where: {
            ...school,
            cohort_version_id: link.cohort_version_id,
            status: 'published',
          },
          data: { status: 'superseded' },
        });
        try {
          return await tx.cohort_section_link_versions.update({
            where: { ...school, id: draft.id },
            data: {
              status: 'published',
              published_by: actorId,
              published_at: new Date(),
            },
          });
        } catch (error) {
          throw mapTargetError(error);
        }
      },
    );
  }
}
