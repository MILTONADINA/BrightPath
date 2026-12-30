/**
 * BP-GRADE-DRAFT-001: the teacher picks one of their own assigned assessments instead of typing
 * an id. Periods come from the caller's live assignments (GET /academic/assessment-assignments);
 * the definitions of a period are limited by the backend to the caller's subject/cohort pairs
 * (GET /academic/assessments). A failed read is never shown as an empty list (INV-TRUTH-001).
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { backendApi } from '@/lib/backend-api';
import {
  refusalCode,
  type KeysetPage,
} from '@/pages/academic/assessment-screen-shared';
import {
  assignmentPairs,
  pairKey,
  type AssessmentAssignment,
  type AssessmentDefinitionVersion,
} from '@/pages/academic/assessment-definition-draft';

export interface PickedAssessment {
  id: string;
  label: string;
}

interface Props {
  organizationId: string;
  selectedId: string;
  onPick: (assessment: PickedAssessment) => void;
}

function ReadFailure({ error, retry }: { error: unknown; retry: () => void }) {
  if (refusalCode(error) === 'RELEASE_AUTHORITY_UNAVAILABLE') {
    return <Alert severity="info">This is not available in your school's release.</Alert>;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={
        <Button color="inherit" sx={{ minHeight: 48 }} onClick={retry}>
          Retry
        </Button>
      }
    >
      Could not load. Try again.
    </Alert>
  );
}

/** Keyset pages of one read; the cursor is sent only after the first page. */
function useKeysetPages<T>(key: string[], path: string, params: object, enabled = true) {
  return useInfiniteQuery({
    queryKey: key,
    enabled,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const response = await backendApi.get<KeysetPage<T>>(path, {
        params: { ...params, limit: 100, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return response.data;
    },
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : null),
  });
}

function MoreButton({ label, busy, onClick }: { label: string; busy: boolean; onClick: () => void }) {
  return (
    <Button variant="outlined" sx={{ minHeight: 48, alignSelf: 'flex-start' }} disabled={busy} onClick={onClick}>
      {label}
    </Button>
  );
}

export function AssignedAssessmentPicker({ organizationId, selectedId, onPick }: Props) {
  const [periodId, setPeriodId] = useState('');
  const assignments = useKeysetPages<AssessmentAssignment>(
    ['grade-entry-assignments', organizationId],
    '/academic/assessment-assignments',
    { organization_id: organizationId }
  );
  const definitions = useKeysetPages<AssessmentDefinitionVersion>(
    ['grade-entry-definitions', organizationId, periodId],
    '/academic/assessments',
    { organization_id: organizationId, period_id: periodId },
    periodId !== ''
  );

  // A failed later page keeps the loaded choices and is reported below them.
  if (assignments.error && !assignments.data) {
    return <ReadFailure error={assignments.error} retry={() => void assignments.refetch()} />;
  }
  if (!assignments.data) {
    return <CircularProgress size={24} aria-label="Loading your assignments" />;
  }
  const pairs = assignmentPairs(assignments.data.pages.flatMap((p) => p.items));
  if (pairs.length === 0 && !assignments.hasNextPage) {
    return <Typography>You have no assigned subject and class.</Typography>;
  }
  const periods = [
    ...new Map(pairs.flatMap((pair) => pair.periods).map((p) => [p.id, p])).values(),
  ];
  const options = (definitions.data?.pages.flatMap((p) => p.items) ?? []).map((definition) => {
    const key = pairKey(definition.subject_id, definition.cohort_id);
    const pair = pairs.find((candidate) => candidate.key === key);
    return {
      id: definition.definition_id,
      label: `${pair?.label ?? 'Assessment'}: ${definition.component_key} (${definition.assessment_date})`,
    };
  });

  return (
    <Stack spacing={1}>
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <TextField
          select
          label="Period"
          value={periodId}
          onChange={(event) => setPeriodId(event.target.value)}
          sx={{ minWidth: 200 }}
        >
          {periods.map((period) => (
            <MenuItem key={period.id} value={period.id} sx={{ minHeight: 48 }}>
              {period.name}
            </MenuItem>
          ))}
        </TextField>
        {options.length > 0 && (
          <TextField
            select
            label="Your assessments"
            value={options.some((option) => option.id === selectedId) ? selectedId : ''}
            onChange={(event) => {
              const picked = options.find((option) => option.id === event.target.value);
              if (picked) onPick(picked);
            }}
            sx={{ minWidth: 320 }}
          >
            {options.map((option) => (
              <MenuItem key={option.id} value={option.id} sx={{ minHeight: 48 }}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        )}
      </Stack>
      {periodId !== '' && definitions.isLoading && (
        <CircularProgress size={24} aria-label="Loading assessments" />
      )}
      {definitions.error && (
        <ReadFailure error={definitions.error} retry={() => void definitions.refetch()} />
      )}
      {definitions.data && options.length === 0 && !definitions.hasNextPage && (
        <Typography>No assessment is defined for your classes in this period.</Typography>
      )}
      {assignments.error && (
        <ReadFailure error={assignments.error} retry={() => void assignments.fetchNextPage()} />
      )}
      {assignments.hasNextPage && (
        <MoreButton
          label="Load more of your classes"
          busy={assignments.isFetchingNextPage}
          onClick={() => void assignments.fetchNextPage()}
        />
      )}
      {definitions.hasNextPage && (
        <MoreButton
          label="Load more assessments"
          busy={definitions.isFetchingNextPage}
          onClick={() => void definitions.fetchNextPage()}
        />
      )}
    </Stack>
  );
}
