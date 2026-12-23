import {
  endAssignment, newAcademicIntentId, supersedeAssignment, supersedeCohort,
  type AssignmentVersion, type CohortVersion,
} from '@/lib/api/academic-versions';
import { VersionTransitionAction } from './VersionTransitionAction';
import { CohortChoiceField } from './AssignmentChoices';
import { CalendarVersionChoice } from './CalendarVersionChoice';
import { GradeLevelChoice } from './GradeLevelChoice';
import {
  academicTransitionFailure, codeValue, dateValue, requiredValue, uuidValue, withLocalValidation,
} from './academic-transition-helpers';

export function CohortSupersedeAction({ row, online }: { row: CohortVersion; online: boolean }) {
  return <VersionTransitionAction operation="BP-ACADEMIC-COHORT-001" label={`Supersede cohort ${row.name}`}
    online={online} baseVersion={row.version_no} newIntent={newAcademicIntentId} failure={academicTransitionFailure}
    fields={[
      {
        name: 'calendar_version_id', label: 'New calendar version', value: row.calendar_version_id,
        // The current version is kept until another published one is chosen.
        render: (value, set, disabled) => (
          <CalendarVersionChoice value={value || row.calendar_version_id} onChange={(next) => set(next || row.calendar_version_id)}
            online={online} disabled={disabled} label="New calendar version" />
        ),
      },
      { name: 'name', label: 'New cohort name', value: row.name },
      {
        name: 'level_code', label: 'New grade level', value: row.level_code,
        // The current level is kept until another one in force is chosen.
        render: (value, set, disabled) => (
          <GradeLevelChoice value={value} onChange={(next) => set(next || row.level_code)}
            online={online} disabled={disabled} label="New grade level" />
        ),
      },
      { name: 'capacity', label: 'New capacity', value: String(row.capacity) },
    ]}
    save={(values, intent) => withLocalValidation(() => {
      const capacity = Number(requiredValue(values, 'capacity'));
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 5000) throw new Error('Capacity must be 1–5000.');
      return {
        intent_id: intent, base_version_no: row.version_no,
        calendar_version_id: uuidValue(values, 'calendar_version_id'),
        name: requiredValue(values, 'name', 120), level_code: codeValue(values, 'level_code'), capacity,
      };
    }, (body) => supersedeCohort(row.cohort_key, body))} />;
}

export function AssignmentSupersedeAction({ row, online }: { row: AssignmentVersion; online: boolean }) {
  return <VersionTransitionAction operation="BP-ACADEMIC-ASSIGNMENT-001" label={`Supersede assignment ${row.subject_code}`}
    online={online} baseVersion={row.version_no} newIntent={newAcademicIntentId} failure={academicTransitionFailure}
    fields={[
      {
        name: 'cohort_version_id', label: 'New cohort version', value: row.cohort_version_id,
        render: (value, set, disabled) => (
          <CohortChoiceField value={value} onChange={(next) => set(next || row.cohort_version_id)}
            online={online} disabled={disabled} label="New cohort version" />
        ),
      },
      { name: 'subject_code', label: 'New subject code', value: row.subject_code },
      { name: 'effective_from', label: 'New first day (YYYY-MM-DD)', value: row.effective_from },
      { name: 'effective_to', label: 'New last day (YYYY-MM-DD, optional)', value: row.effective_to ?? '' },
    ]}
    save={(values, intent) => withLocalValidation(() => ({
      intent_id: intent, base_version_no: row.version_no,
      cohort_version_id: uuidValue(values, 'cohort_version_id'), subject_code: codeValue(values, 'subject_code'),
      effective_from: dateValue(values, 'effective_from'),
      ...(values.effective_to.trim() ? { effective_to: dateValue(values, 'effective_to') } : {}),
    }), (body) => supersedeAssignment(row.assignment_key, body))} />;
}

export function AssignmentEndAction({ row, online }: { row: AssignmentVersion; online: boolean }) {
  return <VersionTransitionAction operation="BP-ACADEMIC-ASSIGNMENT-001" label={`End assignment ${row.subject_code}`}
    online={online} baseVersion={row.version_no} newIntent={newAcademicIntentId} failure={academicTransitionFailure}
    fields={[{ name: 'effective_to', label: 'Last day the assignment holds (YYYY-MM-DD)', value: row.effective_to ?? '' }]}
    save={(values, intent) => withLocalValidation(() => ({
      intent_id: intent, base_version_no: row.version_no, effective_to: dateValue(values, 'effective_to'),
    }), (body) => endAssignment(row.assignment_key, body))} />;
}
