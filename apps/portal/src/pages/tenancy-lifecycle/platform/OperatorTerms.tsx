import { useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { OFFLINE_COPY } from '../lifecycle-screen-shared';
import OperatorTenantPicker, { type OperatorTenant } from './OperatorTenantPicker';
import TrialStartDialog from './TrialStartDialog';
import EntitlementSuspensionDialog, { type SuspensionResult } from './EntitlementSuspensionDialog';
import { formatInstant, useOnline } from './platform-lifecycle-shared';

export default function OperatorTerms() {
  const online = useOnline();
  const [tenant, setTenant] = useState<OperatorTenant | null>(null);
  const trial = useIsOperationAdmitted('saas.trial.start');
  const suspend = useIsOperationAdmitted('saas.suspend.apply');
  const lift = useIsOperationAdmitted('saas.suspend.lift');
  if (!online) return <Alert severity="warning">{OFFLINE_COPY}</Alert>;
  if (!trial && !suspend && !lift)
    return <Alert severity="info">No operator actions available.</Alert>;
  return (
    <Stack spacing={3} sx={{ p: 3 }}>
      <Typography variant="h4" component="h1">
        Trials and entitlements
      </Typography>
      <OperatorTenantPicker value={tenant?.id ?? ''} disabled={false} onChange={setTenant} />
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
  const [receipt, setReceipt] = useState<SuspensionResult | null>(null);
  const [notice, setNotice] = useState('');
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
      {suspend && !receipt && (
        <Button variant="outlined" color="warning" onClick={() => setMode('suspend')}>
          Suspend entitlements
        </Button>
      )}
      {lift &&
        (receipt ? (
          <Button onClick={() => setMode('lift')}>
            Lift suspension effective {formatInstant(receipt.effective_at)}
          </Button>
        ) : (
          <Alert severity="info">
            No suspension receipt selected for this tenant. Only a recorded suspension can be
            lifted.
          </Alert>
        ))}
      {trial && mode === 'trial' && (
        <TrialStartDialog
          {...props}
          onDone={(result) => {
            setNotice(`Trial recorded. Ends: ${formatInstant(result.ends_at)}.`);
            setMode(null);
          }}
        />
      )}
      {((mode === 'suspend' && suspend) || (mode === 'lift' && lift && receipt)) && (
        <EntitlementSuspensionDialog
          {...props}
          mode={mode}
          subscriptionId={receipt?.subscription_id}
          suspensionId={receipt?.id}
          onDone={(result) => {
            setReceipt(result.state === 'in_force' ? result : null);
            setNotice(`Suspension status: ${result.state.replace(/_/g, ' ')}.`);
            setMode(null);
          }}
        />
      )}
    </Stack>
  );
}
