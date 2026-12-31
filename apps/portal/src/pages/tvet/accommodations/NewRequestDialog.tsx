/** Feature 91 FR-023: learner, unit version and adjustment are picked from server lists. */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import {
  enterRequest,
  listLearnerChoices,
  listUnitChoices,
  type LearnerChoice,
} from '@/lib/api/tvet-accommodations';
import { describeCompetencyRefusal } from '../competency-attempts/competency-copy';
import { ReadFailure } from './read-failure';

export function NewRequestDialog({ school, onClose }: { school: string; onClose: () => void }) {
  const client = useQueryClient();
  const [search, setSearch] = useState('');
  const [learner, setLearner] = useState<LearnerChoice | null>(null);
  const [unitId, setUnitId] = useState('');
  const [adjustment, setAdjustment] = useState('');
  const [reason, setReason] = useState('');
  const [intentId] = useState(newAcademicIntentId);
  const learners = useQuery({
    queryKey: ['tvet-accommodations', 'learners', school, search],
    queryFn: () => listLearnerChoices(school, search),
    retry: false,
  });
  const units = useInfiniteQuery({
    queryKey: ['tvet-accommodations', 'units', school],
    queryFn: ({ pageParam }) => listUnitChoices(school, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    retry: false,
  });
  const unitRows = units.data?.pages.flatMap((p) => p.data) ?? [];
  const unit = unitRows.find((u) => u.id === unitId);
  const save = useMutation({
    mutationFn: () =>
      enterRequest({
        organization_id: school,
        student_id: learner?.id ?? '',
        unit_version_id: unitId,
        accommodation_key: adjustment,
        reason: reason.trim(),
        intent_id: intentId,
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['tvet-accommodations', 'requests', school] });
      onClose();
    },
  });
  const ready = learner && unit && adjustment && reason.trim();

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="new-accommodation-title"
    >
      <DialogTitle id="new-accommodation-title">New accommodation request</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {learners.isError && (
            <ReadFailure error={learners.error} onRetry={() => void learners.refetch()} />
          )}
          <Autocomplete
            options={learners.data?.data ?? []}
            value={learner}
            loading={learners.isPending}
            filterOptions={(all) => all}
            getOptionLabel={(s) => `${s.name} (${s.admission_number})`}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            onInputChange={(_event, value, why) => {
              if (why === 'input') setSearch(value.trim());
            }}
            onChange={(_event, value) => setLearner(value)}
            noOptionsText={learners.isError ? 'Learners were not loaded' : 'No learner found'}
            renderInput={(params) => <TextField {...params} label="Learner" />}
          />
          {units.isError && (
            <ReadFailure error={units.error} onRetry={() => void units.refetch()} />
          )}
          <TextField
            select
            label="Unit version"
            value={unitId}
            onChange={(event) => {
              setUnitId(event.target.value);
              setAdjustment('');
            }}
          >
            {unitRows.map((u) => (
              <MenuItem key={u.id} value={u.id}>{`${u.unit_key} version ${u.version_no}`}</MenuItem>
            ))}
          </TextField>
          {units.hasNextPage && (
            <Button sx={{ minHeight: 48 }} onClick={() => void units.fetchNextPage()}>
              More unit versions
            </Button>
          )}
          <TextField
            select
            label="Adjustment"
            value={adjustment}
            disabled={!unit}
            onChange={(event) => setAdjustment(event.target.value)}
            helperText={
              unit && unit.adjustments.length === 0
                ? 'The rule of this unit defines no adjustment.'
                : undefined
            }
          >
            {(unit?.adjustments ?? []).map((a) => (
              <MenuItem
                key={a.key}
                value={a.key}
              >{`${a.key} (${a.component}, ${a.evidence_form})`}</MenuItem>
            ))}
          </TextField>
          <TextField
            label="Reason"
            multiline
            minRows={3}
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            inputProps={{ maxLength: 2000 }}
            helperText="Health information. Only people who may view accommodations can read it."
          />
          {save.isError && (
            <Alert severity="error">{describeCompetencyRefusal(save.error).message}</Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={!ready || save.isPending}
          onClick={() => save.mutate()}
        >
          Save request
        </Button>
      </DialogActions>
    </Dialog>
  );
}
