import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  SECTION_LINK_APPROVER_FAMILY,
  SectionLinkApprovers,
  notNamedApprover,
} from './section-link-approvers.port';
import {
  assertFactorStillHeld,
  provenRolledBack,
} from './section-link-authority.helper';
import { linkOfIntent, recordIntent } from './section-link-intent.helper';
import type { LinkActor } from './cohort-section-link-write.helper';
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
    actor: LinkActor,
    input: {
      organizationId: string;
      linkId: string;
      reason: string;
      intentId: string;
    },
  ) {
    return this.runEnd(actor, input).catch(provenRolledBack);
  }

  private async runEnd(
    actor: LinkActor,
    input: {
      organizationId: string;
      linkId: string;
      reason: string;
      intentId: string;
    },
  ) {
    const { tenantId, actorId, sessionId } = actor;
    const school = {
      tenant_id: tenantId,
      organization_id: input.organizationId,
    };
    const reason = input.reason.trim();
    const intent = {
      ...school,
      intent_id: input.intentId,
      act: 'end' as const,
      actor_id: actorId,
      content: { link_id: input.linkId, reason },
    };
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
        if (!still) throw notNamedApprover();
        await assertFactorStillHeld(tx, actorId, sessionId);
        const answer = () =>
          tx.cohort_section_link_versions.findFirstOrThrow({
            where: { ...school, id: link.id },
            select: LINK_VIEW,
          });
        if (await linkOfIntent(tx, intent)) return answer();
        const { count } = await tx.cohort_section_link_versions.updateMany({
          where: { ...school, id: link.id, status: 'published' },
          data: {
            status: 'superseded',
            ended_by: actorId,
            ended_at: new Date(),
            end_reason: reason,
          },
        });
        if (count !== 1) {
          throw refused(
            'ENROLMENT_SECTION_LINK_NOT_PUBLISHED',
            'Only a published link can be ended',
          );
        }
        await recordIntent(tx, intent, link.id);
        return answer();
      },
    );
  }
}
