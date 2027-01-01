import { SCHOOL, TENANT, type TertiaryWorld } from './tertiary.spec-helper';
export const learnerId = (n: number) =>
  `11111111-0000-4000-8000-${String(n).padStart(12, '0')}`;
export function seedLearner(w: TertiaryWorld, n: number) {
  const id = learnerId(n);
  w.db.seed('students', {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    profile_id: '88888888-8888-4888-8888-888888888888',
    current_status: 'active',
    deleted_at: null,
    first_name: 'Test',
    last_name: 'Learner',
  });
  return id;
}
export function seedProgramme(w: TertiaryWorld) {
  const id = '99999999-0000-4000-8000-000000000001';
  w.db.seed('academic_programs', {
    id,
    tenant_id: TENANT,
    academic_departments: {
      tenant_id: TENANT,
      faculties: { tenant_id: TENANT, organization_id: SCHOOL },
    },
    code: 'TEST',
    name: 'Test programme',
    duration_years: 3,
    program_type: 'degree',
    is_active: true,
  });
  return w.seedOffering({ programme_ref: id });
}
