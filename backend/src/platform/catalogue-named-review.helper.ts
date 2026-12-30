import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import {
  NAMED_APPROVER,
  type NamedApproverPort,
} from '../approver-grants/named-approver.service';
import type {
  PublicationFamily,
  PublicationReviewPort,
} from './catalogue-publication.types';

/** The school-named approver family that answers each school-scoped publication
 * family. A family with no entry refuses: lms_video_provider_profiles has none,
 * and an unrelated approver family is never borrowed for it. */
const SCHOOL_APPROVER_FAMILY: Partial<
  Record<PublicationFamily, ApproverFamily>
> = { identifier_mappings: 'exchange.external_identifiers' };

/** Request-scoped through NamedApproverService: the tenant comes from the
 * authenticated request, never from the publication source. The publication's
 * own transaction is passed on, so the approver lock holds until it commits.
 */
@Injectable()
export class NamedPublicationReview implements PublicationReviewPort<Prisma.TransactionClient> {
  constructor(
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
  ) {}

  /** No platform catalogue reviewer source exists: no store or grant names a
   * person as reviewer for a platform family. A role label is never one. */
  isPlatformReviewer(): Promise<boolean> {
    return Promise.resolve(false);
  }

  isNamedApprover(
    tx: Prisma.TransactionClient,
    schoolOrInstitutionId: string,
    family: PublicationFamily,
    personId: string,
  ): Promise<boolean> {
    const approverFamily = SCHOOL_APPROVER_FAMILY[family];
    if (!approverFamily) return Promise.resolve(false);
    return this.approvers.isNamedApprover(
      schoolOrInstitutionId,
      approverFamily,
      personId,
      tx,
    );
  }
}
