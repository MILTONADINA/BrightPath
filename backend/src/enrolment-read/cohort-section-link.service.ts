import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';
import {
  SECTION_LINK_APPROVER_FAMILY,
  SectionLinkApprovers,
  notNamedApprover,
} from './section-link-approvers.port';
import { refused, sectionLinkPage } from './cohort-section-link-view.helper';
import {
  assertEnrolmentWriteAuthority,
  assertFactorStillHeld,
  provenRolledBack,
} from './section-link-authority.helper';
import {
  draftLink,
  publishLink,
  type LinkActor,
  type SectionLinkDraft,
} from './cohort-section-link-write.helper';

export type { SectionLinkDraft };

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

  async draft(actor: LinkActor, input: SectionLinkDraft) {
    return this.runDraft(actor, input).catch(provenRolledBack);
  }

  private async runDraft(actor: LinkActor, input: SectionLinkDraft) {
    const { tenantId, actorId } = actor;
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(scope, input.organizationId, 'the school');
    return withNaturalKeyLock(
      this.prisma,
      'cohort-section-link',
      [tenantId, input.cohortVersionId],
      async (tx) => {
        await assertEnrolmentWriteAuthority(
          tx,
          actor,
          input.organizationId,
          'the school',
        );
        return draftLink(tx, actor, input);
      },
    );
  }

  async publish(
    actor: LinkActor,
    input: { organizationId: string; linkId: string; intentId: string },
  ) {
    return this.runPublish(actor, input).catch(provenRolledBack);
  }

  private async runPublish(
    actor: LinkActor,
    input: { organizationId: string; linkId: string; intentId: string },
  ) {
    const { tenantId, actorId, sessionId } = actor;
    const school = {
      tenant_id: tenantId,
      organization_id: input.organizationId,
    };
    await this.requireNamed(input.organizationId, actorId);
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
        // Asked again in the writing transaction: a withdrawal in flight wins.
        await this.requireNamed(input.organizationId, actorId, tx);
        await assertFactorStillHeld(tx, actorId, sessionId);
        return publishLink(tx, actor, input, link);
      },
    );
  }

  /** One school's links, keyset-paged by id, for a drafter or the approver. */
  async list(
    tenantId: string,
    actorId: string,
    organizationId: string,
    query: { cursor?: string; limit?: number },
  ) {
    const named = await this.approvers.isNamedApprover(
      organizationId,
      SECTION_LINK_APPROVER_FAMILY,
      actorId,
    );
    if (!named) {
      const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
      assertScopeCoversOrganization(scope, organizationId, 'the school');
    }
    return sectionLinkPage(this.prisma, tenantId, organizationId, query);
  }

  private async requireNamed(
    organizationId: string,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const named = await this.approvers.isNamedApprover(
      organizationId,
      SECTION_LINK_APPROVER_FAMILY,
      actorId,
      tx,
    );
    if (!named) throw notNamedApprover();
  }
}
