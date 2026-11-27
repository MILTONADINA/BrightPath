import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { permittedPacketFields } from './recruitment-application-model.helper';
import { reloadApplication } from './recruitment-application-write.helper';
import { checksForDecision } from './recruitment-check-model.helper';
import { applicationEvidenceDigest } from './recruitment-decision-model.helper';
import { publishedPolicyOf } from './recruitment-policy-write.helper';
import { screenApplicationCompleteness } from './recruitment-policy.helper';
import {
  asStringArray,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

/**
 * BPA-RECRUITMENT application review reads (features/feature-32-recruitment.md
 * FR-011, FR-015). Read-only. The packet shows only permitted fields; the
 * completeness screen reports which declared minimum fields are missing and
 * nothing else: it never ranks, recommends, rejects or commits a decision.
 */
@Injectable()
export class RecruitmentApplicationReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async packet(actor: RequisitionActor, applicationId: string) {
    const application = await reloadApplication(
      this.prisma,
      actor,
      applicationId,
    );
    const requisition = await this.prisma.recruitment_requisitions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: application.organization_id,
        id: application.requisition_id,
      },
      select: { revision: true },
    });
    const evidence = await checksForDecision(
      this.prisma,
      actor.tenantId,
      application.organization_id,
      application.id,
    );
    return {
      application_id: application.id,
      status: application.status,
      version: application.version,
      requisition_id: application.requisition_id,
      requisition_revision: application.requisition_revision,
      criteria_revision: requisition?.revision ?? null,
      duplicate_review_flag: application.duplicate_review_flag,
      fields: permittedPacketFields(application.fields),
      // Only checks that may inform a decision appear; a disputed source is excluded (FR-006).
      checks: evidence.usable.map(({ id, kind }) => ({ id, kind })),
      excluded_check_count: evidence.excluded,
      evidence_digest: applicationEvidenceDigest(
        application,
        evidence.usable.map((check) => check.id),
      ),
    };
  }

  async completeness(actor: RequisitionActor, applicationId: string) {
    const application = await reloadApplication(
      this.prisma,
      actor,
      applicationId,
    );
    const policy = await publishedPolicyOf(
      this.prisma,
      actor.tenantId,
      application.organization_id,
    );
    if (!policy) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_POLICY_NOT_CONFIGURED,
        'No recruitment policy is published for this school',
      );
    }
    const required = asStringArray(policy.required_application_fields);
    const { missing } = screenApplicationCompleteness(
      required,
      permittedPacketFields(application.fields),
    );
    return {
      application_id: application.id,
      version: application.version,
      policy_version_no: policy.version_no,
      required_fields: required,
      missing,
      complete: missing.length === 0,
    };
  }
}
