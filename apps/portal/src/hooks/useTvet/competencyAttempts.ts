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
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import {
  idempotencyHeaders,
  unwrapCompetency,
  type CompetencyAccommodation,
  type CompetencyAttempt,
  type CompetencyComponentOutcome,
  type CompetencyRuleVersionView,
  type CompetencyUnitVersionView,
  type Paged,
} from '@/pages/tvet/competency-attempts/competency-contract';

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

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
      const res = await backendApi.get(at('TvetCompetencyUnitsController_listVersions'), {
        params: { organization_id: organizationId, page: 1, limit: 100 },
      });
      return unwrapCompetency<Paged<CompetencyUnitVersionView>>(res.data);
    },
  });
}

/**
 * No operation publishes this read, so nothing is requested. The error carries
 * the "not found" status the screens already classify as an unavailable read
 * (competencyReadUnavailable), which keeps dependent entry disabled.
 */
function readNotAvailable(what: string): Error {
  return Object.assign(new Error(`${what} is not available. No published operation reads it.`), {
    response: { status: 404 },
  });
}

/** FR-017: the rule read is unpublished; no vocabulary or component list is invented. */
export function useCompetencyRuleVersion(organizationId: string | null, ruleVersionId: string | null) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.rule(organizationId, ruleVersionId),
    enabled: Boolean(organizationId && ruleVersionId),
    retry: false,
    queryFn: async (): Promise<CompetencyRuleVersionView> => {
      throw readNotAvailable('The competency rule version');
    },
  });
}

/** A5: history disclosure is not available until its reader contract is approved. */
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
    queryFn: async (): Promise<Paged<CompetencyAttempt>> => {
      throw new Error('Competency attempt history is not available. Its authorized reader contract has not been approved.');
    },
  });
}

/** FR-017: approval records have no published read; only this session's are shown. */
export function useCompetencyAccommodations(
  organizationId: string | null,
  studentId: string,
  unitVersionId: string,
) {
  return useQuery({
    queryKey: COMPETENCY_ATTEMPT_KEYS.accommodations(organizationId, studentId, unitVersionId),
    enabled: Boolean(organizationId && studentId && unitVersionId),
    retry: false,
    queryFn: async (): Promise<Paged<CompetencyAccommodation>> => {
      throw readNotAvailable('The list of approved accommodations');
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
        at('TvetCompetencyAttemptsController_openAttempt', input.studentId, encodeURIComponent(input.unitKey)),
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
        at('TvetCompetencyAttemptsController_recordOutcome', input.attemptId),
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
      const res = await backendApi.post(at('TvetCompetencyAttemptsController_approveAccommodation'), body, idempotencyHeaders(input.intentId));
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
