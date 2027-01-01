/** Feature 31, rule 19: the second person decides. The sender is never offered the decision. */
import { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { listPendingCorrections, markLabel, type PendingCorrection } from '@/lib/api/attendance-corrections';
import { DecisionDialog } from './corrections/DecisionDialog';
import { PagedList } from './corrections/PagedList';

export default function AttendanceCorrectionApprovals() {
  const { user, profile } = useAuth();
  const personKey = `${profile?.tenant_id ?? ''}:${user?.id ?? ''}`;
  return <Approvals key={personKey} personKey={personKey} />;
}

function Approvals({ personKey }: { personKey: string }) {
  const [chosen, setChosen] = useState<{ request: PendingCorrection; decision: 'approve' | 'reject' }>();
  const [reread, setReread] = useState(0);
  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h4" component="h1">Approve attendance corrections</Typography>
      <PagedList key={reread} queryKey={['attendance-correction-requests', personKey, reread]}
        load={listPendingCorrections} empty="No correction is waiting.">
        {(rows) => rows.map((row) => (
          <Stack key={row.request_id} spacing={0.5} sx={{ alignItems: 'flex-start' }}>
            <Typography>
              {row.learner_name}, {row.date}: {markLabel(row.base_status)} to {markLabel(row.status)}
            </Typography>
            <Typography variant="body2">{row.reason}</Typography>
            {row.own_request ? (
              <Typography variant="body2">You sent this. Another person must decide.</Typography>
            ) : (
              <Stack direction="row" spacing={1}>
                <Button sx={{ minHeight: 48 }} onClick={() => setChosen({ request: row, decision: 'approve' })}>
                  Approve {row.learner_name}
                </Button>
                <Button sx={{ minHeight: 48 }} onClick={() => setChosen({ request: row, decision: 'reject' })}>
                  Reject {row.learner_name}
                </Button>
              </Stack>
            )}
          </Stack>
        ))}
      </PagedList>
      {chosen && (
        <DecisionDialog personKey={personKey} request={chosen.request} decision={chosen.decision}
          onClose={() => { setChosen(undefined); setReread((n) => n + 1); }} />
      )}
    </Box>
  );
}
