/**
 * Feature 91 (FR-012, FR-013, US-91.7): award eligibility and human award
 * decisions. Eligibility is a read that never issues anything; a decision is
 * recorded only by an explicit human action with the rule version, reason,
 * base decision and a reused intent_id (also sent as Idempotency-Key).
 * Certificate/document issuance is a separate governed transition and has no
 * call here. Online-only.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import {
  idempotencyHeaders,
  unwrapCompetency,
  type CompetencyAwardDecision,
  type CompetencyAwardDecisionKind,
  type CompetencyAwardEligibility,
  type Paged,
} from '@/pages/tvet/competency-attempts/competency-contract';

export interface CompetencyAwardScope {
  organizationId: string | null;
  studentId: string;
  programId: string;
}

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

const ready = (s: CompetencyAwardScope) => Boolean(s.organizationId && s.studentId && s.programId);

export const COMPETENCY_AWARD_KEYS = {
  eligibility: (s: CompetencyAwardScope) =>
    ['tvet-competency', 'eligibility', s.organizationId, s.studentId, s.programId] as const,
  decisions: (s: CompetencyAwardScope) =>
    ['tvet-competency', 'award-decisions', s.organizationId, s.studentId, s.programId] as const,
};

/** Existing route: GET /tvet/students/:studentId/awards/eligibility (read NONE; never issues). */
export function useCompetencyAwardEligibility(scope: CompetencyAwardScope) {
  return useQuery({
    queryKey: COMPETENCY_AWARD_KEYS.eligibility(scope),
    enabled: ready(scope),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get(at('TvetCompetencyAwardsController_getEligibility', scope.studentId), {
        params: { organization_id: scope.organizationId, program_id: scope.programId },
      });
      return unwrapCompetency<CompetencyAwardEligibility>(res.data);
    },
  });
}

/**
 * A5: decision-history disclosure is deferred. Eligibility is not a substitute
 * for history and an unavailable read must never supply an empty base decision.
 */
export function useCompetencyAwardDecisions(scope: CompetencyAwardScope) {
  return useQuery({
    queryKey: COMPETENCY_AWARD_KEYS.decisions(scope),
    enabled: ready(scope),
    retry: false,
    queryFn: async (): Promise<Paged<CompetencyAwardDecision>> => {
      throw new Error('Competency award decision history is not available. Its authorized reader contract has not been approved.');
    },
  });
}

export interface RecordAwardDecisionInput {
  organizationId: string;
  studentId: string;
  programId: string;
  ruleVersionId: string;
  decision: CompetencyAwardDecisionKind;
  reason: string;
  /** Latest decision id the authority saw, or null for the first decision. */
  baseDecisionId: string | null;
  intentId: string;
}

/**
 * POST /tvet/students/:studentId/awards/decisions. The evidence set is the
 * server's own evaluation under the rule version; the client cannot supply or
 * replace it. Correction and withdrawal append a superseding record.
 */
export function useRecordCompetencyAwardDecision() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: RecordAwardDecisionInput) => {
      const res = await backendApi.post(
        at('TvetCompetencyAwardsController_decide', input.studentId),
        {
          organization_id: input.organizationId,
          intent_id: input.intentId,
          program_id: input.programId,
          rule_version_id: input.ruleVersionId,
          decision: input.decision,
          reason: input.reason,
          base_decision_id: input.baseDecisionId,
        },
        idempotencyHeaders(input.intentId),
      );
      return unwrapCompetency<CompetencyAwardDecision>(res.data);
    },
    onSuccess: (_row, input) => {
      const scope = {
        organizationId: input.organizationId,
        studentId: input.studentId,
        programId: input.programId,
      };
      void client.invalidateQueries({ queryKey: COMPETENCY_AWARD_KEYS.decisions(scope) });
      void client.invalidateQueries({ queryKey: COMPETENCY_AWARD_KEYS.eligibility(scope) });
    },
  });
}
