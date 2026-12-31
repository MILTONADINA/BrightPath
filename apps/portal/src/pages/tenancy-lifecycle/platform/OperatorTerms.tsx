import { useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { OFFLINE_COPY } from '../lifecycle-screen-shared';
import OperatorTenantPicker, { type OperatorTenant } from './OperatorTenantPicker';
import OperatorInvitations from './OperatorInvitations';
import TrialStartDialog from './TrialStartDialog';
import EntitlementSuspensionDialog from './EntitlementSuspensionDialog';
import SuspensionList, { type ChosenSuspension } from './SuspensionList';
import { formatInstant, suspensionsKey, useOnline } from './platform-lifecycle-shared';

export default function OperatorTerms() {
  const online = useOnline();
  const [tenant, setTenant] = useState<OperatorTenant | null>(null);
  const invitations = useIsOperationAdmitted('identity.platform_administrator.invitation_list');
  const trial = useIsOperationAdmitted('saas.trial.start');
  const suspend = useIsOperationAdmitted('saas.suspend.apply');
  const lift = useIsOperationAdmitted('saas.suspend.lift');
  if (!online) return <Alert severity="warning">{OFFLINE_COPY}</Alert>;
  if (!trial && !suspend && !lift && !invitations)
    return <Alert severity="info">No operator actions available.</Alert>;
  return (
    <Stack spacing={3} sx={{ p: 3 }}>
      <Typography variant="h4" component="h1">
        Trials and entitlements
      </Typography>
      <OperatorTenantPicker value={tenant?.id ?? ''} disabled={false} onChange={setTenant} />
      {tenant && invitations && <OperatorInvitations key={tenant.id} tenantId={tenant.id} />}
      {tenant && (
        <Actions key={tenant.id} tenant={tenant} trial={trial} suspend={suspend} lift={lift} />
      )}
    </Stack>
  );
}

function Actions({
  tenant,
  trial,
  suspend,
  lift,
}: {
  tenant: OperatorTenant;
  trial: boolean;
  suspend: boolean;
  lift: boolean;
}) {
  const [mode, setMode] = useState<'trial' | 'suspend' | 'lift' | null>(null);
  const [chosen, setChosen] = useState<ChosenSuspension | null>(null);
  const [notice, setNotice] = useState('');
  const queries = useQueryClient();
  const props = {
    open: true,
    tenantId: tenant.id,
    tenantName: tenant.name,
    onClose: () => setMode(null),
  };
  return (
    <Stack spacing={2} alignItems="flex-start">
      {notice && (
        <Alert severity="success" role="status">
          {notice}
        </Alert>
      )}
      {trial && (
        <Button variant="outlined" onClick={() => setMode('trial')}>
          Start trial
        </Button>
      )}
      {suspend && (
        <Button variant="outlined" color="warning" onClick={() => setMode('suspend')}>
          Suspend entitlements
        </Button>
      )}
      {lift && (
        <SuspensionList
          tenantId={tenant.id}
          onLift={(next) => {
            setChosen(next);
            setMode('lift');
          }}
        />
      )}
      {trial && mode === 'trial' && (
        <TrialStartDialog
          {...props}
          onDone={(result) => {
            setNotice(`Trial recorded. Ends: ${formatInstant(result.ends_at)}.`);
            setMode(null);
          }}
        />
      )}
      {((mode === 'suspend' && suspend) || (mode === 'lift' && lift && chosen)) && (
        <EntitlementSuspensionDialog
          {...props}
          mode={mode}
          subscriptionId={mode === 'lift' ? chosen?.subscriptionId : undefined}
          suspensionId={mode === 'lift' ? chosen?.id : undefined}
          onDone={(result) => {
            void queries.invalidateQueries({ queryKey: suspensionsKey(tenant.id) });
            setNotice(`Suspension status: ${result.state.replace(/_/g, ' ')}.`);
            setMode(null);
          }}
        />
      )}
    </Stack>
  );
}
