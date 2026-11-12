/**
 * Feature 91 (FR-012, FR-013, US-91.7): award eligibility and human award
 * decisions. Eligibility is a read that never issues anything; a decision is
 * recorded only by an explicit human action with the rule version, reason,
 * base decision and a reused intent_id (also sent as Idempotency-Key).
 * Certificate/document issuance is a separate governed transition and has no
 * call here. Online-only.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
      const res = await backendApi.get(`/tvet/students/${scope.studentId}/awards/eligibility`, {
        params: { organization_id: scope.organizationId, program_id: scope.programId },
      });
      return unwrapCompetency<CompetencyAwardEligibility>(res.data);
    },
  });
}

/**
 * Proposed read (wiring.md): GET /tvet/students/:studentId/awards/decisions,
 * newest first, at most 100. The newest row is the base for the next decision.
 */
export function useCompetencyAwardDecisions(scope: CompetencyAwardScope) {
  return useQuery({
    queryKey: COMPETENCY_AWARD_KEYS.decisions(scope),
    enabled: ready(scope),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get(`/tvet/students/${scope.studentId}/awards/decisions`, {
        params: { organization_id: scope.organizationId, program_id: scope.programId, limit: 100 },
      });
      return unwrapCompetency<Paged<CompetencyAwardDecision>>(res.data);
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
        `/tvet/students/${input.studentId}/awards/decisions`,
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
