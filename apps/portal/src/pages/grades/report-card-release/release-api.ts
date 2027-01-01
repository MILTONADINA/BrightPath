/** Feature 31 US-31.8: the paged reads of the report card release screen. */
import { backendApi } from "@/lib/api/backend-api-client";

export interface Run {
  organization_id: string;
  term_id: string;
  class_section_id: string;
  term_name: string;
  class_section_name: string;
}

export interface Learner {
  student_id: string;
  name: string | null;
  admission_number: string | null;
  reason: string | null;
  guardians: Array<{ guardian_id: string; name: string; receives: boolean; reason: string | null }>;
}

export interface Recipients {
  version: string;
  learner_count: number;
  data: Learner[];
  next_cursor: string | null;
  draft: { id: string; state: string; version: string; drafted_by_you: boolean } | null;
}

export interface Outcome {
  student_id: string;
  name: string | null;
  outcome: string;
  reason: string | null;
  guardian_count: number;
}

const BASE = "/report-cards/releases";

export async function fetchRuns(after: string | null) {
  const { data } = await backendApi.get<{ data: Run[]; next_cursor: string | null }>(`${BASE}/runs`, {
    params: after ? { after } : {},
  });
  return data;
}

export async function fetchRecipients(run: Run, after: string | null) {
  const { data } = await backendApi.get<Recipients>(`${BASE}/recipients`, {
    params: {
      organization_id: run.organization_id,
      term_id: run.term_id,
      class_section_id: run.class_section_id,
      ...(after ? { after } : {}),
    },
  });
  return data;
}

export async function fetchOutcomes(releaseId: string, organizationId: string, after: string | null) {
  const { data } = await backendApi.get<{ data: Outcome[]; next_cursor: string | null }>(
    `${BASE}/${releaseId}/outcomes`,
    { params: { organization_id: organizationId, ...(after ? { after } : {}) } },
  );
  return data;
}

const REASONS: Record<string, string> = {
  learner_not_on_roll: "The learner is no longer on the roll",
  no_guardian_link: "No guardian is linked",
  no_eligible_guardian: "No linked guardian may receive it",
  link_disputed: "The link is disputed",
  link_not_live: "The link is not live",
  no_account: "The guardian has no account",
  no_consent: "No consent recorded",
};

export const reasonText = (reason: string | null) => (reason ? REASONS[reason] ?? reason : "");

/** A coded refusal in plain words; null means the outcome is unknown. */
export function refusalText(error: unknown): string | null {
  const response = (error as { response?: { status?: number; data?: { error?: { code?: string } } } })
    ?.response;
  const status = response?.status;
  if (!status || status === 408 || status === 429 || status >= 500) return null;
  const code = response?.data?.error?.code;
  if (code === "REPORT_CARD_RELEASE_STALE_OR_REUSED")
    return "The run or its draft changed. Read it again.";
  if (code === "REPORT_CARD_RELEASE_SECOND_PERSON_REQUIRED")
    return "Another person releases this: not its author, and not a guardian of a learner in it.";
  return "The request was refused.";
}
