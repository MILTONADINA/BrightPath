/**
 * Conduct case detail (feature 60, Screen Requirements "Case list and detail").
 *
 * Shows only granted partitions; each withheld partition is a locked row that
 * names its purpose. Investigation, evidence, hearing, finding, outcome,
 * execution, appeal and restoration are separate tabs with their own versions.
 * The protective-measure panel counts down to independent review. Online only
 * (LB-18): offline the page saves nothing and shows an explicit state.
 */
import { useState, type SyntheticEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import {
  fetchConductAllegation,
  type ConductPartition,
} from '@/lib/api/disciplinary/conduct';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { COPY, caseReference } from './conduct-copy';
import { CONDUCT_TABS, isTabGranted, type ConductTabId } from './conduct-tabs';
import { ConductFactTab } from './ConductFactTab';
import { CaseHearingsTab } from './CaseHearingsTab';
import { ProtectiveMeasurePanel } from './ProtectiveMeasurePanel';
import {
  ConductDenied,
  ConductEmpty,
  ConductLoading,
  ConductOffline,
  ConductQueryError,
  LockedPartitionRow,
} from './ConductStates';
import { CONDUCT_CASES_PATH } from './conduct-paths';

function useConductAllegation(allegationId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['conduct', 'allegation', allegationId],
    queryFn: () => fetchConductAllegation(allegationId as string),
    enabled: enabled && allegationId !== null,
    retry: false,
  });
}

function CaseSummary({
  allegationId,
  enabled,
  query,
}: {
  allegationId: string | null;
  enabled: boolean;
  query: ReturnType<typeof useConductAllegation>;
}) {
  if (allegationId === null) {
    return <ConductEmpty text="No allegation is linked to this case yet." />;
  }
  if (!enabled) return null;
  if (query.isPending) return <ConductLoading label="Loading case summary" rows={2} />;
  if (query.isError) {
    return <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const { view, denied_partitions: denied } = query.data;
  return (
    <Stack spacing={1}>
      {view.learnerStatus === 'allegation' ? (
        <Chip label={COPY.allegationLabel} variant="outlined" sx={{ alignSelf: 'flex-start' }} />
      ) : view.learnerStatus ? (
        <Chip label={`Status: ${view.learnerStatus}`} variant="outlined" sx={{ alignSelf: 'flex-start' }} />
      ) : null}
      {view.narrative !== undefined && (
        <Box>
          <Typography component="h3" variant="subtitle2">Report as received</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{view.narrative}</Typography>
        </Box>
      )}
      {view.witnessNames !== undefined && (
        <Typography variant="body2">
          Witnesses recorded: {view.witnessNames.length}
        </Typography>
      )}
      {view.safeguardingNote ? (
        <Box>
          <Typography component="h3" variant="subtitle2">Safeguarding note</Typography>
          <Typography>{view.safeguardingNote}</Typography>
        </Box>
      ) : null}
      {denied.map((partition) => (
        <LockedPartitionRow key={partition} partition={partition} />
      ))}
    </Stack>
  );
}

export default function ConductCaseDetail() {
  const { incidentId = '' } = useParams<{ incidentId: string }>();
  const [search] = useSearchParams();
  const allegationId = search.get('allegation');
  const isOnline = useOnlineStatus();
  const [active, setActive] = useState<ConductTabId>('investigation');
  const allegation = useConductAllegation(allegationId, isOnline);
  // Deny by default: until the backend names granted partitions, none are open.
  const granted: ConductPartition[] | null = allegation.data?.granted_partitions ?? null;

  const tab = CONDUCT_TABS.find((item) => item.id === active) ?? CONDUCT_TABS[0];
  const tabOpen = isTabGranted(tab, granted);

  let tabBody: JSX.Element | null;
  if (!isOnline) {
    tabBody = null; // the page-level offline state already says nothing is saved
  } else if (!tabOpen) {
    tabBody = tab.partition ? <LockedPartitionRow partition={tab.partition} /> : <ConductDenied />;
  } else if (tab.id === 'hearing') {
    tabBody = <CaseHearingsTab incidentId={incidentId} enabled={isOnline} />;
  } else if (tab.id === 'execution' || tab.factKind === null) {
    tabBody = <ConductEmpty text={COPY.executionUnavailable} />;
  } else {
    tabBody = (
      <ConductFactTab
        key={tab.id}
        incidentId={incidentId}
        factKind={tab.factKind}
        title={tab.label}
        enabled={isOnline}
      />
    );
  }

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Button component={RouterLink} to={CONDUCT_CASES_PATH} startIcon={<ArrowBackIcon />} size="small">
          Back to conduct cases
        </Button>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, m: 0 }}>
          {caseReference(incidentId)}
        </Box>
      </Box>

      {!isOnline && <ConductOffline />}

      <Paper variant="outlined" component="section" aria-label="Case summary" sx={{ p: 2 }}>
        <CaseSummary allegationId={allegationId} enabled={isOnline} query={allegation} />
      </Paper>

      <ProtectiveMeasurePanel incidentId={incidentId} enabled={isOnline} />

      <Box component="section" aria-label="Case records">
        <Tabs
          value={active}
          onChange={(_event: SyntheticEvent, value: ConductTabId) => setActive(value)}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="Case record tabs"
        >
          {CONDUCT_TABS.map((item) => {
            const open = isTabGranted(item, granted);
            return (
              <Tab
                key={item.id}
                value={item.id}
                id={`conduct-tab-${item.id}`}
                aria-controls={`conduct-tabpanel-${item.id}`}
                label={open ? item.label : `${item.label} (locked)`}
                sx={{ minHeight: 48 }}
              />
            );
          })}
        </Tabs>
        <Box
          role="tabpanel"
          id={`conduct-tabpanel-${tab.id}`}
          aria-labelledby={`conduct-tab-${tab.id}`}
          sx={{ pt: 2 }}
        >
          {tabBody}
        </Box>
      </Box>
    </Box>
  );
}
