/**
 * Feature 33 AC-J133-2: the appointed person records the next decision. The
 * portal cannot know who is appointed, so the server decides and its refusal is
 * shown. The predecessor is the newest decision read, never typed.
 */
import { useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import LockOpenIcon from '@mui/icons-material/LockOpen';
import { useRecordSafetyDecision, type SafetyDecision } from '@/hooks/useSecurityFacilities';
import { newSecurityOpsIntentId, securityOpsRefusalText } from './security-ops-shared';

export function SecuritySafetyDecisionForm({
  orderId,
  latestId,
}: {
  orderId: string;
  latestId?: string;
}) {
  const record = useRecordSafetyDecision(orderId);
  // One intent per choice and predecessor, so a retry is the same request.
  const [intent, setIntent] = useState<{ key: string; id: string } | null>(null);
  const send = (decision: SafetyDecision['decision']) => {
    const key = `${decision}:${latestId ?? ''}`;
    const id = intent?.key === key ? intent.id : newSecurityOpsIntentId();
    setIntent({ key, id });
    record.mutate({ id, decision, ...(latestId ? { supersedes_id: latestId } : {}) });
  };
  return (
    <>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2 }}>
        <Button
          variant="outlined"
          color="error"
          startIcon={<BlockIcon />}
          disabled={record.isPending}
          onClick={() => send('not_safe')}
          sx={{ minHeight: 48 }}
        >
          Stop use
        </Button>
        <Button
          variant="outlined"
          startIcon={<LockOpenIcon />}
          disabled={record.isPending}
          onClick={() => send('site_safe')}
          sx={{ minHeight: 48 }}
        >
          Release for use
        </Button>
      </Stack>
      {record.isError && (
        <Alert severity="error" role="alert" sx={{ mt: 2 }}>
          {securityOpsRefusalText(record.error)}
        </Alert>
      )}
    </>
  );
}
