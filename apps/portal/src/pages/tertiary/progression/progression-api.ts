/**
 * Feature 84 progression lane: staff read operations (backend NestJS only).
 * Types mirror backend/src/tertiary/dto/tertiary-progression-read.dto.ts until
 * the integrator regenerates the shared contract projection.
 */
import { backendApi } from '@/lib/api/backendApi';

export interface EvidenceSummary {
  calculation_version: string | null;
  calculated_value: string | null;
  source_ref: string | null;
}

export interface ProgressionDecision {
  id: string;
  learner_ref: string;
  kind: 'STANDING' | 'PROBATION' | 'DISCONTINUATION' | string;
  outcome_code: string;
  rule_version_id: string;
  rule_version_no: number | null;
  calculation_version: string;
  evidence_summary: EvidenceSummary;
  support_start: string | null;
  support_end: string | null;
  notice_ref: string;
  appeal_until: string;
  appeal_state: 'WINDOW_OPEN' | 'WINDOW_CLOSED' | string;
  version_no: number;
  supersedes_id: string | null;
  superseded_by_id: string | null;
  status: 'CURRENT' | 'SUPERSEDED' | string;
  decided_at: string;
}

export interface ProgressionDecisionPage {
  data: ProgressionDecision[];
  next_cursor: string | null;
  actions: { decide: boolean; discontinue: boolean };
}

export interface DeferralItem {
  id: string;
  learner_ref: string;
  kind: 'DEFERRAL' | 'REINSTATEMENT' | string;
  outcome: 'APPROVED' | 'REFUSED' | string;
  state: 'DEFERRED' | 'REINSTATED' | 'REFUSED' | 'REINSTATEMENT' | string;
  effective_from: string;
  effective_to: string | null;
  version_no: number;
  supersedes_id: string | null;
  superseded_by_id: string | null;
}

export interface DeferralPage {
  data: DeferralItem[];
  next_cursor: string | null;
  actions: { decide: boolean; read_reason: boolean };
}

export interface DeferralConsequences {
  deferral_id: string;
  consequences: Record<string, unknown>;
  revalidation: Record<string, unknown> | null;
}

export interface DeferralReason {
  deferral_id: string;
  reason_text: string;
  evidence_ref: string | null;
}

export interface DecisionFilters {
  learner_ref?: string;
  kind?: string;
  status?: string;
}

const PAGE_LIMIT = 25;

function compact(params: Record<string, string | number | undefined>) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== ''),
  );
}

export async function fetchProgressionDecisions(
  organizationId: string,
  filters: DecisionFilters,
  after?: string,
): Promise<ProgressionDecisionPage> {
  const { data } = await backendApi.get<ProgressionDecisionPage>(
    '/tertiary/progression-decisions',
    {
      params: compact({
        organization_id: organizationId,
        limit: PAGE_LIMIT,
        after,
        ...filters,
      }),
    },
  );
  return data;
}

export async function fetchDeferrals(
  organizationId: string,
  learnerRef: string | undefined,
  after?: string,
): Promise<DeferralPage> {
  const { data } = await backendApi.get<DeferralPage>('/tertiary/deferrals', {
    params: compact({
      organization_id: organizationId,
      limit: PAGE_LIMIT,
      after,
      learner_ref: learnerRef,
    }),
  });
  return data;
}

export async function fetchDeferralConsequences(
  organizationId: string,
  deferralId: string,
): Promise<DeferralConsequences> {
  const { data } = await backendApi.get<DeferralConsequences>(
    `/tertiary/deferrals/${encodeURIComponent(deferralId)}/consequences`,
    { params: { organization_id: organizationId } },
  );
  return data;
}

/** Protected reason: called only on explicit staff action; the backend audits the read. */
export async function fetchDeferralReason(
  organizationId: string,
  deferralId: string,
): Promise<DeferralReason> {
  const { data } = await backendApi.get<DeferralReason>(
    `/tertiary/deferrals/${encodeURIComponent(deferralId)}/reason`,
    { params: { organization_id: organizationId } },
  );
  return data;
}

export type LoadFailure = 'denied' | 'error';

/** 401/403/404-on-school answer "denied"; anything else is retryable. */
export function classifyFailure(error: unknown): LoadFailure {
  const response = (error as { response?: { status?: number; data?: unknown } })
    .response;
  const code = (response?.data as { error?: { code?: unknown } } | undefined)?.error
    ?.code;
  if (response?.status === 401 || response?.status === 403) return 'denied';
  if (code === 'TERTIARY.RESOURCE.NOT_FOUND' || code === 'TERTIARY.ACCESS.NOT_AUTHORISED') {
    return 'denied';
  }
  return 'error';
}
