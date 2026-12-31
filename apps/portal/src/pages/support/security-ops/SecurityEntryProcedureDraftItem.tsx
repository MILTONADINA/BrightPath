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
  newSecurityOpsIntentId,
  securityOpsSaveFailureText,
} from './security-ops-shared';

export function SecurityEntryProcedureDraftItem({ draft }: { draft: EntryProcedureDraft }) {
  const publish = usePublishEntryProcedure();
  const [reason, setReason] = useState('');
  const [intent, setIntent] = useState<{ key: string; id: string } | null>(null);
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
              const key = reason.trim();
              const id = intent?.key === key ? intent.id : newSecurityOpsIntentId();
              setIntent({ key, id });
              publish.mutate({ draftId: draft.id, intent_id: id, reason: key });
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
