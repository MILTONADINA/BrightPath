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
const years = [
  { id: YEAR, name: '2026' },
  { id: NEXT_YEAR, name: '2027' },
];
export const choices = {
  readFeeChoices: async (_session: string, _school: string, year: string) => ({
    schools: [{ id: SCHOOL, name: 'Hill School', currency: 'KES' }],
    academic_years: years,
    terms: [],
    grade_levels: [{ id: SCHOOL, name: 'Grade 7' }],
    fee_structures: years
      .filter((row) => !year || row.id === year)
      .map((row) => ({
        id: row.id === YEAR ? STRUCTURE : NEXT_STRUCTURE,
        name: row.id === YEAR ? 'Tuition levy' : 'Next levy',
        category: 'tuition',
        academic_year_id: row.id,
        grade_level_id: null,
        grade_name: null,
        is_active: true,
      })),
  }),
};
