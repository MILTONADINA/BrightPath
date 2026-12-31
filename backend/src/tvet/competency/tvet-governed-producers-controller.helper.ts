import type { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import type {
  TvetCompetencyRuleRequestDto,
  TvetInvalidationReadQueryDto,
  TvetInvalidationReviewDto,
  TvetOutcomeInvalidationRequestDto,
  TvetRulePublicationQueryDto,
} from '../dto/tvet-governed-producers.dto';
import { tvetCompetencyRequest } from './tvet-competency-controller.helper';
import type { TvetGovernedProducersService } from './tvet-governed-producers.service';
import {
  governedDecision,
  submitGovernedRequest,
} from './tvet-governed-records-controller.helper';

export function submitRuleRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetCompetencyRuleRequestDto,
) {
  return submitGovernedRequest(
    service,
    req,
    dto.organization_id,
    (authorId) => ({
      family: 'competency_rule_versions',
      input: {
        ...governedDecision(dto, authorId),
        programmeId: dto.programme_id,
        ruleKey: dto.rule_key,
        baseVersion: dto.base_version,
        certificationRuleVersionId: dto.certification_rule_version_id,
        accreditorRef: dto.accreditor_ref,
        mappingEvidenceRef: dto.mapping_evidence_ref,
        definition: dto.definition as Prisma.InputJsonObject,
      },
    }),
  );
}

export function submitInvalidationRequest(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  dto: TvetOutcomeInvalidationRequestDto,
) {
  return submitGovernedRequest(
    service,
    req,
    dto.organization_id,
    (authorId) => ({
      family: 'competency_outcome_invalidations',
      input: {
        ...governedDecision(dto, authorId),
        outcomeId: dto.outcome_id,
        expectedRuleVersionId: dto.expected_rule_version_id,
      },
    }),
  );
}

export async function listRulePublications(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  query: TvetRulePublicationQueryDto,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  const page = await service.rules(
    tenantId,
    query.organization_id,
    {
      programmeId: query.programme_id,
      ruleKey: query.rule_key,
      beforeVersion: query.before_version,
      limit: query.limit,
    },
    actor,
  );
  return { ...page, pagination: 'LIVE_KEYSET' as const };
}

export function readInvalidation(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  invalidationId: string,
  query: TvetInvalidationReadQueryDto,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  return service.invalidation(
    tenantId,
    query.organization_id,
    invalidationId,
    actor,
    query.before_id,
  );
}

export function recordInvalidationFollowUp(
  service: TvetGovernedProducersService,
  req: AuthenticatedRequest,
  invalidationId: string,
  dto: TvetInvalidationReviewDto,
) {
  const { tenantId, actor } = tvetCompetencyRequest(req);
  return service.recordReview(
    tenantId,
    dto.organization_id,
    {
      intentId: dto.intent_id,
      invalidationId,
      reason: dto.reason,
      evidenceRef: dto.evidence_ref,
      followUpRef: dto.follow_up_ref,
    },
    actor,
  );
}
