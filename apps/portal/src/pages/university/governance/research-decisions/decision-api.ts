import { backendApi } from '@/lib/api/backendApi';
import { toIso } from '@/components/governed/inputs';
import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { EVIDENCE_FIELDS } from '../research/policy-api';

export const ROOT = '/university/governance/research-decisions';

export interface Decision {
  id: string;
  action: 'appoint' | 'issue';
  resource_id: string;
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

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

/** Labels of the server's closed capability list; the server validates the id. */
export const CAPABILITIES = [
  { value: 'research.ethics.approve', label: 'Approve research ethics' },
  { value: 'research.supervisor.assign', label: 'Assign supervisors' },
  { value: 'research.examiner.appoint', label: 'Appoint examiners' },
  { value: 'research.result.issue', label: 'Issue research results' },
  { value: 'research.grant.issue', label: 'Issue research data access' },
] as const;

export const capabilityLabel = (id: string | null) =>
  CAPABILITIES.find((c) => c.value === id)?.label ?? id ?? '';

export async function loadDecisions(organizationId: string, cursor: string | null) {
  const params = { organization_id: organizationId, ...(cursor ? { cursor } : {}) };
  return (await backendApi.get<Page<Decision>>(ROOT, { params })).data;
}

/** Every choice of one kind, one bounded page after another. */
export async function loadChoices(organizationId: string, kind: 'project' | 'person') {
  const items: Choice[] = [];
  let cursor: string | null = null;
  do {
    const page: { data: Page<Choice> } = await backendApi.get(`${ROOT}/choices`, {
      params: { organization_id: organizationId, kind, ...(cursor ? { cursor } : {}) },
    });
    items.push(...page.data.items);
    cursor = page.data.next_cursor;
  } while (cursor);
  return items;
}

const options = (choices: Choice[]) => choices.map((c) => ({ value: c.id, label: c.label }));

export interface Act {
  title: string;
  fields: readonly Field[];
  send: (values: FieldValues, intentId: string) => Promise<unknown>;
}

const common = (organizationId: string, v: FieldValues, intentId: string) => ({
  organization_id: organizationId,
  intent_id: intentId,
  reason: v.reason,
  evidence: v.reference,
  provenance: v.provenance,
  valid_from: toIso(v.valid_from),
});

const WINDOW: readonly Field[] = [
  { name: 'valid_from', label: 'Valid from (not in the past)', type: 'datetime' },
  { name: 'valid_to', label: 'Valid to', type: 'datetime' },
];

export function newDecision(
  kind: 'appoint' | 'issue',
  organizationId: string,
  projects: Choice[],
  people: Choice[]
): Act {
  const appoint = kind === 'appoint';
  return {
    title: appoint ? 'Appoint panel member' : 'Issue research capability',
    fields: [
      appoint
        ? { name: 'project_id', label: 'Project', type: 'select', options: options(projects) }
        : { name: 'capability', label: 'Capability', type: 'select', options: CAPABILITIES },
      { name: 'subject_user_id', label: 'Person', type: 'select', options: options(people) },
      ...WINDOW,
      ...EVIDENCE_FIELDS,
    ],
    send: (v, intentId) =>
      backendApi.post(`${ROOT}/${appoint ? 'appointments' : 'capability-issues'}`, {
        ...common(organizationId, v, intentId),
        valid_to: toIso(v.valid_to),
        subject_user_id: v.subject_user_id,
        ...(appoint ? { project_id: v.project_id } : { capability: v.capability }),
      }),
  };
}

/** An ending restates the chosen row: its person, subject matter and end date. */
export function endDecision(row: Decision, organizationId: string): Act {
  const panel = row.action === 'appoint';
  return {
    title: panel ? 'End appointment' : 'Revoke capability',
    fields: [
      { name: 'valid_from', label: 'End from (not in the past)', type: 'datetime' },
      ...EVIDENCE_FIELDS,
    ],
    send: (v, intentId) =>
      backendApi.post(`${ROOT}/${panel ? 'endings' : 'capability-revocations'}`, {
        ...common(organizationId, v, intentId),
        valid_to: row.valid_to,
        subject_user_id: row.subject_user_id,
        supersedes_id: row.id,
        ...(panel ? { project_id: row.project_id } : { capability: row.capability }),
      }),
  };
}
