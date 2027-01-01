/** b0101: the school, year, term and grade level of a fee item, each picked. */
import { FeeChoiceSelect } from './FeeChoiceSelect';
import type { FeeItemErrors, FeeItemForm } from './fee-item-form';

const one = (value: string) => (value ? [value] : []);

export function FeeItemScopeFields({
  form,
  errors,
  creating,
  change,
}: {
  form: FeeItemForm;
  errors: FeeItemErrors;
  creating: boolean;
  change: (
    field: 'organization_id' | 'academic_year_id' | 'term_id' | 'cohort_grade_level_id',
    value: string
  ) => void;
}) {
  const school = form.organization_id;
  const inSchool = { organization_id: school };
  const fixed = creating ? undefined : 'Fixed for this fee item.';
  return (
    <>
      <FeeChoiceSelect
        id="fee-item-school"
        label="School"
        list="schools"
        scope={{}}
        values={one(school)}
        onChange={([next = '']) => {
          change('organization_id', next);
          change('academic_year_id', '');
          change('term_id', '');
          change('cohort_grade_level_id', '');
        }}
        required={creating}
        disabled={!creating}
        error={Boolean(errors.organization_id)}
        helperText={errors.organization_id ?? fixed}
      />
      <FeeChoiceSelect
        id="fee-item-academic-year"
        label="Academic year"
        list="academic-years"
        scope={inSchool}
        ready={Boolean(school)}
        values={one(form.academic_year_id)}
        onChange={([next = '']) => {
          change('academic_year_id', next);
          change('term_id', '');
        }}
        required={creating}
        disabled={!creating}
        error={Boolean(errors.academic_year_id)}
        helperText={errors.academic_year_id ?? fixed}
      />
      <FeeChoiceSelect
        id="fee-item-term"
        label="Term (optional)"
        list="terms"
        scope={{ ...inSchool, academic_year_id: form.academic_year_id }}
        ready={Boolean(school && form.academic_year_id)}
        emptyLabel="Whole year"
        values={one(form.term_id)}
        onChange={([next = '']) => change('term_id', next)}
        disabled={!creating}
        helperText={fixed ?? 'Leave on Whole year for a year-wide fee.'}
      />
      <FeeChoiceSelect
        id="fee-item-grade-level"
        label="Grade level"
        list="grade-levels"
        scope={inSchool}
        ready={Boolean(school)}
        values={one(form.cohort_grade_level_id)}
        onChange={([next = '']) => change('cohort_grade_level_id', next)}
        required={creating}
        disabled={!creating}
        error={Boolean(errors.cohort_grade_level_id)}
        helperText={errors.cohort_grade_level_id ?? fixed}
      />
    </>
  );
}
