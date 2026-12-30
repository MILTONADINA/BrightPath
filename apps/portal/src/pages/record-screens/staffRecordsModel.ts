/** Feature 62 school records: the three families, their fields and wire shapes. */
import { departmentChoices, staffChoices, subjectChoices, type Choice } from './recordApi';

export type StaffFamily = 'department' | 'subject' | 'milestone';

export interface SchoolRecordRow {
  id: string;
  record_key: string;
  version_no: number;
  payload: Record<string, unknown>;
  ends: boolean;
  effective_from: string;
  reason: string;
  published_at: string | null;
}

export interface StaffField {
  name: string;
  label: string;
  required?: boolean;
  type?: 'choice' | 'text' | 'number' | 'flag' | 'lines';
  choices?: { key: string; load: () => Promise<Choice[]> };
  maxLength?: number;
}

const staff: StaffField = { name: 'staff_id', label: 'Staff member', required: true, type: 'choice', choices: { key: 'staff', load: staffChoices } };

export const STAFF_FAMILIES = {
  department: {
    title: 'Departments',
    draft: 'DepartmentMembershipController_draft',
    list: 'DepartmentMembershipController_list',
    publish: 'DepartmentMembershipController_publish',
    fields: [
      staff,
      { name: 'department_id', label: 'Department', required: true, type: 'choice', choices: { key: 'departments', load: departmentChoices } },
      { name: 'role_in_dept', label: 'Role in the department', maxLength: 100 },
      { name: 'is_primary', label: 'Main department', type: 'flag' },
    ],
  },
  subject: {
    title: 'Subject assignments',
    draft: 'SubjectAssignmentController_draft',
    list: 'SubjectAssignmentController_list',
    publish: 'SubjectAssignmentController_publish',
    fields: [
      staff,
      { name: 'subject_id', label: 'Subject', required: true, type: 'choice', choices: { key: 'subjects', load: subjectChoices } },
      { name: 'is_primary', label: 'Main subject', type: 'flag' },
    ],
  },
  milestone: {
    title: 'Milestone definitions',
    draft: 'MilestoneDefinitionController_draft',
    list: 'MilestoneDefinitionController_list',
    publish: 'MilestoneDefinitionController_publish',
    fields: [
      { name: 'domain', label: 'Domain', required: true, maxLength: 100 },
      { name: 'milestone_name', label: 'Milestone', required: true, maxLength: 255 },
      { name: 'description', label: 'Description', maxLength: 2000 },
      { name: 'age_range_months_min', label: 'From age (months)', required: true, type: 'number' },
      { name: 'age_range_months_max', label: 'To age (months)', required: true, type: 'number' },
      { name: 'indicators', label: 'Indicators, one per line', type: 'lines' },
      { name: 'sort_order', label: 'Order in lists', type: 'number' },
    ],
  },
} as const satisfies Record<string, { title: string; draft: string; list: string; publish: string; fields: readonly StaffField[] }>;

export function staffFormValues(fields: readonly StaffField[], row: SchoolRecordRow): Record<string, string> {
  return Object.fromEntries(
    fields.map((field) => {
      const value = row.payload[field.name];
      if (Array.isArray(value)) return [field.name, value.join('\n')];
      return [field.name, value === null || value === undefined ? '' : String(value)];
    }),
  );
}

/**
 * The draft body. `class_id` and `academic_year_id` have no field on this
 * screen; a change keeps what the row already holds.
 */
export function staffDraftBody(
  fields: readonly StaffField[],
  values: Record<string, string>,
  base: SchoolRecordRow | null,
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const kept of ['class_id', 'academic_year_id']) {
    if (base?.payload[kept]) body[kept] = base.payload[kept];
  }
  for (const field of fields) {
    const value = (values[field.name] ?? '').trim();
    if (field.type === 'flag') body[field.name] = value === 'true';
    else if (field.type === 'lines') body[field.name] = value.split('\n').map((l) => l.trim()).filter(Boolean);
    else if (value !== '') body[field.name] = field.type === 'number' ? Number(value) : value;
  }
  return body;
}
