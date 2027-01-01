/**
 * Feature 33 AC-J130-2: a named person reads the school's round assignments and
 * revokes one. New assignments are not offered: a guard round records no school,
 * so there is no list of this school's rounds to choose from.
 */
import { useState } from 'react';
import { Alert, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import {
  useRevokeRoundAppointment,
  useRoundAppointments,
  type RoundAppointment,
} from '@/hooks/useSecurityRoundAppointments';
import {
  formatSecurityOpsTime,
  newSecurityOpsIntentId,
  securityOpsSaveFailureText,
} from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

const REFERENCE = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/;

function AppointmentItem({ item }: { item: RoundAppointment }) {
  const revoke = useRevokeRoundAppointment();
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [intent, setIntent] = useState<{ key: string; id: string } | null>(null);
  const label = `${formatSecurityOpsTime(item.window_start)} to ${formatSecurityOpsTime(item.window_end)}`;
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, listStyle: 'none' }}>
      <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
      <Typography variant="body2">Checkpoints: {item.required_checkpoints.join(', ')}</Typography>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {item.revoked ? (
          <BlockIcon fontSize="small" />
        ) : (
          <CheckCircleOutlineIcon fontSize="small" />
        )}
        <Typography variant="body2">{item.revoked ? 'Revoked' : 'Assigned'}</Typography>
      </Stack>
      {!item.revoked && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
          <TextField
            label="Reason reference"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            helperText="The reviewed document's reference, such as plan-1."
          />
          <TextField
            label="Evidence reference"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
          />
          <Button
            variant="outlined"
            color="error"
            disabled={!REFERENCE.test(reason) || !REFERENCE.test(evidence) || revoke.isPending}
            onClick={() => {
              const key = `${reason} ${evidence}`;
              const id = intent?.key === key ? intent.id : newSecurityOpsIntentId();
              setIntent({ key, id });
              revoke.mutate({
                assignmentId: item.id,
                id,
                reason_reference: reason,
                evidence_reference: evidence,
              });
            }}
            sx={{ minHeight: 48 }}
          >
            Revoke
          </Button>
        </Stack>
      )}
      {revoke.isError && (
        <Alert severity="error" role="alert" sx={{ mt: 1 }}>
          {securityOpsSaveFailureText(revoke.error)}
        </Alert>
      )}
    </Paper>
  );
}

export default function SecurityRoundAppointments() {
  const list = useRoundAppointments();
  const items = list.data?.pages.flatMap((p) => p.data) ?? [];
  return (
    <SecurityOpsPage
      title="Round assignments"
      description="Guard round assignments of your school, for the person the school named for them."
      errors={[list.error]}
    >
      <Alert severity="info" role="note" sx={{ my: 2 }}>
        New assignments cannot be made here yet: guard rounds record no school, so there is no list
        of rounds to choose from.
      </Alert>
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading round assignments" />
      ) : list.error && items.length === 0 ? (
        <SecurityOpsRefusal load error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <SecurityOpsEmpty text="No rounds have been assigned." />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {items.map((item) => (
            <AppointmentItem key={item.id} item={item} />
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
    </SecurityOpsPage>
  );
}
