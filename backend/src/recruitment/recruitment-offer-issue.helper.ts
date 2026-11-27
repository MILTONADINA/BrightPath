import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { APPLICATION_STATUS } from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import {
  nextOfferVersion,
  type OfferRow,
} from './recruitment-offer-model.helper';
import {
  auditOfferRow,
  requirePublishedRequisition,
} from './recruitment-offer-state.helper';
import type { IssueRecruitmentOfferDto } from './recruitment-offer.dto';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * Writes one new offer version for an application (FR-003). The application must
 * be in the actor's school, not withdrawn, and made against the published
 * requisition. The first offer is version 1; a new offer after a withdrawal is
 * the next version and supersedes the withdrawn one, which is retained. A live
 * or rejected offer admits no new offer. The caller records the intent row.
 */
export async function writeIssuedOffer(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  actor: RequisitionActor,
  dto: Omit<IssueRecruitmentOfferDto, 'intent_id'>,
  termsDigest: string,
): Promise<OfferRow> {
  const requisition = await requirePublishedRequisition(
    tx,
    actor,
    dto.requisition_id,
  );
  const application = await reloadApplication(tx, actor, dto.application_id);
  if (application.status === APPLICATION_STATUS.WITHDRAWN) {
    throw recruitmentRefusal({
      ok: false,
      reason: RECRUITMENT_REFUSAL.APPLICATION_WITHDRAWN,
    });
  }
  if (application.requisition_id !== dto.requisition_id) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_OFFER_APPLICATION_MISMATCH,
      'The application was not made against this requisition',
    );
  }
  const latest = await tx.recruitment_offers.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: requisition.organization_id,
      application_id: application.id,
    },
    orderBy: { version_no: 'desc' },
  });
  const version = nextOfferVersion(latest);
  if (!version) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
      'This application already has a live or rejected offer; only a withdrawn offer can be re-offered',
    );
  }
  const created = await tx.recruitment_offers.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: requisition.organization_id,
      requisition_id: dto.requisition_id,
      application_id: application.id,
      version_no: version.versionNo,
      supersedes_offer_id: version.supersedesOfferId,
      compensation_min: dto.compensation_min,
      compensation_max: dto.compensation_max,
      currency: dto.currency,
      start_date: new Date(dto.start_date),
      terms_ref: dto.terms_ref,
      terms_digest: termsDigest,
      issued_by_user_id: actor.userId,
    },
  });
  await auditOfferRow(
    audit,
    tx,
    actor,
    'recruitment_offer',
    'CREATE',
    created.id,
  );
  return created;
}
