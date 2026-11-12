import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { ReactivationResult, RenewalDueRow } from '@/lib/api/saas-lifecycle';
import { OnlineOnlyBanner } from '@/pages/billing/saas-standing/StandingNotices';
import { CollectionIntentsTable } from './CollectionIntentsTable';
import { ReactivationDialog } from './ReactivationDialog';
import { RenewalsDueTable } from './RenewalsDueTable';

type ConsoleTab = 'renewals' | 'intents';

/**
 * Operator subscription console (feature 93 Screen Requirements (2)):
 * renewals due, collection intents with the indeterminate flag, and
 * Reactivate with the itemized blocker list. Control-plane facts only; no
 * school content. Presentation only - every route is authorized by NestJS.
 */
export default function SaasSubscriptionConsole() {
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ConsoleTab>('renewals');
  const [target, setTarget] = useState<{ row: RenewalDueRow; admitted: string[] } | null>(null);
  const [reactivationDenied, setReactivationDenied] = useState(false);
  const [done, setDone] = useState<ReactivationResult | null>(null);

  const onReactivated = (result: ReactivationResult) => {
    setTarget(null);
    setDone(result);
    void queryClient.invalidateQueries({ queryKey: ['saas-lifecycle'] }); // resolves; list errors render inline
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, px: 2, py: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Subscription lifecycle
        </Typography>
        <Typography color="text.secondary">Renewals due, collection intents and reactivation.</Typography>
      </Box>
      {!isOnline && <OnlineOnlyBanner />}
      {done && (
        <Alert severity="success" role="status" onClose={() => setDone(null)}>
          Reactivation recorded as term {done.term.term_no}
          {done.replayed ? ' (already recorded; nothing was applied twice)' : ''}. Earlier history is unchanged.
        </Alert>
      )}
      <Card variant="outlined">
        <Tabs
          value={tab}
          onChange={(_, value: ConsoleTab) => setTab(value)}
          aria-label="Subscription console sections"
          variant="scrollable"
          allowScrollButtonsMobile
        >
          <Tab value="renewals" label="Renewals due" id="saas-tab-renewals" aria-controls="saas-panel-renewals" />
          <Tab value="intents" label="Collection intents" id="saas-tab-intents" aria-controls="saas-panel-intents" />
        </Tabs>
        <CardContent>
          <Box role="tabpanel" id="saas-panel-renewals" aria-labelledby="saas-tab-renewals" hidden={tab !== 'renewals'}>
            {tab === 'renewals' && (
              <RenewalsDueTable
                hideReactivate={reactivationDenied}
                offline={!isOnline}
                onReactivate={(row, admitted) => setTarget({ row, admitted })}
              />
            )}
          </Box>
          <Box role="tabpanel" id="saas-panel-intents" aria-labelledby="saas-tab-intents" hidden={tab !== 'intents'}>
            {tab === 'intents' && <CollectionIntentsTable />}
          </Box>
        </CardContent>
      </Card>
      {reactivationDenied && (
        <Alert severity="info" data-testid="saas-reactivation-denied">
          Reactivation is not available in the active release profile.
        </Alert>
      )}
      {target && !reactivationDenied && (
        <ReactivationDialog
          row={target.row}
          admittedOperations={target.admitted}
          onClose={() => setTarget(null)}
          onDenied={() => {
            setTarget(null);
            setReactivationDenied(true);
          }}
          onReactivated={onReactivated}
        />
      )}
    </Box>
  );
}
