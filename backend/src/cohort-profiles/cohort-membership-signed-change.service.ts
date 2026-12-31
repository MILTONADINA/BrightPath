import { Injectable } from '@nestjs/common';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { COHORT_MEMBERSHIP_LIFECYCLE_MIGRATION } from './cohort-membership-lifecycle.service';
import { RosterCohortProfileLifecycleAuthority } from './cohort-membership-roster.authority';
import { newestMembershipDraft } from './cohort-membership-preflight.helper';
import { signedChangesFor } from './cohort-membership-signed-change.helper';
import {
  draftNotFound,
  requireReader,
} from './cohort-profile-lifecycle.helper';

/**
 * Feature 08 FR-013 AC5: the stored signed changes a draft may be published
 * with, so no receipt id is ever typed.
 */
@Injectable()
export class CohortMembershipSignedChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: RosterCohortProfileLifecycleAuthority,
  ) {}

  async forDraft(actorId: string, draftId: string, tenantId: string) {
    await requireReader(this.authority, 'release.cohort_membership', actorId);
    return requireAppliedSchema(
      'Cohort membership lifecycle',
      COHORT_MEMBERSHIP_LIFECYCLE_MIGRATION,
      async () => {
        const draft = await this.prisma.cohort_membership_drafts.findFirst({
          where: { id: draftId, tenant_id: tenantId },
          select: {
            id: true,
            tenant_id: true,
            cohort_key: true,
            status: true,
          },
        });
        if (!draft) throw draftNotFound();
        const target = this.authority.target();
        if (!target || !(await newestMembershipDraft(this.prisma, draft)))
          return { items: [] };
        const items = await signedChangesFor(
          this.prisma,
          target,
          { ...draft, draft_id: draft.id },
          new Date(),
        );
        return { items };
      },
    );
  }
}
