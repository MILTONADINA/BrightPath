import { useRef, useState, type ReactElement } from 'react';
import { Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import DirectionsWalkIcon from '@mui/icons-material/DirectionsWalk';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HowToRegOutlinedIcon from '@mui/icons-material/HowToRegOutlined';
import {
  useExitSecurityVisitorEntry,
  useSecurityVisitorEntries,
  type SecurityVisitorEntry,
  type VisitorEntryState,
} from '@/hooks/useSecurityOperations';
import {
  SECURITY_OPS_UI_COPY,
  formatSecurityOpsTime,
  newSecurityOpsIntentId,
} from './security-ops-shared';
import {
  SecurityOpsEmpty,
  SecurityOpsLoadMore,
  SecurityOpsLoading,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';
import { SecurityVisitorEntryForm } from './SecurityVisitorEntryForm';
import { SecurityVisitorCorrectionDialog } from './SecurityVisitorCorrectionDialog';

/**
 * US-33.1 Visitor register (portal, supervisors and administrators).
 *
 * A purpose-limited record of who is on site: entry, departure, expiry and
 * appended corrections. The register grants no access and is not a physical
 * entry control (FR-009, FR-014). An expired entry reads "Expired, not
 * confirmed departed" and never as departed (FR-015). Identity fields beyond
 * name, purpose and host are not listed (minimisation, FR-013).
 */
const STATE_LABEL: Record<VisitorEntryState, { text: string; icon: ReactElement }> = {
  on_site: { text: 'Recorded on site', icon: <HowToRegOutlinedIcon fontSize="small" /> },
  departed: { text: 'Departure recorded', icon: <DirectionsWalkIcon fontSize="small" /> },
  expired_not_confirmed_departed: {
    text: SECURITY_OPS_UI_COPY.visitorExpired,
    icon: <HelpOutlineIcon fontSize="small" />,
  },
};

export function visitorStateLabel(state: VisitorEntryState): string {
  return STATE_LABEL[state]?.text ?? SECURITY_OPS_UI_COPY.visitorExpired;
}

function VisitorRow({
  entry,
  onExit,
  onCorrect,
  exiting,
}: {
  entry: SecurityVisitorEntry;
  onExit: () => void;
  onCorrect: () => void;
  exiting: boolean;
}) {
  const label = STATE_LABEL[entry.state] ?? STATE_LABEL.expired_not_confirmed_departed;
  return (
    <Paper
      variant="outlined"
      component="li"
      sx={{ p: 2, listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}
      aria-label={`Visitor entry for ${entry.visitor_name}`}
    >
      <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{entry.visitor_name}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          {entry.purpose}
          {entry.host_name ? ` - visiting ${entry.host_name}` : ''}
        </Typography>
        <Typography variant="caption" color="text.secondary" component="p">
          Entry {formatSecurityOpsTime(entry.entered_at)}
          {entry.exited_at ? ` - departure ${formatSecurityOpsTime(entry.exited_at)}` : ''}
          {entry.corrections > 0 ? ` - ${entry.corrections} correction(s) in history` : ''}
        </Typography>
      </Box>
      <Chip icon={label.icon} label={label.text} variant="outlined" data-testid="visitor-state" />
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={onCorrect} sx={{ minHeight: 48 }}>
          Correct
        </Button>
        {entry.state === 'on_site' && (
          <Button variant="contained" onClick={onExit} disabled={exiting} sx={{ minHeight: 48 }}>
            {exiting ? 'Saving' : 'Record departure'}
          </Button>
        )}
      </Stack>
    </Paper>
  );
}

export default function SecurityVisitorRegister() {
  const list = useSecurityVisitorEntries();
  const exit = useExitSecurityVisitorEntry();
  const [correcting, setCorrecting] = useState<SecurityVisitorEntry | null>(null);
  const [exitFailure, setExitFailure] = useState<{ id: string; error: unknown } | null>(null);
  // One intent per pending departure: an unchanged retry replays the same intent.
  const exitIntents = useRef<Record<string, string>>({});

  const recordExit = (entryId: string) => {
    const intentId = exitIntents.current[entryId] ?? newSecurityOpsIntentId();
    exitIntents.current[entryId] = intentId;
    exit.mutate(
      { recordId: entryId, intentId },
      {
        onSuccess: () => {
          delete exitIntents.current[entryId];
          setExitFailure(null);
        },
        onError: (error) => setExitFailure({ id: entryId, error }),
      },
    );
  };

  const entries = list.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <SecurityOpsPage
      title="Visitor register"
      description="Purpose-limited record of visitor entry and departure for your school."
      errors={[list.error]}
    >
      <SecurityVisitorEntryForm />
      <Typography component="h2" variant="h6" sx={{ mt: 3 }}>
        Recorded entries
      </Typography>
      {exitFailure && (
        <SecurityOpsRefusal
          error={exitFailure.error}
          onRetry={() => recordExit(exitFailure.id)}
        />
      )}
      {list.isLoading ? (
        <SecurityOpsLoading label="Loading visitor entries" />
      ) : list.error ? (
        <SecurityOpsRefusal title="Could not load" error={list.error} onRetry={() => void list.refetch()} />
      ) : entries.length === 0 ? (
        <SecurityOpsEmpty text={SECURITY_OPS_UI_COPY.noVisitors} />
      ) : (
        <Stack component="ul" spacing={1} sx={{ p: 0, m: 0 }}>
          {entries.map((entry) => (
            <VisitorRow
              key={entry.id}
              entry={entry}
              exiting={exit.isPending && exit.variables?.recordId === entry.id}
              onExit={() => recordExit(entry.id)}
              onCorrect={() => setCorrecting(entry)}
            />
          ))}
        </Stack>
      )}
      <SecurityOpsLoadMore
        hasMore={!!list.hasNextPage}
        loading={list.isFetchingNextPage}
        onMore={() => void list.fetchNextPage()}
      />
      <SecurityVisitorCorrectionDialog entry={correcting} onClose={() => setCorrecting(null)} />
    </SecurityOpsPage>
  );
}
