/**
 * Feature 87 US-87.9 staff Custody screen (/portal/tertiary/exams/custody;
 * route registered by another group).
 *
 * Per-mode handover log with gap flags, per-mode custody profiles, and
 * integrity incidents in a restricted tab where a suspicion is never shown as
 * a finding. Custody events are connected ceremonies: nothing is cached or
 * queued offline.
 */
import { useState } from 'react';
import { Box, Container, Stack, Tab, Tabs, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';
import { ConnectedOnlyNotice, useTertiaryExamOnline } from '@/lib/tertiary-exams-cache';
import { CustodyHandoverLog } from './CustodyHandoverLog';
import { CustodyIntegrityTab } from './CustodyIntegrityTab';
import { CustodyModeProfiles } from './CustodyModeProfiles';

type CustodyTab = 'handover' | 'modes' | 'integrity';

export default function CustodyPage() {
  const online = useTertiaryExamOnline();
  const [tab, setTab] = useState<CustodyTab>('handover');

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1">
            Examination custody
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Script handovers, custody gaps and per-mode evidence.
          </Typography>
        </Box>
        <ConnectedOnlyNotice offline={!online} />
        {online && (
          <>
            <Tabs value={tab} onChange={(_, v: CustodyTab) => setTab(v)} aria-label="Custody sections">
              <Tab value="handover" label="Handover log" id="custody-tab-handover" aria-controls="custody-panel-handover" />
              <Tab value="modes" label="Mode profiles" id="custody-tab-modes" aria-controls="custody-panel-modes" />
              <Tab
                value="integrity"
                label="Integrity incidents (restricted)"
                icon={<LockIcon fontSize="small" />}
                iconPosition="start"
                id="custody-tab-integrity"
                aria-controls="custody-panel-integrity"
              />
            </Tabs>
            <Box role="tabpanel" id={`custody-panel-${tab}`} aria-labelledby={`custody-tab-${tab}`}>
              {tab === 'handover' && <CustodyHandoverLog />}
              {tab === 'modes' && <CustodyModeProfiles />}
              {tab === 'integrity' && <CustodyIntegrityTab />}
            </Box>
          </>
        )}
      </Stack>
    </Container>
  );
}
