/**
 * Same-origin BFF calls for the record screens. Paths come from the generated
 * API_OPERATIONS; path values are encoded and always come from a server answer.
 * Each operation is named one by one: a lookup by key in the whole generated
 * table keeps every operation path, excluded families too, in the bundle.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

const RECORD_OPERATIONS = {
  LmsAccessController_list: API_OPERATIONS.LmsAccessController_list,
  LmsAccessController_draft: API_OPERATIONS.LmsAccessController_draft,
  LmsAccessController_publish: API_OPERATIONS.LmsAccessController_publish,
  RegistrationRulesController_history: API_OPERATIONS.RegistrationRulesController_history,
  RegistrationRulesController_record: API_OPERATIONS.RegistrationRulesController_record,
  LmsGovernanceController_history: API_OPERATIONS.LmsGovernanceController_history,
  LmsGovernanceController_sources: API_OPERATIONS.LmsGovernanceController_sources,
  LmsGovernanceController_publish: API_OPERATIONS.LmsGovernanceController_publish,
  EvidenceHoldsController_draft: API_OPERATIONS.EvidenceHoldsController_draft,
  EvidenceHoldsController_list: API_OPERATIONS.EvidenceHoldsController_list,
  EvidenceHoldsController_publish: API_OPERATIONS.EvidenceHoldsController_publish,
  EvidenceHoldsController_withdraw: API_OPERATIONS.EvidenceHoldsController_withdraw,
  JobRetentionController_draft: API_OPERATIONS.JobRetentionController_draft,
  JobRetentionController_list: API_OPERATIONS.JobRetentionController_list,
  JobRetentionController_publish: API_OPERATIONS.JobRetentionController_publish,
  JobRetentionController_withdraw: API_OPERATIONS.JobRetentionController_withdraw,
  WebhookRetentionController_draft: API_OPERATIONS.WebhookRetentionController_draft,
  WebhookRetentionController_list: API_OPERATIONS.WebhookRetentionController_list,
  WebhookRetentionController_publish: API_OPERATIONS.WebhookRetentionController_publish,
  WebhookRetentionController_withdraw: API_OPERATIONS.WebhookRetentionController_withdraw,
  ActivitiesSportsController_createSportsTeam: API_OPERATIONS.ActivitiesSportsController_createSportsTeam,
  DepartmentMembershipController_draft: API_OPERATIONS.DepartmentMembershipController_draft,
  DepartmentMembershipController_list: API_OPERATIONS.DepartmentMembershipController_list,
  DepartmentMembershipController_publish: API_OPERATIONS.DepartmentMembershipController_publish,
  LearnerRecordController_draftAchievement: API_OPERATIONS.LearnerRecordController_draftAchievement,
  LearnerRecordController_draftCertificate: API_OPERATIONS.LearnerRecordController_draftCertificate,
  LearnerRecordController_draftMembership: API_OPERATIONS.LearnerRecordController_draftMembership,
  LearnerRecordController_list: API_OPERATIONS.LearnerRecordController_list,
  LearnerRecordController_publish: API_OPERATIONS.LearnerRecordController_publish,
  MilestoneDefinitionController_draft: API_OPERATIONS.MilestoneDefinitionController_draft,
  MilestoneDefinitionController_list: API_OPERATIONS.MilestoneDefinitionController_list,
  MilestoneDefinitionController_publish: API_OPERATIONS.MilestoneDefinitionController_publish,
  ParticipationDefinitionController_draft: API_OPERATIONS.ParticipationDefinitionController_draft,
  ParticipationDefinitionController_listDrafts: API_OPERATIONS.ParticipationDefinitionController_listDrafts,
  ParticipationDefinitionController_listVersions: API_OPERATIONS.ParticipationDefinitionController_listVersions,
  ParticipationDefinitionController_publish: API_OPERATIONS.ParticipationDefinitionController_publish,
  RecordChoicesController_list: API_OPERATIONS.RecordChoicesController_list,
  SubjectAssignmentController_draft: API_OPERATIONS.SubjectAssignmentController_draft,
  SubjectAssignmentController_list: API_OPERATIONS.SubjectAssignmentController_list,
  SubjectAssignmentController_publish: API_OPERATIONS.SubjectAssignmentController_publish,
};

export type OperationKey = keyof typeof RECORD_OPERATIONS;

export interface CallOptions {
  path?: Record<string, string>;
  params?: Record<string, string | number | undefined>;
  data?: object;
  headers?: Record<string, string>;
}

export async function callOperation<T>(key: OperationKey, options: CallOptions = {}): Promise<T> {
  const operation = RECORD_OPERATIONS[key];
  const url = operation.path
    .replace('/api/v1', '')
    .replace(/\{(\w+)\}/g, (_match, name: string) => encodeURIComponent(options.path?.[name] ?? ''));
  const { data } = await backendApi.request({
    method: operation.method,
    url,
    params: options.params,
    data: options.data,
    headers: options.headers,
  });
  return unwrapEnvelope<T>(data);
}

export interface Choice {
  value: string;
  label: string;
}

type Row = Record<string, unknown>;

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export type ChoiceKind = 'staff' | 'learner' | 'department' | 'subject' | 'team';

/**
 * One page of the narrow read of the record screens: id, name and position at
 * the school the session acts in. `q` searches names, `cursor` reads on, `ids`
 * names rows already on screen.
 */
export async function recordChoicePage(
  kind: ChoiceKind,
  params: { q?: string; cursor?: string; ids?: string },
): Promise<{ choices: Choice[]; nextCursor: string | null }> {
  const body = await callOperation<{ data?: Row[]; meta?: { nextCursor?: string | null } }>(
    'RecordChoicesController_list',
    { params: { kind, limit: 100, ...params } },
  );
  return {
    choices: (body?.data ?? []).map((row) => ({
      value: text(row.id),
      label: [text(row.display_name), text(row.position)].filter(Boolean).join(' · '),
    })),
    nextCursor: body?.meta?.nextCursor ?? null,
  };
}
