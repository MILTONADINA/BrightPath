/**
 * [View: Exports and submissions] (feature 74, US-74.1 / US-74.2 / FR-004).
 * Reports, then Exports and submissions. Online-only: offline shows a banner,
 * disables Generate and queues nothing. The route guard is presentation only;
 * NestJS capabilities (deny-by-default) are the authority, and a denial names
 * the missing capability without exposing other data.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Paper, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography,
} from '@mui/material';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listExportSnapshots, toExchangeProblem } from '@/lib/api/provider-data-exchange';
import { ExchangeEmpty, ExchangeLoading, ExchangeProblemAlert, OfflineBanner } from './ExchangeStates';
import { ExportWizard } from './ExportWizard';
import { SubmissionReceipts } from './SubmissionReceipts';
import { completenessLabel, formatSnapshotTime, purposeLabel } from './exchange-copy';

function ExportSnapshots({ isOnline }: { isOnline: boolean }) {
  const queryClient = useQueryClient();
  const [wizardOpen, setWizardOpen] = useState(false);
  const snapshots = useQuery({ queryKey: ['exchange', 'export-snapshots'], queryFn: () => listExportSnapshots(), enabled: isOnline });
  const items = snapshots.data?.items ?? [];
  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <Button variant="outlined" onClick={() => setWizardOpen((v) => !v)} aria-expanded={wizardOpen} aria-controls="export-wizard">
          {wizardOpen ? 'Close new export' : 'New export'}
        </Button>
      </Box>
      {wizardOpen && (
        <Paper id="export-wizard" variant="outlined" sx={{ p: 2, mb: 2 }}>
          <ExportWizard
            isOnline={isOnline}
            onGenerated={() => void queryClient.invalidateQueries({ queryKey: ['exchange', 'export-snapshots'] })}
          />
        </Paper>
      )}
      {snapshots.isLoading && <ExchangeLoading label="Loading exports" />}
      {snapshots.error && <ExchangeProblemAlert problem={toExchangeProblem(snapshots.error)} />}
      {snapshots.isSuccess && items.length === 0 && <ExchangeEmpty message="No exports yet" />}
      {items.length > 0 && (
        <TableContainer>
          <Table size="small" aria-label="Export snapshots">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Snapshot time</TableCell>
                <TableCell scope="col">Dataset</TableCell>
                <TableCell scope="col">Purpose</TableCell>
                <TableCell scope="col">Completeness</TableCell>
                <TableCell scope="col">Expires</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{formatSnapshotTime(s.created_at)}</TableCell>
                  <TableCell>{s.dataset}</TableCell>
                  <TableCell>{purposeLabel(s.purpose)}</TableCell>
                  <TableCell>{completenessLabel(s)}</TableCell>
                  <TableCell>{formatSnapshotTime(s.expires_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

export default function ExportsAndSubmissions() {
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState(0);
  return (
    <Box component="section" aria-labelledby="exchange-title" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1100, mx: 'auto' }}>
      <Typography id="exchange-title" variant="h4" component="h1" sx={{ mb: 1 }}>Exports and submissions</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Every file or submission that leaves BrightPath is a disclosure: it needs a stated purpose and a verified recipient.
      </Typography>
      {!isOnline && <OfflineBanner />}
      <Tabs value={tab} onChange={(_, v: number) => setTab(v)} aria-label="Exports and submissions sections" sx={{ mb: 2 }}>
        <Tab label="Exports" id="exchange-tab-0" aria-controls="exchange-panel-0" />
        <Tab label="Submissions" id="exchange-tab-1" aria-controls="exchange-panel-1" />
      </Tabs>
      <Box role="tabpanel" id={`exchange-panel-${tab}`} aria-labelledby={`exchange-tab-${tab}`}>
        {tab === 0 ? <ExportSnapshots isOnline={isOnline} /> : <SubmissionReceipts isOnline={isOnline} />}
      </Box>
    </Box>
  );
}
