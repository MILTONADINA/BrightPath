import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  List,
  ListItem,
  ListItemText,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { intentFor, type IntentSlot } from '@/lib/domain-persistence/intent-id';
import {
  approveDutyDraft,
  draftDutyRules,
  fetchDutyRuleDrafts,
  publishDutyDraft,
  type DutyPair,
  type DutyRuleDraft,
} from '@/lib/api/duty-rules';
import { LoadFailure, SaveFailure } from './CatalogueErrors';

/** One "first, second" pair per line. A line without both halves gives null. */
function pairsOf(text: string): DutyPair[] | null {
  const lines = text.split('\n').filter((line) => line.trim());
  const pairs = lines.map((line) => line.split(',').map((part) => part.trim()));
  if (!pairs.every((parts) => parts.length === 2 && parts[0] && parts[1])) return null;
  return pairs.map(([operation_a, operation_b]) => ({ operation_a, operation_b }));
}

function stateOf(draft: DutyRuleDraft): string {
  if (draft.publication) return `Published as version ${draft.publication.version_no}`;
  return draft.approval ? 'Approved, not published' : 'Draft, not approved';
}

export default function DutyRulesPage() {
  const { getCurrentOrganizationId } = useAuth();
  const school = getCurrentOrganizationId();
  if (!school) return <Alert severity="warning">No school is selected for this account.</Alert>;
  return <Workspace key={school} school={school} />;
}

function Workspace({ school }: { school: string }) {
  const queryClient = useQueryClient();
  const [cursor, setCursor] = useState<string>();
  const [text, setText] = useState('');
  const [reason, setReason] = useState('');
  // A retry of the same request keeps its reference, so a lost answer is not applied twice.
  const draftIntent = useRef<IntentSlot | null>(null);
  const approveIntent = useRef<IntentSlot | null>(null);
  const publishIntent = useRef<IntentSlot | null>(null);
  const drafts = useQuery({
    queryKey: ['duty-rule-drafts', school, cursor ?? ''],
    queryFn: () => fetchDutyRuleDrafts(school, cursor),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['duty-rule-drafts', school] });
  const pairs = pairsOf(text);

  const draft = useMutation({
    mutationFn: async (input: { base_version: number; pairs: DutyPair[] }) => {
      const body = { organization_id: school, reason: reason.trim(), ...input };
      draftIntent.current = intentFor(draftIntent.current, JSON.stringify(body));
      await draftDutyRules({ ...body, intent_id: draftIntent.current.intentId });
    },
    onSuccess: async () => {
      draftIntent.current = null;
      setReason('');
      setText('');
      await refresh();
    },
  });
  const approve = useMutation({
    mutationFn: (id: string) => {
      approveIntent.current = intentFor(approveIntent.current, id);
      return approveDutyDraft(id, school, approveIntent.current.intentId);
    },
    onSuccess: refresh,
  });
  const publish = useMutation({
    mutationFn: (id: string) => {
      publishIntent.current = intentFor(publishIntent.current, id);
      return publishDutyDraft(id, school, publishIntent.current.intentId);
    },
    onSuccess: refresh,
  });

  return (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Typography variant="h5" component="h1">
        Duty rules
      </Typography>
      <TextField
        multiline
        minRows={3}
        label="Pairs that one person must not hold"
        helperText="One pair on each line: first duty, second duty. The list replaces the published one."
        value={text}
        onChange={(event) => setText(event.target.value)}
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
        disabled={!pairs?.length || !reason.trim() || draft.isPending || !drafts.data}
        onClick={() => {
          if (pairs && drafts.data)
            draft.mutate({ base_version: drafts.data.current_version, pairs });
        }}
      >
        Save draft
      </Button>
      <SaveFailure error={draft.error} />
      <SaveFailure error={approve.error} />
      <SaveFailure error={publish.error} />
      {drafts.isLoading && <Skeleton aria-label="Loading drafts" />}
      {drafts.isError && <LoadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />}
      {drafts.data?.items.length === 0 && <Typography>No drafts yet.</Typography>}
      <List>
        {drafts.data?.items.map((row) => (
          <ListItem
            key={row.id}
            secondaryAction={
              row.publication ? null : (
                <Button
                  sx={{ minHeight: 48 }}
                  disabled={approve.isPending || publish.isPending}
                  onClick={() => (row.approval ? publish : approve).mutate(row.id)}
                >
                  {row.approval ? 'Publish' : 'Approve'}
                </Button>
              )
            }
          >
            <ListItemText
              primary={row.pairs.map((p) => `${p.operation_a} with ${p.operation_b}`).join('; ')}
              secondary={`${stateOf(row)}. ${row.reason}`}
            />
          </ListItem>
        ))}
      </List>
      {drafts.data?.next_cursor && (
        <Button
          sx={{ minHeight: 48 }}
          onClick={() => setCursor(drafts.data.next_cursor ?? undefined)}
        >
          Next page
        </Button>
      )}
    </Stack>
  );
}
