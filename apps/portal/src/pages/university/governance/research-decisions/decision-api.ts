import { withStepUp } from '@/lib/web-session/step-up-broker';
import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';
import type { FieldValues } from '@/components/governed/FieldsDialog';
import { toIso } from '@/components/governed/inputs';

const ROOT = '/university/governance/research-decisions';

export interface Decision {
  id: string;
  action: 'appoint' | 'issue';
  subject_user_id: string;
  subject_name: string | null;
  project_id: string | null;
  project_title: string | null;
  capability: string | null;
  valid_from: string;
  valid_to: string;
  ended: boolean;
}

export interface Choice {
  id: string;
  label: string;
}

/** Every item, one bounded keyset page after another; above the ceiling it fails, never truncates. */
const allPages = <T>(path: string, params: Record<string, string>) =>
  fetchAllRows<T>(async (cursor) => {
    const { data } = await backendApi.get<{ items: T[]; next_cursor: string | null }>(path, {
      params: { ...params, ...(cursor ? { cursor } : {}) },
    });
    return {
      data: data.items,
      meta: { hasMore: !!data.next_cursor, nextCursor: data.next_cursor },
    };
  });

export const loadDecisions = (organizationId: string) =>
  allPages<Decision>(ROOT, { organization_id: organizationId });

export const loadChoices = (organizationId: string, kind: 'project' | 'person' | 'capability') =>
  allPages<Choice>(`${ROOT}/choices`, { organization_id: organizationId, kind });

const record = (organizationId: string, v: FieldValues, intentId: string) => ({
  organization_id: organizationId,
  intent_id: intentId,
  reason: v.reason,
  evidence: v.evidence,
  provenance: v.provenance,
});

/** A new appointment or capability issue. */
export async function recordDecision(
  kind: 'appointments' | 'capability-issues',
  organizationId: string,
  v: FieldValues,
  intentId: string
) {
  const body = {
    ...record(organizationId, v, intentId),
    subject_user_id: v.person,
    ...(kind === 'appointments' ? { project_id: v.project } : { capability: v.capability }),
    valid_from: toIso(v.valid_from),
    valid_to: toIso(v.valid_to),
  };
  await withStepUp('ROLE_GRANT', () => backendApi.post(`${ROOT}/${kind}`, body));
}

/** Ends a listed decision now; the server records its own clock. */
export async function endDecision(
  organizationId: string,
  row: Decision,
  v: FieldValues,
  intentId: string
) {
  const from = Math.max(Date.now(), Date.parse(row.valid_from));
  const path = row.action === 'appoint' ? 'endings' : 'capability-revocations';
  await withStepUp('ROLE_GRANT', () =>
    backendApi.post(`${ROOT}/${path}`, {
      ...record(organizationId, v, intentId),
      subject_user_id: row.subject_user_id,
      ...(row.project_id ? { project_id: row.project_id } : { capability: row.capability }),
      supersedes_id: row.id,
      valid_from: new Date(from).toISOString(),
      valid_to: row.valid_to,
    })
  );
}
