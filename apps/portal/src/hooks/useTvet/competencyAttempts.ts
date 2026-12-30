/**
 * Feature 91 (FR-006, FR-007, FR-009, FR-010): competency attempts, immutable
 * component outcomes and approved accommodations.
 *
 * Every call goes through the NestJS backend (backendApi). Every mutation is
 * idempotent: the caller owns one intent_id per open form and reuses it on a
 * retry, and the same value travels as the Idempotency-Key header, so a lost
 * response never creates a second attempt, outcome or approval. Nothing here
 * sends or derives an overall result; the backend derives it (FR-008).
 * Online-only: nothing is queued for later replay (CLAUDE.md rule 6).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  idempotencyHeaders,
  unwrapCompetency,
  type CompetencyAccommodation,
  type CompetencyAttempt,
  type CompetencyComponentOutcome,
  type CompetencyRuleVersionView,
  type CompetencyUnitVersionView,
  type KeysetPage,
  type Paged,
} from '@/pages/tvet/competency-attempts/competency-contract';

export const COMPETENCY_ATTEMPT_KEYS = {
  unitVersions: (org: string | null) => ['tvet-competency', 'unit-versions', org] as const,
  rule: (org: string | null, rule: string | null) => ['tvet-competency', 'rule', org, rule] as const,
  attempts: (org: string | null, student: string, unitKey: string) =>
    ['tvet-competency', 'attempts', org, student, unitKey] as const,
  accommodations: (org: string | null, student: string, unitVersion: string) =>
    ['tvet-competency', 'accommodations', org, student, unitVersion] as const,
};

/** Existing route: GET /tvet/competency-unit-versions (paged, at most 100). */
export function useCompetencyUnitVersionOptions(organizationId: string | null) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.unitVersions(organizationId),
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const res = await backendApi.get('/tvet/competency-unit-versions', {
        params: { organization_id: organizationId, page: 1, limit: 100 },
      });
      return unwrapCompetency<Paged<CompetencyUnitVersionView>>(res.data);
    },
  });
}

/**
 * GET /tvet/competency-rule-versions/:ruleVersionId. While it is refused (no
 * stored grant, or not in the school's release) outcome entry stays disabled:
 * the portal never invents a vocabulary or a component list.
 */
export function useCompetencyRuleVersion(organizationId: string | null, ruleVersionId: string | null) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.rule(organizationId, ruleVersionId),
    enabled: Boolean(organizationId && ruleVersionId),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get(`/tvet/competency-rule-versions/${ruleVersionId}`, {
        params: { organization_id: organizationId },
      });
      return unwrapCompetency<CompetencyRuleVersionView>(res.data);
    },
  });
}

/** GET /tvet/students/:studentId/units/:unitKey/attempts, newest first. */
export function useCompetencyAttempts(
  organizationId: string | null,
  studentId: string,
  unitKey: string,
  unitVersionId: string,
) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.attempts(organizationId, studentId, unitKey),
    enabled: Boolean(organizationId && studentId && unitKey && unitVersionId),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get(
        `/tvet/students/${studentId}/units/${encodeURIComponent(unitKey)}/attempts`,
        { params: { organization_id: organizationId, unit_version_id: unitVersionId, limit: 100 } },
      );
      return unwrapCompetency<KeysetPage<CompetencyAttempt>>(res.data);
    },
  });
}

/** Proposed read (wiring.md): approval records for one learner and unit version. */
export function useCompetencyAccommodations(
  organizationId: string | null,
  studentId: string,
  unitVersionId: string,
) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.accommodations(organizationId, studentId, unitVersionId),
    enabled: Boolean(organizationId && studentId && unitVersionId),
    retry: false,
    queryFn: async () => {
      const res = await backendApi.get('/tvet/accommodations', {
        params: {
          organization_id: organizationId,
          student_id: studentId,
          unit_version_id: unitVersionId,
          limit: 100,
        },
      });
      return unwrapCompetency<Paged<CompetencyAccommodation>>(res.data);
    },
  });
}

export interface OpenAttemptInput {
  organizationId: string;
  studentId: string;
  unitKey: string;
  unitVersionId: string;
  intentId: string;
  safetyConfirmations: string[];
}

/** POST /tvet/students/:studentId/units/:unitKey/attempts. A replay returns the same attempt. */
export function useOpenCompetencyAttempt() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: OpenAttemptInput) => {
      const res = await backendApi.post(
        `/tvet/students/${input.studentId}/units/${encodeURIComponent(input.unitKey)}/attempts`,
        {
          organization_id: input.organizationId,
          unit_version_id: input.unitVersionId,
          intent_id: input.intentId,
          safety_confirmations: input.safetyConfirmations,
        },
        idempotencyHeaders(input.intentId),
      );
      return unwrapCompetency<CompetencyAttempt>(res.data);
    },
    onSuccess: (_attempt, input) => {
      void client.invalidateQueries({
        queryKey: COMPETENCY_ATTEMPT_KEYS.attempts(input.organizationId, input.studentId, input.unitKey),
      });
    },
  });
}

export interface RecordOutcomeInput {
  organizationId: string;
  attemptId: string;
  intentId: string;
  componentKey: string;
  value: string;
  evidenceForm: string;
  evidenceRefs: string[];
  accommodationId: string | null;
}

/**
 * POST /tvet/attempts/:attemptId/components. The body carries exactly the DTO
 * fields: no overall result and no assessor identity (the server uses the
 * caller). There is no edit or delete of an outcome.
 */
export function useRecordComponentOutcome() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: RecordOutcomeInput) => {
      const body: Record<string, unknown> = {
        organization_id: input.organizationId,
        intent_id: input.intentId,
        component_key: input.componentKey,
        value: input.value,
        evidence_form: input.evidenceForm,
        evidence_refs: input.evidenceRefs,
      };
      if (input.accommodationId) body.accommodation_id = input.accommodationId;
      const res = await backendApi.post(
        `/tvet/attempts/${input.attemptId}/components`,
        body,
        idempotencyHeaders(input.intentId),
      );
      return unwrapCompetency<CompetencyComponentOutcome>(res.data);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['tvet-competency', 'attempts'] });
      void client.invalidateQueries({ queryKey: ['tvet-competency', 'progress'] });
      void client.invalidateQueries({ queryKey: ['tvet-competency', 'eligibility'] });
    },
  });
}

export interface ApproveAccommodationInput {
  organizationId: string;
  intentId: string;
  studentId: string;
  unitVersionId: string;
  ruleVersionId: string;
  accommodationKey: string;
  approvalReference: string;
  withdrawn: boolean;
  supersedes: string | null;
}

/** POST /tvet/accommodations: one append-only approval (or withdrawal) record. */
export function useApproveCompetencyAccommodation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: ApproveAccommodationInput) => {
      const body: Record<string, unknown> = {
        organization_id: input.organizationId,
        intent_id: input.intentId,
        student_id: input.studentId,
        unit_version_id: input.unitVersionId,
        rule_version_id: input.ruleVersionId,
        accommodation_key: input.accommodationKey,
        approval_reference: input.approvalReference,
        withdrawn: input.withdrawn,
      };
      if (input.supersedes) body.supersedes = input.supersedes;
      const res = await backendApi.post('/tvet/accommodations', body, idempotencyHeaders(input.intentId));
      return unwrapCompetency<CompetencyAccommodation>(res.data);
    },
    onSuccess: (_row, input) => {
      void client.invalidateQueries({
        queryKey: COMPETENCY_ATTEMPT_KEYS.accommodations(
          input.organizationId,
          input.studentId,
          input.unitVersionId,
        ),
      });
    },
  });
}
