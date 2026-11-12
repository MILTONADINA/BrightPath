import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  MESSAGES,
  displayStatus,
  isDelegatedOAuthProvider,
  type DelegatedOAuthProvider,
  type IntegrationProjection,
} from './integrations-settings/integration-status';
import {
  INTEGRATIONS_QUERY_KEY,
  IntegrationsLoadError,
  fetchIntegrations,
} from './integrations-settings/integrations-settings-api';
import { IntegrationListItem } from './integrations-settings/IntegrationListItem';
import { ConnectIntegrationDialog } from './integrations-settings/ConnectIntegrationDialog';
import { DisconnectIntegrationDialog } from './integrations-settings/DisconnectIntegrationDialog';

/**
 * Feature 73 [View: Portal integrations settings], also the fixed OAuth
 * return route (`OAUTH_RETURN_ROUTE`). Status is always read from the API,
 * never from the URL the provider callback redirected through. The portal is
 * online-only in V1, so offline disables every control and queues nothing.
 */
export function IntegrationsSettings() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [connecting, setConnecting] = useState<DelegatedOAuthProvider | null>(null);
  const [disconnecting, setDisconnecting] = useState<DelegatedOAuthProvider | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: INTEGRATIONS_QUERY_KEY,
    queryFn: fetchIntegrations,
    staleTime: 30_000,
    retry: false,
  });

  const restoreFocus = () => {
    const trigger = triggerRef.current;
    if (trigger && trigger.isConnected) trigger.focus();
  };

  const openConnect = (row: IntegrationProjection, trigger: HTMLElement) => {
    if (!isDelegatedOAuthProvider(row.provider)) return;
    triggerRef.current = trigger;
    setNotice(null);
    setConnecting(row.provider);
  };

  const openDisconnect = (row: IntegrationProjection, trigger: HTMLElement) => {
    if (!isDelegatedOAuthProvider(row.provider)) return;
    triggerRef.current = trigger;
    setNotice(null);
    setDisconnecting(row.provider);
  };

  const onDisconnected = () => {
    setDisconnecting(null);
    setNotice(MESSAGES.disconnected);
    void queryClient.invalidateQueries({ queryKey: INTEGRATIONS_QUERY_KEY });
  };

  const header = (
    <Box sx={{ mb: 3 }}>
      <Typography variant="h4" component="h1">
        {MESSAGES.title}
      </Typography>
      <Typography variant="body1" color="text.secondary">
        {MESSAGES.subtitle}
      </Typography>
    </Box>
  );

  const offlineBanner = !online && (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      {MESSAGES.offline}
    </Alert>
  );

  if (isError && error instanceof IntegrationsLoadError && error.failure === 'denied') {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 960 }}>
        {header}
        <Alert severity="error" role="alert">
          <AlertTitle>{MESSAGES.deniedTitle}</AlertTitle>
          {MESSAGES.deniedBody}
        </Alert>
      </Box>
    );
  }

  const rows = data ?? [];
  const available = rows.filter((row) => displayStatus(row) !== 'CANDIDATE');
  const candidates = rows.filter((row) => displayStatus(row) === 'CANDIDATE');

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 960 }}>
      {header}
      {offlineBanner}
      {notice && (
        <Alert severity="success" role="status" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}

      {isLoading ? (
        <Stack spacing={1} aria-busy="true" aria-label={MESSAGES.loading} data-testid="integrations-loading">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="rounded" height={72} />
          ))}
        </Stack>
      ) : isError ? (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button
              color="inherit"
              onClick={() => void refetch()}
              disabled={!online || isFetching}
              sx={{ minHeight: 48 }}
            >
              {MESSAGES.retry}
            </Button>
          }
        >
          {MESSAGES.loadError}
        </Alert>
      ) : rows.length === 0 ? (
        <Typography variant="body1" color="text.secondary" data-testid="integrations-empty">
          {MESSAGES.empty}
        </Typography>
      ) : (
        <Stack spacing={3}>
          {available.length > 0 && (
            <Paper variant="outlined" component="section" aria-labelledby="integrations-available">
              <Typography id="integrations-available" variant="h6" component="h2" sx={{ px: 2, pt: 2 }}>
                {MESSAGES.availableHeading}
              </Typography>
              <List disablePadding>
                {available.map((row) => (
                  <IntegrationListItem
                    key={row.id}
                    row={row}
                    online={online}
                    onConnect={openConnect}
                    onDisconnect={openDisconnect}
                  />
                ))}
              </List>
            </Paper>
          )}
          {candidates.length > 0 && (
            <Paper variant="outlined" component="section" aria-labelledby="integrations-candidates">
              <Typography id="integrations-candidates" variant="h6" component="h2" sx={{ px: 2, pt: 2 }}>
                {MESSAGES.candidatesHeading}
              </Typography>
              <List disablePadding>
                {candidates.map((row) => (
                  <IntegrationListItem
                    key={row.id}
                    row={row}
                    online={online}
                    onConnect={openConnect}
                    onDisconnect={openDisconnect}
                  />
                ))}
              </List>
            </Paper>
          )}
        </Stack>
      )}

      <ConnectIntegrationDialog
        provider={connecting}
        online={online}
        onClose={() => setConnecting(null)}
        onExited={restoreFocus}
      />
      <DisconnectIntegrationDialog
        provider={disconnecting}
        online={online}
        onClose={() => setDisconnecting(null)}
        onExited={restoreFocus}
        onDisconnected={onDisconnected}
      />
    </Box>
  );
}

export default IntegrationsSettings;
