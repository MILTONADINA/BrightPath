import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import {
  NAMED_APPROVER,
  type NamedApproverPort,
} from '../approver-grants/named-approver.service';
import { lockPlatformGrants } from '../auth/role-grants/platform-grant-revoke.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import type {
  PublicationFamily,
  PublicationReviewPort,
} from './catalogue-publication.types';

/** The school-named approver family that answers each school-scoped publication
 * family. A family with no entry refuses, and an unrelated approver family is
 * never borrowed for it. */
const SCHOOL_APPROVER_FAMILY: Partial<
  Record<PublicationFamily, ApproverFamily>
> = {
  identifier_mappings: 'exchange.external_identifiers',
  lms_video_provider_profiles: 'lms.video_provider_evidence',
};

/** Platform families a live platform operator reviews (PROVISIONAL, feature 55
 * J138). The others have no reviewer and refuse everyone. */
const OPERATOR_REVIEWED: readonly PublicationFamily[] = [
  'provider_operation_contracts',
];

/** Request-scoped through NamedApproverService: the tenant comes from the
 * authenticated request, never from the publication source. The publication's
 * own transaction is passed on, so the approver lock holds until it commits.
 */
@Injectable()
export class NamedPublicationReview implements PublicationReviewPort<Prisma.TransactionClient> {
  constructor(
    @Inject(NAMED_APPROVER) private readonly approvers: NamedApproverPort,
  ) {}

  /** INV-AUTHZ-044: the live grant, never a role label. The grant lock is held
   * to commit, so a revocation in flight is seen or waits. */
  async isPlatformReviewer(
    tx: Prisma.TransactionClient,
    family: PublicationFamily,
    personId: string,
  ): Promise<boolean> {
    if (!OPERATOR_REVIEWED.includes(family)) return false;
    await lockPlatformGrants(tx);
    return holdsLivePlatformOperator(tx, personId, new Date());
  }

  isSchoolPublicationApprover(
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
