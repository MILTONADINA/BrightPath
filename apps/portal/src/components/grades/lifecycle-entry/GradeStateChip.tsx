/**
 * Server lifecycle state of one learner grade (FR-018). Text always carries
 * the meaning (never colour alone); only PUBLISHED reads "Published".
 */
import Chip from '@mui/material/Chip';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { gradeStateLabel, isPublished } from './grade-entry-model';

export function GradeStateChip({ view }: { view: GradeVersionView | null }) {
  const label = view && view.value === null ? `${gradeStateLabel(view)} · Not entered` : gradeStateLabel(view);
  return (
    <Chip
      size="small"
      variant={isPublished(view) ? 'filled' : 'outlined'}
      color={isPublished(view) ? 'success' : 'default'}
      label={label}
      data-testid="grade-state-chip"
      sx={{ maxWidth: '100%' }}
    />
  );
}
