import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import type { Prisma } from '@prisma/client';
import type {
  TvetInvalidationRequestDto,
  TvetRuleRequestDto,
} from '../dto/tvet-competency-approvals.dto';
import type {
  TvetAssessorQualificationRequestDto,
  TvetGovernedQueryDto,
  TvetGovernedReviewDto,
  TvetPlacementRecordRequestDto,
} from '../dto/tvet-governed-records.dto';
import type { AssessorQualificationChange } from './tvet-assessor-qualification.helper';
import { tvetCompetencyRequest } from './tvet-competency-controller.helper';
import type { TvetGovernedProducersService } from './tvet-governed-producers.service';
import { stripTvetDigest } from './tvet-competency-attempts.helper';
import type {
  ProducerFamily,
  ProducerSubmission,
} from './tvet-producer-submission.types';

type Family = ProducerFamily;

/** The author is the authenticated principal, never a body field. */
function decision(dto: Parameters<typeof decisionDates>[0], authorId: string) {
  return {
    intentId: dto.intent_id,
    authorId,
    reason: dto.reason,
    evidenceRef: dto.evidence_ref,
    ...decisionDates(dto),
  };
}

function decisionDates(dto: {
  intent_id: string;
  reason: string;
  evidence_ref: string;
  effective_from: string;
  effective_until?: string;
}) {
  return {
    effectiveFrom: new Date(dto.effective_from),
    effectiveUntil: dto.effective_until ? new Date(dto.effective_until) : null,
  };
}

async function submit(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  organizationId: string,
  build: (authorId: string) => ProducerSubmission,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  return stripTvetDigest(
    await service.submit(tenantId, organizationId, build(actor.userId), actor),
  );
}

export function submitQualificationRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetAssessorQualificationRequestDto,
) {
  return submit(service, req, dto.organization_id, (authorId) => {
    // Absent values stay absent: the stored shape refuses what is missing.
    const change =
      dto.action === 'withdraw'
        ? { action: 'withdraw', qualificationId: dto.qualification_id }
        : {
            action: 'grant',
            staffId: dto.staff_id,
            ruleVersionId: dto.rule_version_id ?? null,
            unitKey: dto.unit_key ?? null,
            external: dto.external,
          };
    return {
      family: 'competency_assessor_qualifications',
      input: {
        ...decision(dto, authorId),
        ...change,
      } as AssessorQualificationChange,
    };
  });
}

export function submitPlacementRecordRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetPlacementRecordRequestDto,
) {
  return submit(service, req, dto.organization_id, (authorId) => ({
    family: 'placement_records',
    input: {
      ...decision(dto, authorId),
      attachmentId: dto.attachment_id,
      partnerId: dto.partner_id,
      baseVersion: dto.base_version,
      withdrawn: dto.withdrawn,
    },
  }));
}

export function submitRuleRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetRuleRequestDto,
) {
  return submit(service, req, dto.organization_id, (authorId) => ({
    family: 'competency_rule_versions',
    input: {
      ...decision(dto, authorId),
      programmeId: dto.programme_id,
      ruleKey: dto.rule_key,
      baseVersion: dto.base_version,
      certificationRuleVersionId: dto.certification_rule_version_id,
      accreditorRef: dto.accreditor_ref,
      mappingEvidenceRef: dto.mapping_evidence_ref,
      definition: dto.definition as Prisma.InputJsonObject,
    },
  }));
}

export function submitInvalidationRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetInvalidationRequestDto,
) {
  return submit(service, req, dto.organization_id, (authorId) => ({
    family: 'competency_outcome_invalidations',
    input: {
      ...decision(dto, authorId),
      outcomeId: dto.outcome_id,
      expectedRuleVersionId: dto.expected_rule_version_id,
    },
  }));
}

export async function reviewGovernedRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  family: Family,
  submissionId: string,
  dto: TvetGovernedReviewDto,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  return stripTvetDigest(
    await service.review(
      tenantId,
      dto.organization_id,
      {
        intentId: dto.intent_id,
        submissionId,
        decision: dto.decision,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref,
      },
      actor,
      family,
    ),
  );
}

export async function listGovernedRequests(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  family: Family,
  query: TvetGovernedQueryDto,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  const page = await service.requests(
    tenantId,
    query.organization_id,
    family,
    { afterId: query.after_id, limit: query.limit, own: query.own === 'true' },
    actor,
  );
  return {
    data: page.data.map(stripTvetDigest),
    next_cursor: page.next_cursor,
    pagination: 'LIVE_KEYSET' as const,
  };
}
