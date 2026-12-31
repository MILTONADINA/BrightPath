import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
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

/** feature 76 FR-014 (PROVISIONAL): platform operations own the event-type
 * catalogue. Every other platform family has no reviewer source. */
const PLATFORM_OPERATOR_FAMILIES: readonly PublicationFamily[] = [
  'webhook_event_types',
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

  /** A live stored PLATFORM `platform_operator` grant reviews the families
   * above. A role label is never one. */
  isPlatformReviewer(
    tx: Prisma.TransactionClient,
    family: PublicationFamily,
    personId: string,
  ): Promise<boolean> {
    if (!PLATFORM_OPERATOR_FAMILIES.includes(family))
      return Promise.resolve(false);
    return holdsLivePlatformOperator(tx, personId);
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
