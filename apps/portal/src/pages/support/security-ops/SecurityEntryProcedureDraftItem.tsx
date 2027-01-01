/** Feature 33 FR-029: one draft, with the values that would be published and the publish act. */
import { useState } from 'react';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import {
  usePublishEntryProcedure,
  type EntryProcedureDraft,
} from '@/hooks/useSecurityEntryProcedures';
import { describeEntryProcedure } from './security-entry-procedure-copy';
import {
  formatSecurityOpsTime,
  securityOpsSaveFailureText,
  useSecurityOpsIntents,
} from './security-ops-shared';

export function SecurityEntryProcedureDraftItem({
  draft,
  newest,
}: {
  draft: EntryProcedureDraft;
  newest: boolean;
}) {
  const publish = usePublishEntryProcedure();
  const intentFor = useSecurityOpsIntents();
  const [reason, setReason] = useState('');
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Typography variant="body2">{describeEntryProcedure(draft)}</Typography>
      <Typography variant="caption" color="text.secondary">
        Drafted {formatSecurityOpsTime(draft.created_at)}: {draft.reason}
      </Typography>
      {draft.published ? (
        <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center' }}>
          <CheckCircleOutlineIcon fontSize="small" />
          <Typography variant="body2">Published</Typography>
        </Stack>
      ) : !newest ? (
        <Typography variant="body2" sx={{ mt: 1 }}>
          Replaced by a newer draft.
        </Typography>
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
          <TextField
            label="Reason for publishing"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            fullWidth
          />
          <Button
            variant="outlined"
            disabled={!reason.trim() || publish.isPending}
            onClick={() => {
              const content = { draftId: draft.id, reason: reason.trim() };
              publish.mutate({ ...content, intent_id: intentFor(content) });
            }}
            sx={{ minHeight: 48 }}
          >
            Publish
          </Button>
        </Stack>
      )}
      {publish.isError && (
        <Alert severity="error" role="alert" sx={{ mt: 1 }}>
          {securityOpsSaveFailureText(publish.error)}
        </Alert>
      )}
    </Paper>
  );
}
