import type { ReactElement } from 'react';
import CohortVersionsPage from '@/pages/academic/versions/CohortVersionsPage';
import StaffAssignmentsPage from '@/pages/academic/versions/StaffAssignmentsPage';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';

export const ORG = '10000000-0000-4000-8000-000000000001';
export const VARIANT = '10000000-0000-4000-8000-000000000002';
export const ID = '10000000-0000-4000-8000-000000000003';
export const STABLE = '10000000-0000-4000-8000-000000000004';
export const CALENDAR = '10000000-0000-4000-8000-000000000005';
export const NEXT = '10000000-0000-4000-8000-000000000006';
export const STAFF = '10000000-0000-4000-8000-000000000007';
export const COHORT = {
  id: ID, cohort_key: STABLE, version_no: 1, calendar_version_id: CALENDAR,
  name: 'Original cohort', level_code: 'G1', capacity: 20, status: 'published', published_at: '2026-12-22',
};
export const ASSIGNMENT = {
  id: ID, assignment_key: STABLE, version_no: 1, staff_id: STAFF, cohort_version_id: CALENDAR,
  subject_code: 'MATH', effective_from: '2027-01-01', effective_to: null, status: 'published', published_at: '2026-12-22',
};
export const LEVEL = {
  id: ID, organization_id: ORG, institution_type: 'primary', schema_variant_id: VARIANT, version_no: 1,
  status: 'current', effective_from: '2027-01-01', effective_to: null, prior_version_id: null,
  levels: [{ id: CALENDAR, code: 'G1', name: 'Original level', ordinal: 1 }],
};
export const SUBJECT = {
  id: ID, subject_key: STABLE, organization_id: ORG, code: 'MATH', name: 'Original subject', curriculum_version: '2027',
  schema_variant_id: VARIANT, status: 'active', version_no: 1, prior_version_id: null, effective_from: '2027-01-01', effective_to: null,
};
export const VIEW = {
  institution_type: 'primary', variants: [{ id: VARIANT, availability: 'available', name: 'School variant', version: '1' }],
};
export interface Scenario {
  id: string; operation: string; label: string; screen: () => ReactElement;
  list: string; row: typeof COHORT | typeof ASSIGNMENT | typeof LEVEL | typeof SUBJECT;
  url: string; changes: Array<[string, string]>; expected: Record<string, unknown>; original: string; locale?: boolean;
}
export const scenarios: Scenario[] = [
  {
    id: 'J046', operation: 'academic.cohort.supersede', label: 'Supersede cohort Original cohort',
    screen: () => <CohortVersionsPage />, list: '/academic/cohorts', row: COHORT,
    url: `/academic/cohorts/${STABLE}/supersede`, changes: [['New cohort name', 'New cohort']], original: 'Original cohort',
    expected: { calendar_version_id: CALENDAR, name: 'New cohort', level_code: 'G1', capacity: 20 },
  },
  {
    id: 'J047', operation: 'academic.assignment.supersede', label: 'Supersede assignment MATH',
    screen: () => <StaffAssignmentsPage />, list: '/academic/assignments', row: ASSIGNMENT,
    url: `/academic/assignments/${STABLE}/supersede`, changes: [['New subject code', 'SCI']], original: 'MATH',
    expected: { cohort_version_id: CALENDAR, subject_code: 'SCI', effective_from: '2027-01-01' },
  },
  {
    id: 'J048', operation: 'academic.assignment.end', label: 'End assignment MATH',
    screen: () => <StaffAssignmentsPage />, list: '/academic/assignments', row: ASSIGNMENT,
    url: `/academic/assignments/${STABLE}/end`, changes: [['Last day the assignment holds (YYYY-MM-DD)', '2027-06-30']], original: 'MATH',
    expected: { effective_to: '2027-06-30' },
  },
  {
    id: 'J049', operation: 'academic.level_structure.supersede', label: 'Supersede level structure',
    screen: () => <LevelStructuresPage />, list: '/academic/level-structures', row: LEVEL, locale: true,
    url: `/academic/level-structures/${ID}/supersede`, original: 'G1 — Original level',
    changes: [['New effective from (YYYY-MM-DD)', '2027-02-01'], ['New levels, one per line as CODE, Name', 'G2, New level']],
    expected: { schema_variant_id: VARIANT, effective_from: '2027-02-01', levels: [{ code: 'G2', name: 'New level', ordinal: 1 }] },
  },
  {
    id: 'J050', operation: 'academic.subject.supersede', label: 'Supersede subject MATH',
    screen: () => <SubjectVersionsPage />, list: '/academic/subject-versions', row: SUBJECT, locale: true,
    url: `/academic/subject-versions/${ID}/supersede`, original: 'Original subject',
    changes: [['New effective from (YYYY-MM-DD)', '2027-02-01'], ['New subject name', 'New subject']],
    expected: { schema_variant_id: VARIANT, effective_from: '2027-02-01', name: 'New subject', curriculum_version: '2027' },
  },
];
