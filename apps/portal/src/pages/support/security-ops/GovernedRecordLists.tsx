/**
 * Feature 33 FR-029/FR-030: the draft list (with publication by the school's
 * named approver) and the published versions of one governed security record.
 * The server decides who may publish; a refusal is shown as such.
 */
import { useRef, useState } from 'react';
import { Alert, Button, Chip, Paper, Stack, TextField, Typography } from '@mui/material';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import EditNoteOutlinedIcon from '@mui/icons-material/EditNoteOutlined';
import {
  useGovernedDrafts,
  useGovernedPublish,
  useGovernedVersions,
  type GovernedDraft,
  type GovernedFamily,
  type GovernedVersion,
} from '@/hooks/useSecurityGovernedRecords';
import { formatSecurityOpsTime, newSecurityOpsIntentId } from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

export type Describe = (record: GovernedDraft | GovernedVersion) => string;

function PublishDraft({ family, draftId }: { family: GovernedFamily; draftId: string }) {
  const publish = useGovernedPublish(family);
  const [reason, setReason] = useState('');
  // One intent per wording: a retry of the same publication replays it.
  const intent = useRef({ reason: '', id: '' });
  const submit = () => {
    if (intent.current.reason !== reason) intent.current = { reason, id: newSecurityOpsIntentId() };
    publish.mutate({ draftId, intentId: intent.current.id, reason });
  };
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <TextField
        label="Reason for publishing"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        fullWidth
      />
      <SecurityOpsRefusal error={publish.error} title="Not published" />
      <Button
        variant="contained"
        onClick={submit}
        disabled={!reason.trim() || publish.isPending}
        sx={{ minHeight: 48, alignSelf: 'flex-start' }}
      >
        Publish as approver
      </Button>
    </Stack>
  );
}

export function GovernedDraftList({ family, describe }: { family: GovernedFamily; describe: Describe }) {
  const drafts = useGovernedDrafts(family);
  const rows = drafts.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <Typography component="h2" variant="h6" sx={{ mt: 3, mb: 1 }}>
        Drafts
      </Typography>
      {drafts.isLoading && <SecurityOpsLoading label="Loading drafts" />}
      <SecurityOpsRefusal error={drafts.error} title="Could not load" onRetry={() => void drafts.refetch()} />
      {drafts.isSuccess && rows.length === 0 && <SecurityOpsEmpty text="No drafts yet." />}
      <Stack spacing={1}>
        {rows.map((draft) => (
          <Paper key={draft.id} variant="outlined" sx={{ p: 2 }}>
            <Chip
              icon={draft.published ? <CheckCircleOutlinedIcon /> : <EditNoteOutlinedIcon />}
              label={draft.published ? 'Published' : 'Awaiting approval'}
              variant="outlined"
              size="small"
            />
            <Typography sx={{ mt: 1 }}>{describe(draft)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {draft.reason} ({formatSecurityOpsTime(draft.created_at)})
            </Typography>
            {!draft.published && <PublishDraft family={family} draftId={draft.id} />}
          </Paper>
        ))}
      </Stack>
      <SecurityOpsLoadMore
        hasMore={!!drafts.hasNextPage}
        loading={drafts.isFetchingNextPage}
        onMore={() => void drafts.fetchNextPage()}
      />
    </>
  );
}

export function GovernedVersionList({
  family,
  describe,
  recordKind,
}: {
  family: GovernedFamily;
  describe: Describe;
  recordKind?: string;
}) {
  const versions = useGovernedVersions(family, recordKind);
  const rows = versions.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <>
      <Typography component="h2" variant="h6" sx={{ mt: 3, mb: 1 }}>
        Published versions
      </Typography>
      {versions.isLoading && <SecurityOpsLoading label="Loading versions" />}
      <SecurityOpsRefusal error={versions.error} title="Could not load" onRetry={() => void versions.refetch()} />
      {versions.isSuccess && rows.length === 0 && (
        <SecurityOpsEmpty text="Nothing has been published yet." />
      )}
      <Stack spacing={1}>
        {rows.map((row) => (
          <Alert key={row.id} severity="info" icon={<CheckCircleOutlinedIcon fontSize="inherit" />}>
            Version {row.version}: {describe(row)}
          </Alert>
        ))}
      </Stack>
      <SecurityOpsLoadMore
        hasMore={!!versions.hasNextPage}
        loading={versions.isFetchingNextPage}
        onMore={() => void versions.fetchNextPage()}
      />
    </>
  );
}
