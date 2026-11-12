import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RECRUITMENT_REFUSAL,
  requisitionMissingParts,
  reviewRemainsValid,
} from './recruitment-policy.helper';
import {
  contentOf,
  toDraft,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import { reloadScoped } from './recruitment-requisition-write.helper';

/**
 * BPA-RECRUITMENT requisition review reads (features/feature-32-recruitment.md
 * FR-007, FR-009). Read-only: the completeness checklist names every missing
 * part, and the review status says whether a review of an earlier revision is
 * still valid. Neither read changes the requisition or publishes it.
 */
@Injectable()
export class RecruitmentRequisitionReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async checklist(actor: RequisitionActor, id: string) {
    const row = await reloadScoped(this.prisma, actor, id);
    const missing = requisitionMissingParts(toDraft(contentOf(row)));
    return {
      requisition_id: row.id,
      revision: row.revision,
      status: row.status,
      missing,
      complete: missing.length === 0,
    };
  }

  async reviewStatus(
    actor: RequisitionActor,
    id: string,
    reviewedRevision: number,
  ) {
    const row = await reloadScoped(this.prisma, actor, id);
    const valid = reviewRemainsValid(reviewedRevision, row.revision);
    return {
      requisition_id: row.id,
      reviewed_revision: reviewedRevision,
      current_revision: row.revision,
      review_valid: valid,
      refusal: valid ? null : RECRUITMENT_REFUSAL.REQUISITION_STALE,
    };
  }
}
