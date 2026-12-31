/**
 * Same-origin BFF calls for the record screens. Paths come from the generated
 * API_OPERATIONS; path values are encoded and always come from a server answer.
 */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';
import { unwrapEnvelope } from '@/lib/api/academic-versions';

// Each operation is named one by one so the production build drops the rest of the
// catalogue: indexing API_OPERATIONS by a variable ships every path, including
// those of modules a release excludes (FR-009 artifact test).
const OPERATIONS = {
  AcademicProgrammeController_draft: API_OPERATIONS.AcademicProgrammeController_draft,
  AcademicProgrammeController_drafts: API_OPERATIONS.AcademicProgrammeController_drafts,
  AcademicProgrammeController_list: API_OPERATIONS.AcademicProgrammeController_list,
  AcademicProgrammeController_publish: API_OPERATIONS.AcademicProgrammeController_publish,
  ActivitiesSportsController_getSportsTeams: API_OPERATIONS.ActivitiesSportsController_getSportsTeams,
  DepartmentMembershipController_draft: API_OPERATIONS.DepartmentMembershipController_draft,
  DepartmentMembershipController_list: API_OPERATIONS.DepartmentMembershipController_list,
  DepartmentMembershipController_publish: API_OPERATIONS.DepartmentMembershipController_publish,
  DepartmentsController_findAll: API_OPERATIONS.DepartmentsController_findAll,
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
  StaffController_findAll: API_OPERATIONS.StaffController_findAll,
  StudentsController_findAll: API_OPERATIONS.StudentsController_findAll,
  SubjectAssignmentController_draft: API_OPERATIONS.SubjectAssignmentController_draft,
  SubjectAssignmentController_list: API_OPERATIONS.SubjectAssignmentController_list,
  SubjectAssignmentController_publish: API_OPERATIONS.SubjectAssignmentController_publish,
  SubjectsController_findAll: API_OPERATIONS.SubjectsController_findAll,
  UniversityDepartmentsController_getDepartments: API_OPERATIONS.UniversityDepartmentsController_getDepartments,
} as const;

export type OperationKey = keyof typeof OPERATIONS;

export interface CallOptions {
  path?: Record<string, string>;
  params?: Record<string, string | number | undefined>;
  data?: object;
  headers?: Record<string, string>;
}

export async function callOperation<T>(key: OperationKey, options: CallOptions = {}): Promise<T> {
  const operation = OPERATIONS[key];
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

/** Rows of a list answer, whether it is a bare array or `{ data }` / `{ items }`. */
export function rowsOf(body: unknown): Row[] {
  if (Array.isArray(body)) return body as Row[];
  const page = (body ?? {}) as { data?: unknown; items?: unknown };
  if (Array.isArray(page.data)) return page.data as Row[];
  return Array.isArray(page.items) ? (page.items as Row[]) : [];
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export const personLabel = (row: Row) => {
  const user = (row.users ?? row.user ?? {}) as Row;
  const name = [row.first_name ?? user.first_name, row.last_name ?? user.last_name].map(text).join(' ').trim();
  const number = text(row.admission_number) || text(row.staff_number) || text(row.employee_number);
  return [name || text(row.full_name) || 'Unnamed person', number].filter(Boolean).join(' · ');
};

export const namedLabel = (row: Row) =>
  [text(row.name) || 'Unnamed', text(row.code) || text(row.sport)].filter(Boolean).join(' · ');

/** A server list as choices: the only source of an id a form may send. */
export async function fetchChoices(
  key: OperationKey,
  label: (row: Row) => string,
  params?: CallOptions['params'],
): Promise<Choice[]> {
  const body = await callOperation<unknown>(key, { params });
  return rowsOf(body).map((row) => ({ value: text(row.id), label: label(row) }));
}

export const studentChoices = () => fetchChoices('StudentsController_findAll', personLabel, { limit: 100 });
export const staffChoices = () => fetchChoices('StaffController_findAll', personLabel, { limit: 100 });
export const departmentChoices = () => fetchChoices('DepartmentsController_findAll', namedLabel, { limit: 100 });
export const subjectChoices = () => fetchChoices('SubjectsController_findAll', namedLabel, { limit: 100 });
export const teamChoices = () => fetchChoices('ActivitiesSportsController_getSportsTeams', namedLabel);
/** A programme belongs to an academic (faculty) department, not a staff department. */
export const academicDepartmentChoices = () => fetchChoices('UniversityDepartmentsController_getDepartments', namedLabel);
