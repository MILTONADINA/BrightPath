/**
 * One logbook entry in the supervisor view (US-92.4, US-92.7): claim-state chip
 * with text, the exact version, evidence scan state, counted versus uncounted
 * supervisor attestations, correction history, and actions that are disabled
 * with a visible reason rather than hidden.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useLogbookClaimState } from '@/hooks/useTvet/logbookAttest';
import type { LogbookHistoryRow, SupervisorLogEntry } from './logbook-wire-types';
import { ClaimStateChip } from './ClaimStateChip';
import { AttestEntryDialog } from './AttestEntryDialog';
import { RaiseDisputeDialog, ResolveDisputeDialog } from './DisputeDialogs';
import { CorrectionHistory } from './CorrectionHistory';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT } from './logbook-errors';

export interface EntryContext {
  employerOutage: boolean;
  /** Placement suspended or unsafe activity open: no attestation offered. */
  stopped: boolean;
  historyRows: LogbookHistoryRow[] | undefined;
  historyUnavailable: boolean;
  historyLoading: boolean;
  onReload: () => void;
}

type OpenDialog = 'attest' | 'dispute' | 'resolve' | null;

export function attestBlockReason(args: {
  stopped: boolean;
  claimState: string | undefined;
  claimVersion: number | undefined;
  entryVersion: number;
  counted: number;
}): string | null {
  if (args.stopped) return 'Attestation is stopped while the placement is suspended or unsafe.';
  if (!args.claimState) return 'The claim state has not loaded.';
  if (args.claimVersion !== undefined && args.claimVersion !== args.entryVersion) {
    return 'This entry changed after the page loaded. Reload to attest the current version.';
  }
  if (args.claimState === 'disputed') return 'A disputed version cannot be attested until resolved.';
  if (args.claimState === 'superseded') return 'This version was corrected; attest the newer entry.';
  if (args.counted > 0) return 'This version already has a counted supervisor attestation.';
  return null;
}

export function SupervisorEntryCard({ entry, ctx }: { entry: SupervisorLogEntry; ctx: EntryContext }) {
  const claim = useLogbookClaimState(entry.id);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const openDialog = (d: OpenDialog) => {
    setDialogKey((k) => k + 1);
    setDialog(d);
  };
  const claimError = claim.error ? classifyLogbookError(claim.error) : null;
  const blockReason = attestBlockReason({
    stopped: ctx.stopped,
    claimState: claim.data?.claim_state,
    claimVersion: claim.data?.entry_version,
    entryVersion: entry.entry_version,
    counted: entry.counted_supervisor_attestations,
  });
  const disputeId = claim.data?.open_dispute_id ?? null;
  const canDispute = !!claim.data && claim.data.claim_state !== 'superseded' && !disputeId;

  return (
    <Card variant="outlined" component="article" aria-label={`Log entry ${entry.entry_date}`}>
      <CardContent>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ justifyContent: 'space-between', mb: 1 }}>
          <Box>
            <Typography variant="subtitle1" component="h3">
              {entry.entry_date}
              {entry.week_number !== null ? ` · Week ${entry.week_number}` : ''}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Version {entry.entry_version}
              {entry.hours_worked !== null ? ` · ${entry.hours_worked} h claimed` : ''}
            </Typography>
          </Box>
          <ClaimStateChip
            state={claim.data?.claim_state}
            entry={entry}
            employerOutage={ctx.employerOutage}
          />
        </Stack>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
          {entry.activities_description}
        </Typography>
        {entry.skills_learned && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Skills: {entry.skills_learned}
          </Typography>
        )}

        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2">Evidence</Typography>
          {entry.evidence.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              None released. The entry remains an unverified claim.
            </Typography>
          ) : (
            <Box component="ul" sx={{ m: 0, pl: 3 }}>
              {entry.evidence.map((ev) => (
                <li key={ev.id}>
                  <Typography variant="body2">
                    {ev.purpose === 'timestamped_photo' ? 'Timestamped photo' : 'Document'} (version{' '}
                    {ev.entry_version}) — {ev.scan_state === 'quarantined'
                      ? 'quarantined; does not count as evidence'
                      : ev.scan_state}
                  </Typography>
                </li>
              ))}
            </Box>
          )}
        </Box>

        <Typography variant="body2" sx={{ mt: 2 }} data-testid="attestation-counts">
          Learner {entry.learner_attested ? 'attested' : 'has not attested'} this version.
          Counted supervisor attestations: {entry.counted_supervisor_attestations}.
          {entry.uncounted_supervisor_attestations > 0 &&
            ` Not counted (signer authority not in force at signing): ${entry.uncounted_supervisor_attestations}.`}
        </Typography>

        {claimError && (
          <Alert severity="error" sx={{ mt: 2 }} role="alert">
            {LOGBOOK_ERROR_TEXT[claimError.kind]}
          </Alert>
        )}
        {blockReason && claim.data && (
          <Alert severity="info" sx={{ mt: 2 }} role="status" data-testid="attest-block-reason">
            {blockReason}
          </Alert>
        )}

        <Box sx={{ mt: 2 }}>
          <CorrectionHistory
            entryId={entry.id}
            rows={ctx.historyRows}
            unavailable={ctx.historyUnavailable}
            loading={ctx.historyLoading}
          />
        </Box>
      </CardContent>
      <CardActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button
          variant="contained"
          disabled={!!blockReason}
          onClick={() => openDialog('attest')}
        >
          Attest version {entry.entry_version}
        </Button>
        <Button variant="outlined" color="error" disabled={!canDispute} onClick={() => openDialog('dispute')}>
          Dispute
        </Button>
        {disputeId && (
          <Button variant="outlined" onClick={() => openDialog('resolve')}>
            Resolve dispute
          </Button>
        )}
      </CardActions>

      {dialog === 'attest' && (
        <AttestEntryDialog key={dialogKey} open entry={entry} onClose={() => setDialog(null)} onReload={ctx.onReload} />
      )}
      {dialog === 'dispute' && (
        <RaiseDisputeDialog
          key={dialogKey}
          open
          entryId={entry.id}
          entryVersion={entry.entry_version}
          onClose={() => setDialog(null)}
          onReload={ctx.onReload}
        />
      )}
      {dialog === 'resolve' && disputeId && (
        <ResolveDisputeDialog
          key={dialogKey}
          open
          disputeId={disputeId}
          onClose={() => setDialog(null)}
          onReload={ctx.onReload}
        />
      )}
    </Card>
  );
}
