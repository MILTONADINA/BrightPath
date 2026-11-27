/**
 * Hearing scheduler (feature 60 Screen Requirements; FR-010, US-60.4).
 *
 * Shows the hearing's notice and accommodation receipt checklist and the
 * Finalize control. Finalize stays disabled, with the reason shown, until
 * notice, response opportunity and advocate receipts (or an approved
 * exception) are recorded. Absence is never read as waiver. If the
 * fair-process status cannot be loaded, Finalize stays off (deny by default).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import {
  fetchHearingFairProcess,
  type HearingFairProcessStatus,
  type HearingReceiptKind,
} from '@/lib/api/disciplinary/conduct';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { CONDUCT_CASES_PATH } from './conduct-paths';
import { PARTY_ROLE_TEXT, RECEIPT_KIND_TEXT, caseReference } from './conduct-copy';
import { evaluateFairProcess, type FairProcessItem, type FairProcessItemId } from './fair-process';
import { FinalizeHearingPanel } from './FinalizeHearingPanel';
import { RecordReceiptDialog } from './RecordReceiptDialog';
import { ConductLoading, ConductOffline, ConductQueryError } from './ConductStates';

/** Which receipt the "Record" button of a checklist item starts with. */
const ITEM_RECEIPT: Partial<Record<FairProcessItemId, HearingReceiptKind>> = {
  notice: 'notice_delivered',
  response: 'participant_present',
  advocate: 'participant_present',
  accommodation: 'accommodation_provided',
};

function ChecklistItem({
  item,
  onRecord,
  canRecord,
}: {
  item: FairProcessItem;
  onRecord: (kind: HearingReceiptKind) => void;
  canRecord: boolean;
}) {
  const kind = ITEM_RECEIPT[item.id];
  const state = item.met ? (item.byException ? 'Met by approved exception' : 'Recorded') : 'Not recorded yet';
  return (
    <ListItem
      divider
      data-testid={`checklist-${item.id}`}
      secondaryAction={
        kind && !item.met ? (
          <Button size="small" variant="outlined" disabled={!canRecord} onClick={() => onRecord(kind)}>
            Record
          </Button>
        ) : undefined
      }
    >
      <ListItemIcon sx={{ minWidth: 36 }}>
        {item.met ? (
          <CheckCircleOutlineIcon aria-hidden="true" />
        ) : (
          <RadioButtonUncheckedIcon aria-hidden="true" />
        )}
      </ListItemIcon>
      <ListItemText primary={item.label} secondary={`Status: ${state}`} />
    </ListItem>
  );
}

function RecordedReceipts({ status }: { status: HearingFairProcessStatus }) {
  if (status.receipts.length === 0) {
    return <Typography color="text.secondary">No receipts are recorded for this hearing yet.</Typography>;
  }
  return (
    <List dense aria-label="Recorded receipts" disablePadding>
      {status.receipts.map((receipt) => {
        const parts = [RECEIPT_KIND_TEXT[receipt.receipt_kind] ?? receipt.receipt_kind];
        if (receipt.party_role) parts.push(PARTY_ROLE_TEXT[receipt.party_role] ?? receipt.party_role);
        if (receipt.receipt_kind === 'notice_delivered') {
          parts.push(receipt.accessible ? 'accessible format' : 'not in an accessible format');
          if (receipt.delivered_on) parts.push(`delivered ${receipt.delivered_on}`);
        }
        return (
          <ListItem key={receipt.id} disableGutters>
            <ListItemText primary={parts.join(' - ')} />
          </ListItem>
        );
      })}
    </List>
  );
}

export default function HearingScheduler() {
  const { hearingId = '' } = useParams<{ hearingId: string }>();
  const [search] = useSearchParams();
  const incidentId = search.get('case');
  const isOnline = useOnlineStatus();
  const [dialogKind, setDialogKind] = useState<HearingReceiptKind | null>(null);

  const query = useQuery({
    queryKey: ['conduct', 'fair-process', hearingId],
    queryFn: () => fetchHearingFairProcess(hearingId),
    enabled: isOnline && hearingId !== '',
    retry: false,
  });

  const readiness = evaluateFairProcess(query.isSuccess ? query.data : null);
  const canRecord = isOnline && query.isSuccess && !query.data.is_final;

  let checklist: JSX.Element;
  if (!isOnline) {
    checklist = <ConductOffline />;
  } else if (query.isPending) {
    checklist = <ConductLoading label="Loading the hearing checklist" />;
  } else if (query.isError) {
    checklist = <ConductQueryError error={query.error} onRetry={() => void query.refetch()} />;
  } else {
    checklist = (
      <>
        <Typography variant="body2">
          Hearing day (school time): {query.data.hearing_date}
        </Typography>
        <List aria-label="Fair-process checklist" disablePadding>
          {readiness.items.map((item) => (
            <ChecklistItem key={item.id} item={item} canRecord={canRecord} onRecord={setDialogKind} />
          ))}
        </List>
        <Box>
          <Button
            variant="text"
            disabled={!canRecord}
            onClick={() => setDialogKind('accommodation_required')}
          >
            Record that an accommodation is required
          </Button>
          <Button variant="text" disabled={!canRecord} onClick={() => setDialogKind('absence_recorded')}>
            Record an absence
          </Button>
        </Box>
        {query.data.approved_exception_id === null && (
          <Alert severity="info" role="note">
            No approved fair-process exception is recorded. Notice, a chance to respond and an advocate
            are all needed.
          </Alert>
        )}
        <Typography component="h3" variant="subtitle1" sx={{ mt: 1 }}>Recorded receipts</Typography>
        <RecordedReceipts status={query.data} />
      </>
    );
  }

  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Button
          component={RouterLink}
          to={incidentId ? `${CONDUCT_CASES_PATH}/${encodeURIComponent(incidentId)}` : CONDUCT_CASES_PATH}
          startIcon={<ArrowBackIcon />}
          size="small"
        >
          {incidentId ? `Back to ${caseReference(incidentId)}` : 'Back to conduct cases'}
        </Button>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, m: 0 }}>
          Hearing checklist
        </Box>
        <Typography color="text.secondary">
          Record each notice and accommodation receipt. Absence is recorded as a fact; it is never taken
          as giving up the right to respond.
        </Typography>
      </Box>

      <Paper variant="outlined" component="section" aria-label="Notice and accommodation checklist" sx={{ p: 2, display: 'grid', gap: 1 }}>
        {checklist}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <FinalizeHearingPanel hearingId={hearingId} readiness={readiness} isOnline={isOnline} />
      </Paper>

      <RecordReceiptDialog
        hearingId={hearingId}
        open={dialogKind !== null}
        initialKind={dialogKind ?? 'notice_delivered'}
        onClose={() => setDialogKind(null)}
        disabled={!canRecord}
      />
    </Box>
  );
}
