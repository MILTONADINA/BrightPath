/**
 * FR-013: the published, job-related criteria an assessment uses, shown
 * before recording (what will be assessed) and after (what each criterion
 * was rated). Ratings are shown as recorded; no consequence is derived.
 */
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import type { WorkLeaveCriterion, WorkLeaveRating } from '@/lib/api/work-leave/assessments';

interface AssessmentCriteriaListProps {
  heading: string;
  /** Full criteria when known; otherwise only the rated criterion codes are listed. */
  criteria: WorkLeaveCriterion[] | null;
  criteriaVersionLabel: string;
  permittedSources?: string[];
  ratings?: WorkLeaveRating[];
}

export default function AssessmentCriteriaList({
  heading,
  criteria,
  criteriaVersionLabel,
  permittedSources,
  ratings,
}: AssessmentCriteriaListProps) {
  const ratingFor = new Map((ratings ?? []).map((r) => [r.criterion_code, r.rating]));
  const rows: WorkLeaveCriterion[] =
    criteria ?? (ratings ?? []).map((r) => ({ code: r.criterion_code, description: '' }));
  const headingId = `criteria-${heading.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section aria-labelledby={headingId}>
      <Typography id={headingId} component="h3" variant="subtitle1" sx={{ mt: 1 }}>
        {heading}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {criteriaVersionLabel}
      </Typography>
      {criteria === null && (
        <Typography variant="body2" color="text.secondary" data-testid="criteria-text-unavailable">
          The wording of these criteria is not available on this screen; the criterion codes are shown.
        </Typography>
      )}
      <List dense>
        {rows.map((c) => (
          <ListItem key={c.code} disableGutters>
            <ListItemText
              primary={c.code}
              secondary={c.description || undefined}
            />
            {ratings && (
              <Typography variant="body2" sx={{ ml: 2 }} data-testid={`rating-${c.code}`}>
                {ratingFor.has(c.code) ? `Rated: ${ratingFor.get(c.code)}` : 'Not rated'}
              </Typography>
            )}
          </ListItem>
        ))}
      </List>
      {permittedSources && (
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" aria-label="Permitted evidence kinds">
          {permittedSources.length === 0 ? (
            <Typography variant="body2">No evidence kinds are permitted by these criteria.</Typography>
          ) : (
            permittedSources.map((s) => <Chip key={s} size="small" variant="outlined" label={s} />)
          )}
        </Stack>
      )}
    </section>
  );
}
