/**
 * Platform admin: one tenant's lifecycle (feature 36 US-36.3, with FR-006,
 * FR-010, FR-018, FR-019 and FR-020 actions). Restrict, suspend, cancel and
 * delete are separate, separately worded transitions so they are never
 * confused: restriction lives on its own screen, suspension stops only mapped
 * operations, cancellation ends service without removing data, and the
 * deletion plan is a dry run whose execution is not enabled. The server
 * enforces every grant; this screen only renders its answers.
 */
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { OFFLINE_COPY, isDenied } from '../lifecycle-screen-shared';
import DeletionPlanViewer from './DeletionPlanViewer';
import EntitlementSuspensionDialog, { type SuspensionMode } from './EntitlementSuspensionDialog';
import LifecycleTimelineList from './LifecycleTimelineList';
import { timelineQueryKey } from './LifecycleTimelineList.helpers';
import SubscriptionActivationDialog from './SubscriptionActivationDialog';
import TenantCancellationDialog from './TenantCancellationDialog';
import TrialStartDialog from './TrialStartDialog';
import { DENIED_COPY, UUID_PATTERN, formatInstant, platformRefusalMessage, useOnline } from './platform-lifecycle-shared';

type OpenDialog =
  | { kind: 'activate' }
  | { kind: 'trial' }
  | { kind: 'suspension'; mode: SuspensionMode; suspensionId?: string }
  | { kind: 'cancel' }
  | null;

export default function PlatformTenantLifecyclePage() {
  const { id: tenantId = '' } = useParams<{ id: string }>();
  const online = useOnline();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const validId = UUID_PATTERN.test(tenantId);
  // INV-AUTHZ-343: the link shows only while the projection admits that page's operation.
  const mayInvite = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/administrator-invitations']);
  const mayRestrict = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/restriction']);

  const tenant = useQuery({
    queryKey: ['platform', 'tenant', tenantId],
    enabled: validId,
    retry: false,
    queryFn: async () => {
      const response = await backendApi.get<{ id: string; name?: string | null }>(`/platform/tenants/${tenantId}`);
      return response.data;
    },
  });
  const tenantName = tenant.data?.name?.trim() ?? '';

  useEffect(() => {
    if (notice) noticeRef.current?.focus();
  }, [notice]);

  const recorded = (message: string) => {
    setDialog(null);
    setNotice(message);
    void queryClient.invalidateQueries({ queryKey: timelineQueryKey(tenantId) });
  };

  if (!validId) {
    return <Alert severity="error" sx={{ m: 3 }}>This tenant was not found.</Alert>;
  }

  const actionsDisabled = !online || tenantName === '';

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">
        Tenant lifecycle{tenantName ? `: ${tenantName}` : ''}
      </Typography>
      {!online && <Alert severity="warning" role="status">{OFFLINE_COPY}</Alert>}
      {notice && (
        <Alert severity="success" role="status" ref={noticeRef} tabIndex={-1} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {tenant.isLoading ? (
        <Skeleton variant="rounded" height={96} aria-label="Loading tenant" />
      ) : tenant.isError ? (
        <Alert severity={isDenied(tenant.error) ? 'info' : 'error'}>
          {isDenied(tenant.error) ? DENIED_COPY : platformRefusalMessage(tenant.error)}
        </Alert>
      ) : tenantName === '' ? (
        <Alert severity="error">This tenant has no name to confirm against, so lifecycle changes cannot be made here.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="lifecycle-actions-heading">
          <Typography id="lifecycle-actions-heading" variant="h6" component="h2" sx={{ mb: 2 }}>
            Actions
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
            {mayInvite && (
              <Button component={RouterLink} to="/platform-admin/administrator-invitations" variant="outlined">
                Invite school administrator
              </Button>
            )}
            <Button variant="contained" disabled={actionsDisabled} onClick={() => setDialog({ kind: 'activate' })}>
              Activate terms
            </Button>
            <Button variant="outlined" disabled={actionsDisabled} onClick={() => setDialog({ kind: 'trial' })}>
              Start trial
            </Button>
            <Button
              variant="outlined"
              color="warning"
              disabled={actionsDisabled}
              onClick={() => setDialog({ kind: 'suspension', mode: 'suspend' })}
            >
              Suspend entitlements
            </Button>
            <Button variant="outlined" color="warning" disabled={actionsDisabled} onClick={() => setDialog({ kind: 'cancel' })}>
              Cancel service
            </Button>
            {mayRestrict && (
              <Button component={RouterLink} to={`/platform-admin/tenants/${tenantId}/restriction`} variant="text">
                Restrict or lift restriction
              </Button>
            )}
          </Stack>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="lifecycle-timeline-heading">
        <Typography id="lifecycle-timeline-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
          Timeline
        </Typography>
        <LifecycleTimelineList
          tenantId={tenantId}
          online={online && tenantName !== ''}
          onLiftSuspension={(suspensionId) => setDialog({ kind: 'suspension', mode: 'lift', suspensionId })}
        />
      </Paper>

      <DeletionPlanViewer tenantId={tenantId} />

      {dialog?.kind === 'activate' && (
        <SubscriptionActivationDialog
          open
          tenantId={tenantId}
          tenantName={tenantName}
          onClose={() => setDialog(null)}
          onDone={(terms) =>
            recorded(
              terms.state === 'pending_evidence'
                ? 'Terms recorded as pending: they activate only when the collection evidence is conclusive.'
                : 'Terms are active.',
            )
          }
        />
      )}
      {dialog?.kind === 'trial' && (
        <TrialStartDialog
          open
          tenantId={tenantId}
          tenantName={tenantName}
          onClose={() => setDialog(null)}
          onDone={(trial) =>
            recorded(trial.ends_at ? `Trial recorded; it ends ${formatInstant(trial.ends_at)}.` : 'Trial recorded.')
          }
        />
      )}
      {dialog?.kind === 'suspension' && (
        <EntitlementSuspensionDialog
          open
          mode={dialog.mode}
          tenantId={tenantId}
          tenantName={tenantName}
          suspensionId={dialog.suspensionId}
          onClose={() => setDialog(null)}
          onDone={(result) =>
            recorded(
              dialog.mode === 'suspend'
                ? `Suspension recorded from ${formatInstant(result.effective_at)}. ${result.mapped_operations?.length ?? 0} mapped operations stop; retained paths stay available.`
                : result.state === 'cancelled'
                  ? 'The scheduled suspension was cancelled before it started.'
                  : `Suspension lifted from ${formatInstant(result.lift_effective_at ?? result.effective_at)}.`,
            )
          }
        />
      )}
      {dialog?.kind === 'cancel' && (
        <TenantCancellationDialog
          open
          tenantId={tenantId}
          tenantName={tenantName}
          onClose={() => setDialog(null)}
          onDone={(result) =>
            recorded(
              `Service cancellation recorded: notice ends ${formatInstant(result.notice_ends_at)}, appeal ends ${formatInstant(result.appeal_ends_at)}, service ends ${formatInstant(result.effective_at)}. Data is kept; reactivation is possible until ${formatInstant(result.reactivation_eligible_until)}. Billing stop: ${result.billing_stop_state}.`,
            )
          }
        />
      )}
    </Box>
  );
}
