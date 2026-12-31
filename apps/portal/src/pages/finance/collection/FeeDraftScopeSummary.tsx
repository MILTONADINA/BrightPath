/**
 * Scope summary of one fee-policy row, built only from the declared fields:
 * status, revision/version, academic year, school, cohort, currency and due
 * rule. A missing value is shown as "Not set", never filled with a default.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { FeePolicyVersion } from './collection-types';

const cohortText = (draft: FeePolicyVersion): string =>
  draft.cohort_all_grades
    ? 'All grade levels'
    : draft.cohort_grade_level_id ?? 'Not set';

const dueText = (draft: FeePolicyVersion): string =>
  draft.due_rule === null
    ? 'Not set'
    : `${draft.due_rule === 'day_of_month' ? 'Day of month' : 'Days after issue'}: ${
        draft.due_offset ?? 'Not set'
      }`;

function rows(draft: FeePolicyVersion): { label: string; value: string }[] {
  return [
    {
      label: 'Status',
      value:
        draft.status === 'published'
          ? `Published version ${draft.version_no ?? '—'}`
          : `Draft revision ${draft.revision}`,
    },
    { label: 'Academic year', value: draft.academic_year_id },
    { label: 'School', value: draft.organization_id ?? 'Tenant-wide' },
    { label: 'Learner group', value: cohortText(draft) },
    { label: 'Currency', value: draft.currency ?? 'Not set' },
    { label: 'Due rule', value: dueText(draft) },
    {
      label: 'Discount order',
      value: draft.discount_precedence.length ? draft.discount_precedence.join(' → ') : 'Not set',
    },
    {
      label: 'Fee structures',
      value: draft.fee_structure_ids.length
        ? draft.fee_structure_ids.join(', ')
        : 'Not set',
    },
    ...(draft.fee_item_ids?.length
      ? [{ label: 'Fee items', value: draft.fee_item_ids.join(', ') }]
      : []),
  ];
}

export function FeeDraftScopeSummary({ draft }: { draft: FeePolicyVersion }) {
  return (
    <Box component="section" aria-labelledby={`draft-scope-${draft.id}`} sx={{ mb: 2 }}>
      <Typography id={`draft-scope-${draft.id}`} variant="h6" component="h3" sx={{ mb: 1 }}>
        {draft.name}
      </Typography>
      <Box
        component="dl"
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' }, columnGap: 2, rowGap: 0.5, m: 0 }}
      >
        {rows(draft).map(({ label, value }) => (
          <Box key={label} sx={{ display: 'contents' }}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>{label}</Typography>
            <Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{value}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
