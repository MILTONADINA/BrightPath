import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import { refusalCode } from '../lifecycle-screen-shared';
import { DENIED_COPY, OFFLINE_COPY } from '../lifecycle-screen-shared';
import LifecycleTimelineList from '../platform/LifecycleTimelineList';
import { timelineQueryKey } from '../platform/LifecycleTimelineList.helpers';
import TenantCancellationDialog, { type CancellationResult } from '../platform/TenantCancellationDialog';
import { formatInstant, platformRefusalMessage, UUID_PATTERN } from '../platform/platform-lifecycle-shared';
import OwnerStepUpGate from './OwnerStepUpGate';
import RecordedCancellation, { type ScheduledCancellation } from './RecordedCancellation';
import { useStepUpLapse } from './step-up-lapse';
import { useOnline } from './organization-screen-shared';

export function ServiceHistoryPage() {
  return <OwnerServicePage action="history" />;
}

export function CancelServicePage() {
  return <OwnerServicePage action="cancel" />;
}

function OwnerServicePage({ action }: { action: 'history' | 'cancel' }) {
  const { getCurrentTenantId, isLoading } = useAuth();
  const tenantId = getCurrentTenantId();
  const online = useOnline();
  return (
    <Stack spacing={2} sx={{ p: 3, maxWidth: 880 }}>
      <Typography component="h1" variant="h4">
        {action === 'history' ? 'Service history' : 'Cancel service'}
      </Typography>
      {isLoading ? <Skeleton aria-label="Loading organization" /> : !tenantId ? (
        <Alert severity="info">{DENIED_COPY}</Alert>
      ) : (
        <OwnerStepUpGate key={tenantId}>
          {!online && <Alert severity="warning">{OFFLINE_COPY}</Alert>}
          {action === 'history' ? (
            <LifecycleTimelineList tenantId={tenantId} online={online} />
          ) : (
            <OwnerCancellation tenantId={tenantId} online={online} />
          )}
        </OwnerStepUpGate>
      )}
    </Stack>
  );
}

function OwnerCancellation({ tenantId, online }: { tenantId: string; online: boolean }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<CancellationResult | null>(null);
  const client = useQueryClient();
  const lapsed = useStepUpLapse();
  const details = useQuery({
    queryKey: ['owner-cancellation', tenantId],
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data } = await backendApi.get<{
        tenant_id: string; tenant_name: string; subscription_id: string | null;
        policy_version: number | null; earliest_effective_at: string | null; retained_paths: string[];
        notice_ends_at: string | null; appeal_ends_at: string | null;
        scheduled?: ScheduledCancellation | null;
      }>(`/platform/tenants/${tenantId}/cancellations`);
      if (data.tenant_id !== tenantId) return null;
      if (data.subscription_id === null) return { subscriptionId: null };
      if (data.scheduled) return { scheduled: data.scheduled };
      if (!UUID_PATTERN.test(data.subscription_id) || !data.tenant_name.trim() || !data.policy_version ||
          ![data.earliest_effective_at, data.notice_ends_at, data.appeal_ends_at]
            .every((at) => Number.isFinite(Date.parse(at ?? '')))) return null;
      return { name: data.tenant_name, subscriptionId: data.subscription_id, version: data.policy_version,
        earliest: data.earliest_effective_at as string, noticeEnds: data.notice_ends_at as string,
        appealEnds: data.appeal_ends_at as string, retained: data.retained_paths };
    },
  });

  const readError = details.error;
  useEffect(() => {
    if (readError) lapsed(readError);
    // One report per refused read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readError]);

  if (result) return (
    <Alert severity="success" role="status">
      Cancellation recorded. Notice ends {formatInstant(result.notice_ends_at)} and appeals close{' '}
      {formatInstant(result.appeal_ends_at)}. Service ends {formatInstant(result.effective_at)}.
      Data is kept. Reactivation is possible until {formatInstant(result.reactivation_eligible_until)}.
      Billing stop: {result.billing_stop_state}.
    </Alert>
  );
  if (details.isPending) return <Skeleton aria-label="Loading subscription" />;
  if (details.isError) return <Alert severity="error">
    {refusalCode(details.error) === 'TENANT.CANCELLATION.POLICY_UNAVAILABLE'
      ? 'Cancellation is unavailable until your institution publishes one current approved policy.'
      : platformRefusalMessage(details.error)}
  </Alert>;
  if (!details.data) return <Alert severity="info">{DENIED_COPY}</Alert>;
  if (details.data.scheduled) {
    return (
      <RecordedCancellation
        tenantId={tenantId}
        cancellation={details.data.scheduled}
        online={online}
        onWithdrawn={() => { void client.invalidateQueries({ queryKey: timelineQueryKey(tenantId) }); }}
      />
    );
  }
  const { name, subscriptionId, version, earliest, noticeEnds, appealEnds, retained } = details.data;
  if (!subscriptionId) return <Alert severity="info">There is no subscription to cancel.</Alert>;
  return (
    <Stack spacing={2} alignItems="flex-start">
      <Typography>Review the approved cancellation policy for {name} before continuing. Cancelling service does not delete data.</Typography>
      <Button variant="outlined" disabled={!online} onClick={() => setOpen(true)}>Review cancellation</Button>
      {open && (
        <TenantCancellationDialog
          key={subscriptionId}
          open
          tenantId={tenantId}
          tenantName={name}
          subscriptionId={subscriptionId}
          review={{ version, earliest, noticeEnds, appealEnds, retained }}
          onClose={() => setOpen(false)}
          onDone={(recorded) => {
            setOpen(false);
            setResult(recorded);
            void client.invalidateQueries({ queryKey: timelineQueryKey(tenantId) });
          }}
        />
      )}
    </Stack>
  );
}
