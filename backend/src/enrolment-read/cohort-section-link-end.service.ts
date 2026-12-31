import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  SECTION_LINK_APPROVER_FAMILY,
  SectionLinkApprovers,
} from './section-link-approvers.port';
import { LINK_VIEW, refused } from './cohort-section-link-view.helper';

/**
 * Feature 96 FR-013.c: the school-named approver ends a published link and the
 * link records who, when and why. The history stays; an ended link places nobody.
 */
@Injectable()
export class CohortSectionLinkEndService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: SectionLinkApprovers,
  ) {}

  async end(
    tenantId: string,
    actorId: string,
    input: { organizationId: string; linkId: string; reason: string },
  ) {
    const school = {
      tenant_id: tenantId,
      organization_id: input.organizationId,
    };
    const named = () =>
      this.approvers.isNamedApprover(
        input.organizationId,
        SECTION_LINK_APPROVER_FAMILY,
        actorId,
      );
    if (!(await named())) throw this.notNamed();
    const link = await this.prisma.cohort_section_link_versions.findFirst({
      where: { ...school, id: input.linkId },
      select: { id: true, cohort_version_id: true },
    });
    if (!link) throw new NotFoundException('Section link not found');
    return withNaturalKeyLock(
      this.prisma,
      'cohort-section-link',
      [tenantId, link.cohort_version_id],
      async (tx) => {
        // Asked again in the writing transaction: a withdrawal in flight wins.
        const still = await this.approvers.isNamedApprover(
          input.organizationId,
          SECTION_LINK_APPROVER_FAMILY,
          actorId,
          tx,
        );
        if (!still) throw this.notNamed();
        const { count } = await tx.cohort_section_link_versions.updateMany({
          where: { ...school, id: link.id, status: 'published' },
          data: {
            status: 'superseded',
            ended_by: actorId,
            ended_at: new Date(),
            end_reason: input.reason.trim(),
          },
        });
        if (count !== 1) {
          throw refused(
            'ENROLMENT_SECTION_LINK_NOT_PUBLISHED',
            'Only a published link can be ended',
          );
        }
        return tx.cohort_section_link_versions.findFirstOrThrow({
          where: { ...school, id: link.id },
          select: LINK_VIEW,
        });
      },
    );
  }

  private notNamed(): ForbiddenException {
    return new ForbiddenException({
      code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED',
      message: 'The school has not named you to approve this link',
    });
  }
}
