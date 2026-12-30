/**
 * The lists behind the fee editors' choices (school, year, grade, fee
 * structures), for the unsaved-input suites that render the real editors.
 */
export const SCHOOL = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
export const YEAR = '44444444-4444-4444-8444-444444444444';
export const NEXT_YEAR = '6b2d7c11-4a3e-4c8f-9d10-58e2a9f4b6c3';
export const STRUCTURE = '55555555-5555-4555-8555-555555555555';
export const NEXT_STRUCTURE = '66666666-6666-4666-8666-666666666666';

const session = { grantSchools: [SCHOOL] };
export const auth = { useAuth: () => session };
export const api = {
  backendApi: { get: async () => ({ data: { id: SCHOOL, name: 'Hill School' } }) },
};
export const academic = {
  fetchAcademicYearRows: async () => [
    { id: YEAR, name: '2026' },
    { id: NEXT_YEAR, name: '2027' },
  ],
  fetchAcademicListPages: async (path: string) =>
    path === '/academic/terms'
      ? []
      : [{ id: SCHOOL, name: 'Grade 7', organization_id: SCHOOL, is_active: true }],
};
export const structures = {
  fetchAllFeeStructures: async (year: string) => [
    {
      id: year === YEAR ? STRUCTURE : NEXT_STRUCTURE,
      name: year === YEAR ? 'Tuition levy' : 'Next levy',
      amount: '50.00',
      organization_id: SCHOOL,
      academic_year_id: year,
      is_active: true,
    },
  ],
};
