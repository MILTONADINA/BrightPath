import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Checkbox, FormControlLabel, List, ListItem, ListItemText, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCatalogueIntent } from './useCatalogueIntent';
import {
  draftSubjectDesignation,
  fetchSubjectDesignations,
  publishSubjectDesignation,
} from '@/lib/api/subject-designation';
import { LoadFailure, SaveFailure } from './CatalogueErrors';
import { CohortPicker } from './CohortPicker';
import type { CohortKind, SubjectDesignationDraft } from '@/lib/api/subject-designation';

/** A series is one subject for one grade level or programme. */
const seriesOf = (row: Pick<SubjectDesignationDraft, 'subject_code' | 'grade_level_id' | 'program_id'>) =>
  `${row.subject_code}|${row.grade_level_id ?? ''}|${row.program_id ?? ''}`;

export default function SubjectDesignationPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  if (!school) return <Alert severity="warning">No school is selected for this account.</Alert>;
  return <Workspace key={school} school={school} />;
}

function Workspace({ school }: { school: string }) {
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [isCore, setIsCore] = useState(true);
  const [reason, setReason] = useState('');
  const [kind, setKind] = useState<CohortKind>('grade_level');
  const [cohort, setCohort] = useState('');
  const [effective, setEffective] = useState('');

  const drafts = useQuery({
    queryKey: ['subject-designations', school],
    queryFn: () => fetchSubjectDesignations(school),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['subject-designations', school] });
  const target = {
    ...(kind === 'grade_level' ? { grade_level_id: cohort } : { program_id: cohort }),
  };
  const series = seriesOf({ subject_code: code, grade_level_id: null, program_id: null, ...target });
  // The newest published version of this series among the loaded drafts; the server refuses a stale one.
  const baseVersion = Math.max(
    0,
    ...(drafts.data?.data ?? [])
      .filter((row) => seriesOf(row) === series)
      .map((row) => row.published_version ?? 0),
  );
  const saveIntent = useCatalogueIntent();
  const publishIntent = useCatalogueIntent();
  const draft = useMutation({
    mutationFn: () => {
      const body = { organization_id: school, subject_code: code, is_core: isCore, base_version: baseVersion, reason: reason.trim(), ...target, effective_from: effective };
      return saveIntent(body, intent => draftSubjectDesignation(body, intent));
    },
    onSuccess: async () => {
      setReason('');
      await refresh();
    },
  });
  const publish = useMutation({
    mutationFn: (draftId: string) => publishIntent({school, draftId}, intent => publishSubjectDesignation(draftId, school, intent)),
    onSuccess: refresh,
  });
  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">Core subjects</Typography>
      {drafts.data?.subjectsOverflow ? <Alert severity="warning">More than 100 active subjects. Drafting is unavailable until the picker can show the complete list.</Alert> : drafts.data?.subjects.length === 0 && <Typography>Add active subjects to the school catalogue to draft a designation.</Typography>}
      <TextField select label="Subject" value={code} onChange={(event) => setCode(event.target.value)}>
        {(drafts.data?.subjects ?? []).map((subject) => (
          <MenuItem key={subject.code} value={subject.code}>{subject.name}</MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="Applies to"
        value={kind}
        onChange={(event) => {
          setKind(event.target.value as CohortKind);
          setCohort('');
        }}
      >
        <MenuItem value="grade_level">A grade level</MenuItem>
        <MenuItem value="program">A programme</MenuItem>
      </TextField>
      <CohortPicker key={`${school}:${kind}`} school={school} kind={kind} value={cohort} onChange={setCohort} />
      <TextField
        label="Effective from"
        type="date"
        value={effective}
        slotProps={{ inputLabel: { shrink: true } }}
        onChange={(event) => setEffective(event.target.value)}
      />
      <FormControlLabel
        control={<Checkbox checked={isCore} onChange={(event) => setIsCore(event.target.checked)} />}
        label="This is a core subject"
      />
      <TextField label="Reason" value={reason} slotProps={{ htmlInput: { maxLength: 500 } }} onChange={(event) => setReason(event.target.value)} />
      <Button
        variant="contained"
        sx={{ minHeight: 48 }}
        disabled={!drafts.data?.subjects.some(subject => subject.code === code) || !reason.trim() || !cohort || !effective || draft.isPending || !drafts.data}
        onClick={() => draft.mutate()}
      >
        Save draft
      </Button>
      <SaveFailure error={draft.error} />
      <SaveFailure error={publish.error} />
      {drafts.isLoading && <Skeleton aria-label="Loading drafts" />}
      {drafts.isError && <LoadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />}
      {drafts.data?.data.length === 0 && <Typography>No drafts yet. Choose a subject and save a draft.</Typography>}
      <List>
        {drafts.data?.data.map((row) => (
          <ListItem
            key={row.id}
            secondaryAction={
              drafts.isSuccess && !drafts.isFetching && row.published_version === null && row.effective_from !== null && drafts.data.data.find(item => seriesOf(item) === seriesOf(row))?.id === row.id ? (
                <Button sx={{ minHeight: 48 }} disabled={publish.isPending} onClick={() => publish.mutate(row.id)}>
                  Publish
                </Button>
              ) : null
            }
          >
            <ListItemText
              primary={`${row.subject_code}: ${row.is_core ? 'core' : 'optional'}`}
              secondary={[
                row.cohort_name ?? 'Whole school',
                row.effective_from ? `from ${row.effective_from.slice(0, 10)}` : null,
                row.published_version === null ? 'Draft' : `Published as version ${row.published_version}`,
              ].filter(Boolean).join(' · ')}
            />
          </ListItem>
        ))}
      </List>
    </Stack>
  );
}
