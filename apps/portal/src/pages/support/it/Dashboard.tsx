/**
 * Feature 20 — ICT support dashboard (portal only; MUI v7; NestJS via BFF).
 *
 * FR-005: the whole feature is disabled for the first-school profile. When the
 * server answers a release-disabled code, the page renders the denied state
 * and nothing else. The /it/dashboard route is mounted (support.routes.tsx);
 * the server, not the route, decides that every operation is denied.
 * FR-006: online-only; nothing queued, cached offline or replayed.
 * FR-007: every view has loading, empty, error (retry + request id), offline
 * and denied states; tabs and dialogs are keyboard complete; text states.
 * Tabs other than tickets appear only when the server reports the capability.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useITStats, useIctCapabilities } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { ICT_CAPABILITIES, type IctStats } from '@/components/ict-support/ict-types';
import { classifyIctError, isIctDeniedKind } from '@/components/ict-support/ict-errors';
import {
  IctDenied,
  IctEmpty,
  IctErrorAlert,
  IctOfflineBanner,
  IctSkeleton,
} from '@/components/ict-support/IctViewStates';
import { ICT_TARGET_SX } from '@/components/ict-support/IctViewStates.helpers';
import { DeviceInventory } from '@/components/ict-support/DeviceInventory';
import { ServiceDependencies } from '@/components/ict-support/ServiceDependencies';
import { IntegrationChangePanels } from '@/components/ict-support/IntegrationChangePanels';
import { TicketsPanel } from './ITTabContent';
import { TicketDialog } from './TicketDialog';

type TabKey = 'tickets' | 'devices' | 'services' | 'integration';

const STAT_LABELS: ReadonlyArray<{ key: keyof IctStats; label: string }> = [
  { key: 'openTickets', label: 'Open tickets' },
  { key: 'resolvedToday', label: 'Resolved today' },
  { key: 'activeDevices', label: 'Active devices' },
  { key: 'criticalIssues', label: 'Critical tickets open' },
];

/** A failed capability read hides sections, so it is said and can be retried. */
function CapabilityReadError({ caps }: { caps: ReturnType<typeof useIctCapabilities> }) {
  if (!caps.error) return null;
  const info = classifyIctError(caps.error);
  if (isIctDeniedKind(info.kind)) return null;
  return <IctErrorAlert info={info} onRetry={() => void caps.refetch()} />;
}

function StatsSection({ query }: { query: ReturnType<typeof useITStats> }) {
  if (query.isLoading) return <IctSkeleton label="support counts" rows={1} />;
  if (query.error) {
    const info = classifyIctError(query.error);
    // A requester without inventory/ticket read sees no counts and no hint.
    if (info.kind === 'denied') return null;
    return <IctErrorAlert info={info} onRetry={() => void query.refetch()} />;
  }
  const stats = query.data;
  if (!stats) return null;
  return (
    <Box component="section" aria-label="Support counts">
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, 1fr)' } }}>
        {STAT_LABELS.map(({ key, label }) => (
          <Card key={key} variant="outlined">
            <CardContent>
              <Typography component="p" variant="body2" sx={{ color: 'text.secondary' }}>{label}</Typography>
              <Typography component="p" variant="h5" sx={{ fontWeight: 700 }}>
                {stats[key] ?? 'Not available'}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>
      {stats.openTickets === 0 && <IctEmpty title="No open tickets" />}
    </Box>
  );
}

export default function ITSupportDashboard() {
  const stats = useITStats();
  const caps = useIctCapabilities();
  const online = useOnlineStatus();
  const [tab, setTab] = useState<TabKey>('tickets');
  const [dialogOpen, setDialogOpen] = useState(false);

  // FR-005: a release-disabled answer is the denied state for the whole page,
  // decided by error code, before any other content renders.
  if (stats.error && classifyIctError(stats.error).kind === 'disabled') {
    return (
      <Box component="div" sx={{ maxWidth: 'lg', mx: 'auto', p: 3 }}>
        <Typography component="h1" variant="h4" sx={{ mb: 2 }}>ICT support</Typography>
        <IctDenied />
      </Box>
    );
  }

  const tabs: Array<{ key: TabKey; label: string; shown: boolean }> = [
    { key: 'tickets', label: 'Tickets', shown: true },
    { key: 'devices', label: 'Devices', shown: caps.has(ICT_CAPABILITIES.inventoryRead) },
    { key: 'services', label: 'Service dependencies', shown: caps.has(ICT_CAPABILITIES.serviceRead) },
    {
      key: 'integration',
      label: 'Integration changes',
      shown: caps.has(ICT_CAPABILITIES.integrationPropose) || caps.has(ICT_CAPABILITIES.integrationReview),
    },
  ];
  const visible = tabs.filter((t) => t.shown);
  const active = visible.some((t) => t.key === tab) ? tab : 'tickets';

  return (
    <Box component="div" sx={{ maxWidth: 'lg', mx: 'auto', p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>ICT support</Typography>
          <Typography component="p" sx={{ color: 'text.secondary' }}>Support tickets and school devices</Typography>
        </Box>
        <Button variant="contained" onClick={() => setDialogOpen(true)} disabled={!online} sx={ICT_TARGET_SX}>
          New ticket
        </Button>
      </Box>

      <IctOfflineBanner />
      <StatsSection query={stats} />
      <CapabilityReadError caps={caps} />

      <Tabs value={active} onChange={(_e, v: TabKey) => setTab(v)} aria-label="ICT support sections"
        variant="scrollable" allowScrollButtonsMobile>
        {visible.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} id={`ict-tab-${t.key}`} aria-controls={`ict-panel-${t.key}`} sx={ICT_TARGET_SX} />
        ))}
      </Tabs>
      <Box role="tabpanel" id={`ict-panel-${active}`} aria-labelledby={`ict-tab-${active}`}>
        {active === 'tickets' && <TicketsPanel />}
        {active === 'devices' && <DeviceInventory />}
        {active === 'services' && <ServiceDependencies />}
        {active === 'integration' && <IntegrationChangePanels />}
      </Box>

      <TicketDialog open={dialogOpen} onClose={() => setDialogOpen(false)} />
    </Box>
  );
}
