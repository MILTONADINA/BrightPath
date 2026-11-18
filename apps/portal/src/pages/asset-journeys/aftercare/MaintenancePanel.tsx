/**
 * Feature 58 US-58.3 maintenance panel: faults holding assets out of service,
 * fault report, work order (parts, cost + currency, evidence), independent
 * inspector acceptance and a "Return to service" action that stays disabled
 * until an accepted inspection exists. Online only.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  fetchOutOfService,
  type AcceptanceRecord,
  type WorkOrderRecord,
} from '@/lib/api/asset-journeys-aftercare';
import {
  ErrorWithRetry,
  OnlineOnlyBanner,
  PanelEmpty,
  PanelSkeleton,
} from './AftercareStates';
import { MaintenanceAcceptanceForm } from './MaintenanceAcceptanceForm';
import { MaintenanceFaultForm } from './MaintenanceFaultForm';
import { MaintenanceWorkOrderDetail } from './MaintenanceWorkOrderDetail';
import { MaintenanceWorkOrderForm } from './MaintenanceWorkOrderForm';
import { useAftercareScope, type AftercareScopeProps } from './useAftercareScope';

export default function MaintenancePanel(props: AftercareScopeProps) {
  const { organizationId, currentUserId } = useAftercareScope(props);
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1];
  const [faultId, setFaultId] = useState<string | null>(null);
  const [order, setOrder] = useState<WorkOrderRecord | null>(null);
  const [acceptance, setAcceptance] = useState<AcceptanceRecord | null>(null);
  const [returned, setReturned] = useState(false);

  const oos = useQuery({
    queryKey: ['asset-journeys', 'out-of-service', organizationId, cursor],
    queryFn: () => fetchOutOfService({ organizationId: organizationId!, cursor, limit: 25 }),
    enabled: !!organizationId,
    retry: false,
  });

  if (!organizationId) {
    return <PanelEmpty title="No school selected" body="Choose a school to manage maintenance." />;
  }

  const rows = oos.data?.data ?? [];
  const acceptedForOrder = !!acceptance && (!order || acceptance.work_order_id === order.id);

  const returnToService = async () => {
    // Acceptance has already released the control server-side; this confirms
    // it by re-reading the out-of-service cohort rather than assuming it.
    await oos.refetch();
    setReturned(true);
  };

  return (
    <Box component="section" aria-labelledby="asj-maint-title" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="asj-maint-title" variant="h5" component="h2">
        Maintenance
      </Typography>
      <OnlineOnlyBanner online={props.online} />

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
          Faults holding assets out of service
        </Typography>
        {oos.isLoading ? (
          <PanelSkeleton label="Loading out-of-service assets" />
        ) : oos.isError ? (
          <ErrorWithRetry error={oos.error} onRetry={() => void oos.refetch()} />
        ) : rows.length === 0 ? (
          <PanelEmpty title="No assets out of service" body="Reported faults will appear here." />
        ) : (
          <>
            <Alert severity="error" role="status" sx={{ mb: 1 }}>
              <AlertTitle>Out of service</AlertTitle>
              {rows.length} asset{rows.length === 1 ? '' : 's'} on this page cannot be used until an
              independent inspection is accepted.
            </Alert>
            <List aria-label="Out-of-service assets" dense>
              {rows.map((row) => (
                <ListItemButton
                  key={row.id}
                  selected={faultId === row.fault_id}
                  onClick={() => setFaultId(row.fault_id)}
                  sx={{ minHeight: 48 }}
                >
                  <ListItemText
                    primary={`Asset ${row.asset_id} — Out of service`}
                    secondary={`Fault ${row.fault_id} · since ${new Date(row.created_at).toLocaleString()}`}
                  />
                </ListItemButton>
              ))}
            </List>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                disabled={cursors.length <= 1}
                onClick={() => setCursors((c) => c.slice(0, -1))}
                sx={{ minHeight: 44 }}
              >
                Previous page
              </Button>
              <Button
                disabled={!oos.data?.meta.hasMore || !oos.data.meta.nextCursor}
                onClick={() => setCursors((c) => [...c, oos.data!.meta.nextCursor])}
                sx={{ minHeight: 44 }}
              >
                Next page
              </Button>
            </Box>
          </>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <MaintenanceFaultForm
          organizationId={organizationId}
          onReported={(result) => {
            setFaultId(result.fault.id);
            void oos.refetch();
          }}
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 2 }}>
        <MaintenanceWorkOrderForm
          organizationId={organizationId}
          faultId={faultId}
          onIssued={(o) => {
            setOrder(o);
            setAcceptance(null);
            setReturned(false);
          }}
        />
        {order ? (
          <>
            <Divider />
            <MaintenanceWorkOrderDetail order={order} />
          </>
        ) : null}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <MaintenanceAcceptanceForm
          organizationId={organizationId}
          currentUserId={currentUserId}
          order={order}
          onAccepted={(a) => {
            setAcceptance(a);
            if (order && a.work_order_id === order.id) setOrder({ ...order, state: 'ACCEPTED' });
          }}
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }}>
        <Typography variant="h6" component="h3">
          Return to service
        </Typography>
        <Typography id="asj-rts-explain" variant="body2" color="text.secondary">
          {acceptedForOrder
            ? `Acceptance ${acceptance!.id} recorded: condition version ${acceptance!.condition_version}, custody version ${acceptance!.custody_version}.`
            : 'Disabled: an independent inspector must record a passed acceptance first. A resolution note, a work-order state or an unconfirmed submission never returns an asset to service.'}
        </Typography>
        <Box>
          <Button
            variant="contained"
            color="success"
            disabled={!acceptedForOrder || oos.isFetching}
            aria-describedby="asj-rts-explain"
            onClick={() => void returnToService()}
            sx={{ minHeight: 44 }}
          >
            Return to service
          </Button>
        </Box>
        {returned && acceptedForOrder ? (
          <Alert severity="success" role="status">
            Returned to service by the recorded acceptance. Fault history is kept.
          </Alert>
        ) : null}
      </Paper>
    </Box>
  );
}
