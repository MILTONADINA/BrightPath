import { backendApi } from '@/lib/api/backendApi';
import type { GovernedPage } from '@/components/governed/GovernedPager';
import type { FieldValues } from '@/components/governed/FieldsDialog';

export interface GovernedRequest {
  id: string;
  author_id: string;
  payload: Record<string, unknown>;
  decision: 'approve' | 'reject' | null;
  drafted_at: string;
  /** Draft number of this attachment; a decision names the one reviewed. */
  version: number;
  newest: boolean;
  /** The page's answer: the caller is the school's named approver. */
  may_review: boolean;
}

export interface Choice {
  value: string;
  label: string;
  recordVersion?: number;
}

export const PLACEMENT_PATH = '/tvet/placement-record-requests';

export async function loadRequests(
  path: string, organizationId: string, cursor: string | null,
): Promise<GovernedPage<GovernedRequest>> {
  // The server narrows a caller who is not the approver to their own drafts.
  const { data } = await backendApi.get<{
    data: GovernedRequest[]; next_cursor: string | null; may_review: boolean;
  }>(path, {
    params: { own: 'false', organization_id: organizationId, limit: 100, ...(cursor ? { after_id: cursor } : {}) },
  });
  return { rows: data.data.map((row) => ({ ...row, may_review: data.may_review })), next: data.next_cursor };
}

interface ChoiceRow { id: string; label: string; record_version?: number }

/** Every page of one server list of the school, so no id is ever typed. */
export async function loadChoices(
  organizationId: string, kind: 'attachment' | 'partner' | 'evidence', attachmentId?: string,
): Promise<Choice[]> {
  const choices: Choice[] = [];
  let cursor: string | null = null;
  do {
    const { data }: { data: { data: ChoiceRow[]; next_cursor: string | null } } = await backendApi.get(
      `${PLACEMENT_PATH}/choices`,
      {
        params: {
          organization_id: organizationId, kind, limit: 100,
          ...(attachmentId ? { attachment_id: attachmentId } : {}),
          ...(cursor ? { after_id: cursor } : {}),
        },
      },
    );
    choices.push(...data.data.map((row) => ({ value: row.id, label: row.label, recordVersion: row.record_version })));
    cursor = data.next_cursor;
  } while (cursor);
  return choices;
}

export const choicesKey = (organizationId: string, kind: string, attachmentId?: string) =>
  ['tvet-governed', organizationId, 'choices', kind, attachmentId ?? null] as const;

export const decisionBody = (values: FieldValues, intentId: string, organizationId: string) => ({
  intent_id: intentId,
  organization_id: organizationId,
  reason: values.reason,
  evidence_ref: values.evidence_ref,
});
