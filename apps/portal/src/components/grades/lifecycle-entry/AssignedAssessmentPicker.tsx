/**
 * BP-GRADE-DRAFT-001: the teacher picks one of their own assigned assessments instead of typing
 * an id. Periods come from the caller's live assignments (GET /academic/assessment-assignments);
 * the definitions of a period are limited by the backend to the caller's subject/cohort pairs
 * (GET /academic/assessments). A failed read is never shown as an empty list (INV-TRUTH-001).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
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

const MORE_NOTICE = 'Only the first 100 are listed. Use the Assessment ID for any other.';

export function AssignedAssessmentPicker({ organizationId, selectedId, onPick }: Props) {
  const [periodId, setPeriodId] = useState('');
  const assignments = useQuery({
    queryKey: ['grade-entry-assignments', organizationId],
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentAssignment>>(
        '/academic/assessment-assignments',
        { params: { organization_id: organizationId, limit: 100 } }
      );
      return response.data;
    },
  });
  const definitions = useQuery({
    queryKey: ['assessment-definitions', organizationId, periodId],
    enabled: periodId !== '',
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentDefinitionVersion>>(
        '/academic/assessments',
        { params: { organization_id: organizationId, period_id: periodId, limit: 100 } }
      );
      return response.data;
    },
  });

  if (assignments.error) {
    return <ReadFailure error={assignments.error} retry={() => void assignments.refetch()} />;
  }
  if (!assignments.data) {
    return <CircularProgress size={24} aria-label="Loading your assignments" />;
  }
  const pairs = assignmentPairs(assignments.data.items);
  if (pairs.length === 0) {
    return <Typography>You have no assigned subject and class.</Typography>;
  }
  const periods = [
    ...new Map(pairs.flatMap((pair) => pair.periods).map((p) => [p.id, p])).values(),
  ];
  const options = (definitions.data?.items ?? []).map((definition) => {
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
      {definitions.data && options.length === 0 && (
        <Typography>No assessment is defined for your classes in this period.</Typography>
      )}
      {(assignments.data.has_more || definitions.data?.has_more) && (
        <Typography variant="body2">{MORE_NOTICE}</Typography>
      )}
    </Stack>
  );
}
