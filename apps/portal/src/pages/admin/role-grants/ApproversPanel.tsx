/**
 * FR-073: every approver family the server lists, who is named for it, and naming or withdrawing after the role-grant
 * step-up. The server authorizes each call; its refusal is shown with its code.
 */
import { useEffect, useState } from 'react';
import { BlockOutlined } from '@mui/icons-material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { ApproverNameDialog, ApproverWithdrawDialog } from './ApproverDialogs';
import { GrantRequestStatus } from './GrantRequestStatus';
import {
  approverError,
  familyLabel,
  fetchSchoolApprovers,
  isDefiniteApproverRefusal,
  sendApproverRequest,
  type ApproverRequest,
  type Nomination,
} from './approvers-api';

const day = (instant: string) => new Date(instant).toLocaleDateString();
const nameOf = (nomination: Nomination) => nomination.person_name || 'A person with no name on file';

export function ApproversPanel({ school, canWithdraw }: { school: string; canWithdraw: boolean }) {
  const { profile } = useAuth();
  const { runWithStepUp } = useStepUp();
  const queryClient = useQueryClient();
  const [online, setOnline] = useState(navigator.onLine);
  const [filter, setFilter] = useState('');
  const [naming, setNaming] = useState<string | null>(null);
  const [withdrawing, setWithdrawing] = useState<Nomination | null>(null);
  const [lastRequest, setLastRequest] = useState<ApproverRequest | null>(null);
  const [notice, setNotice] = useState('');
  useUnsavedInputGuard(!!lastRequest, JSON.stringify(lastRequest));
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  const approvers = useQuery({
    queryKey: ['approvers', profile?.tenant_id, school],
    queryFn: () => fetchSchoolApprovers(school),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: (request: ApproverRequest) =>
      runWithStepUp('ROLE_GRANT', () => {
        if (!navigator.onLine) throw new Error('Offline');
        return sendApproverRequest(school, request);
      }),
    retry: false,
    onSuccess: (_result, request) => {
      setLastRequest(null);
      setNotice(request.kind === 'name' ? 'Approver named.' : 'Approver withdrawn.');
      void queryClient.invalidateQueries({ queryKey: ['approvers'] });
    },
  });
  const pending = !!lastRequest;
  const submit = (request: ApproverRequest) => {
    setNotice('');
    setNaming(null);
    setWithdrawing(null);
    setLastRequest(request);
    mutation.mutate(request);
  };
  const current = (approvers.data?.items ?? []).filter((n) => n.state !== 'ENDED' && n.state !== 'WITHDRAWN');
  const families = (approvers.data?.families ?? []).filter((family) =>
    familyLabel(family).toLowerCase().includes(filter.trim().toLowerCase())
  );
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h5" component="h2">
          Approvers
        </Typography>
        <Typography>
          An approval needs a person this school has named. You cannot name yourself. Changes need a connection and
          your password and code.
        </Typography>
        {!online && <Alert severity="warning">Approver changes need a connection. Reconnect before retrying.</Alert>}
        <GrantRequestStatus
          notice={notice}
          error={mutation.isError ? approverError(mutation.error) : null}
          busy={mutation.isPending}
          pending={pending}
          online={online}
          canCorrect={isDefiniteApproverRefusal(mutation.error)}
          onRetry={() => lastRequest && mutation.mutate(lastRequest)}
          onCorrect={() => {
            mutation.reset();
            setLastRequest(null);
          }}
        />
        {approvers.isLoading && <Skeleton role="status" aria-label="Loading approvers" />}
        {approvers.isError && (
          <Alert severity="error">
            {approverError(approvers.error)} <Button onClick={() => void approvers.refetch()}>Retry</Button>
          </Alert>
        )}
        {approvers.data && (
          <>
            <TextField label="Find a family" value={filter} onChange={(e) => setFilter(e.target.value)} />
            {families.length === 0 && <Typography>No family matches.</Typography>}
            <Stack component="ul" spacing={2} sx={{ listStyle: 'none', p: 0, m: 0 }}>
              {families.map((family) => {
                const named = current.filter((n) => n.family === family);
                const label = familyLabel(family);
                return (
                  <Box component="li" key={family} sx={{ borderBottom: 1, borderColor: 'divider', pb: 2 }}>
                    <Typography variant="subtitle1" component="h3">
                      {label}
                    </Typography>
                    {named.length === 0 && <Typography color="text.secondary">Nobody is named</Typography>}
                    {named.map((n) => (
                      <Stack key={n.id} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                        <Typography>
                          {nameOf(n)}
                          {n.state === 'SCHEDULED' ? `, from ${day(n.effective_from)}` : ''}
                          {n.effective_to ? `, until ${day(n.effective_to)}` : ''}
                        </Typography>
                        {n.state === 'NOT_ACTIVE' && <Chip size="small" icon={<BlockOutlined />} label="Not active" />}
                        {canWithdraw && (
                          <Button disabled={!online || pending} onClick={() => setWithdrawing(n)}>
                            Withdraw {nameOf(n)}
                          </Button>
                        )}
                      </Stack>
                    ))}
                    <Button
                      variant="outlined"
                      disabled={!online || pending}
                      aria-label={`Name an approver for ${label}`}
                      onClick={() => setNaming(family)}
                    >
                      Name an approver
                    </Button>
                  </Box>
                );
              })}
            </Stack>
          </>
        )}
        {naming && (
          <ApproverNameDialog
            school={school}
            family={naming}
            familyName={familyLabel(naming)}
            self={profile?.id ?? ''}
            onClose={() => setNaming(null)}
            onConfirm={(body) => submit({ kind: 'name', body: { intent_id: newIntentId(), family: naming, ...body } })}
          />
        )}
        {withdrawing && (
          <ApproverWithdrawDialog
            personName={nameOf(withdrawing)}
            onClose={() => setWithdrawing(null)}
            onConfirm={(reason) =>
              submit({
                kind: 'withdraw',
                id: withdrawing.id,
                body: { intent_id: newIntentId(), family: withdrawing.family, reason },
              })
            }
          />
        )}
      </Stack>
    </Box>
  );
}
