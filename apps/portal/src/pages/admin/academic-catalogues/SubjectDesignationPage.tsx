import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useSubjects } from '@/hooks/queries/useSubjectCatalog';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import {
  draftSubjectDesignation,
  fetchSubjectDesignations,
  publishSubjectDesignation,
} from '@/lib/api/subject-designation';
import { LoadFailure, SaveFailure } from './CatalogueErrors';

/** The published version of this code, read across every page of drafts. */
async function publishedVersionOf(school: string, code: string): Promise<number> {
  let version = 0;
  let cursor: string | undefined;
  do {
    const page = await fetchSubjectDesignations(school, cursor);
    for (const row of page.data) {
      if (row.subject_code === code) version = Math.max(version, row.published_version ?? 0);
    }
    cursor = page.meta.nextCursor ?? undefined;
  } while (cursor);
  return version;
}

export default function SubjectDesignationPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  if (!school) return <Alert severity="warning">No school is selected for this account.</Alert>;
  return <Workspace key={school} school={school} />;
}

function Workspace({ school }: { school: string }) {
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<string>();
  const [code, setCode] = useState('');
  const [isCore, setIsCore] = useState(true);
  const [reason, setReason] = useState('');
  const subjects = useSubjects();
  // A retry of the same request keeps its reference, so a lost answer is not applied twice.
  const draftIntent = useRef<IntentSlot | null>(null);
  const publishIntent = useRef<IntentSlot | null>(null);
  const drafts = useQuery({
    queryKey: ['subject-designations', school, cursor ?? ''],
    queryFn: () => fetchSubjectDesignations(school, cursor),
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['subject-designations', school] });
  const draft = useMutation({
    mutationFn: async () => {
      const body = {
        organization_id: school,
        subject_code: code,
        is_core: isCore,
        base_version: await publishedVersionOf(school, code),
        reason: reason.trim(),
      };
      draftIntent.current = intentFor(draftIntent.current, JSON.stringify(body));
      await draftSubjectDesignation(body, draftIntent.current.intentId);
    },
    onSuccess: async () => {
      draftIntent.current = null;
      setReason('');
      await refresh();
    },
  });
  const publish = useMutation({
    mutationFn: (draftId: string) => {
      publishIntent.current = intentFor(publishIntent.current, draftId);
      return publishSubjectDesignation(draftId, school, publishIntent.current.intentId);
    },
    onSuccess: refresh,
  });
  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">
        Core subjects
      </Typography>
      {subjects.isError && (
        <LoadFailure error={subjects.error} onRetry={() => void subjects.refetch()} />
      )}
      <TextField
        select
        label="Subject"
        value={code}
        onChange={(event) => setCode(event.target.value)}
      >
        {(subjects.data ?? []).map((subject) => (
          <MenuItem key={subject.id} value={subject.code ?? ''}>
            {subject.name}
          </MenuItem>
        ))}
      </TextField>
      <FormControlLabel
        control={
          <Checkbox checked={isCore} onChange={(event) => setIsCore(event.target.checked)} />
        }
        label="This is a core subject"
      />
      <TextField
        label="Reason"
        value={reason}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        onChange={(event) => setReason(event.target.value)}
      />
      <Button
        variant="contained"
        sx={{ minHeight: 48 }}
        disabled={!code || !reason.trim() || draft.isPending || !drafts.data}
        onClick={() => draft.mutate()}
      >
        Save draft
      </Button>
      <SaveFailure error={draft.error} />
      <SaveFailure error={publish.error} />
      {drafts.isLoading && <Skeleton aria-label="Loading drafts" />}
      {drafts.isError && <LoadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />}
      {drafts.data?.data.length === 0 && <Typography>No drafts yet.</Typography>}
      <List>
        {drafts.data?.data.map((row) => (
          <ListItem
            key={row.id}
            secondaryAction={
              row.published_version === null ? (
                <Button
                  sx={{ minHeight: 48 }}
                  disabled={publish.isPending}
                  onClick={() => publish.mutate(row.id)}
                >
                  Publish
                </Button>
              ) : null
            }
          >
            <ListItemText
              primary={`${row.subject_code}: ${row.is_core ? 'core' : 'not core'}`}
              secondary={
                row.published_version === null
                  ? 'Draft'
                  : `Published as version ${row.published_version}`
              }
            />
          </ListItem>
        ))}
      </List>
      {drafts.data?.meta.nextCursor && (
        <Button
          sx={{ minHeight: 48 }}
          onClick={() => setCursor(drafts.data.meta.nextCursor ?? undefined)}
        >
          Next page
        </Button>
      )}
    </Stack>
  );
}
