import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

// Display vocabulary from the school capability catalogue, not default conflicts.
export const duties: Readonly<Record<string, string>> = {
  'employment.timesheet.approve': 'Approve staff timesheets',
  'employment.timesheet.prepare': 'Prepare staff timesheets',
  'payroll.approve': 'Approve payroll runs prepared by someone else',
  'payroll.prepare': 'Prepare payroll runs',
  'finance.correction.append': 'Propose finance corrections',
  'finance.correction.approve': 'Approve finance corrections',
  'assignment.grade': 'Grade and return assignments',
  'assignment.publish': 'Publish assignments',
  'access.duty_conflicts.draft': 'Draft school duty-conflict rules',
};
export interface Pair { operation_a: string; operation_b: string }
interface Draft { base_version: number; reason: string; pairs: Pair[] }
export interface Rule extends Draft {
  id: string;
  drafted_by: string;
  drafted_at: string;
  approval: { approved_by: string } | null;
  publication: { version_no: number; effective_from: string } | null;
}
export interface DraftPage { current_version: number; next_cursor: string | null; items: Rule[] }

const path = (school: string | null) => `/access/duty-rules/${school ? 'school' : 'platform'}/drafts`;
const scope = (school: string | null) => school ? { organization_id: school } : {};

export async function loadDrafts(school: string | null, cursor?: string) {
  const { data } = await backendApi.get<DraftPage>(path(school), { params: { ...scope(school), cursor, take: 20 } });
  return data;
}

export function dutyIntent(ids: Map<string, string>, actor: string, school: string | null, suffix: string, draft?: Draft) {
  const content = draft ? { ...draft, reason: draft.reason.trim() } : {};
  const url = path(school) + suffix;
  const identity = JSON.stringify([actor, school, url, content]);
  const intent = ids.get(identity) ?? newIntentId();
  ids.set(identity, intent);
  return { url, body: { ...scope(school), ...content, intent_id: intent } };
}

export async function sendDuty({ url, body }: ReturnType<typeof dutyIntent>) {
  await backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
}
