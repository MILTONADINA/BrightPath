/**
 * US-86.3 excuse outcome, restricted evidence and decision. The default view
 * is the operational outcome only. Restricted evidence is fetched only when a
 * reviewer explicitly asks; any not-found or denial reads "Not available" so
 * the screen never reveals whether evidence exists.
 */
import { useState, type FormEvent } from 'react';
import {
  Box, Button, FormControlLabel, List, ListItem, Radio, RadioGroup, Stack, TextField, Typography,
} from '@mui/material';
import {
  caseworkApi,
  type CaseworkExcuseEvidence,
  type CaseworkExcuseOutcome,
} from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkEmpty,
  CaseworkError,
  CaseworkSkeleton,
  LiveRegion,
  StatusLabel,
  type StatusTone,
} from './CaseworkStates';
import { useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { t } from './casework-messages';

const OUTCOME_TONE: Record<string, StatusTone> = { APPROVED: 'ok', REJECTED: 'denied', REQUESTED: 'pending' };
const OUTCOME_LABEL: Record<string, string> = { APPROVED: 'Approved', REJECTED: 'Not approved', REQUESTED: 'Waiting for a decision' };

export function ExcuseOutcomeSummary({ outcome }: { outcome: CaseworkExcuseOutcome }) {
  return (
    <Stack spacing={0.5} data-testid="excuse-outcome">
      <StatusLabel tone={OUTCOME_TONE[outcome.outcome] ?? 'info'}
        label={t('excuse.outcome', { outcome: OUTCOME_LABEL[outcome.outcome] ?? outcome.outcome })} />
      <Typography variant="body2">Effect on attendance count: {outcome.denominator_effect ?? 'None recorded'}</Typography>
      <Typography variant="body2" color="text.secondary">Decision version {outcome.decision_version}</Typography>
      <Typography variant="body2" color="text.secondary">{t('excuse.outcome_only')}</Typography>
    </Stack>
  );
}

function EvidenceView({ excuseId }: { excuseId: string }) {
  const action = useCaseworkAction<CaseworkExcuseEvidence>();
  const [asked, setAsked] = useState(false);

  async function open() {
    setAsked(true);
    await action.run(() => caseworkApi.excuseEvidence(excuseId));
  }

  if (!asked) {
    return (
      <Box>
        <Button variant="outlined" onClick={() => void open()} sx={{ minHeight: 48 }}>{t('excuse.evidence.open')}</Button>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Only authorised health-evidence reviewers can open this. Every opening is recorded.
        </Typography>
      </Box>
    );
  }
  if (action.pending) return <CaseworkSkeleton rows={2} />;
  if (action.error) {
    // No existence leak: denied and not-found both read "Not available".
    const kind = action.error.kind;
    if (kind === 'not_available' || kind === 'denied') {
      return <Typography data-testid="excuse-evidence-unavailable">{t('state.not_available')}</Typography>;
    }
    return <CaseworkError error={action.error} />;
  }
  const items = action.result?.evidence ?? [];
  if (items.length === 0) return <CaseworkEmpty message={t('excuse.evidence.empty')} />;
  return (
    <List dense aria-label="Restricted evidence" data-testid="excuse-evidence">
      {items.map((item, i) => (
        <ListItem key={i} sx={{ display: 'block' }}>
          {item.scan_state === 'CLEAN' && item.reference ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <StatusLabel tone="ok" label={t('excuse.evidence.clean')} />
              <Typography variant="body2">{item.reference}</Typography>
            </Stack>
          ) : (
            <StatusLabel tone="pending" label={t('excuse.evidence.quarantined')} />
          )}
        </ListItem>
      ))}
    </List>
  );
}

function DecideExcuseForm({ outcome, onDecided }: { outcome: CaseworkExcuseOutcome; onDecided: (o: CaseworkExcuseOutcome) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkExcuseOutcome>();
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED' | ''>('');
  const [effect, setEffect] = useState('');
  const [reason, setReason] = useState('');
  const valid = decision !== '' && reason.trim().length > 0 && reason.length <= 2000 && effect.length <= 100;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() =>
      caseworkApi.decideExcuse(intent.current(), outcome.id, {
        outcome: decision,
        base_version: outcome.decision_version,
        reason: reason.trim(),
        ...(effect.trim() ? { denominator_effect: effect.trim() } : {}),
      }),
    );
    if (result) {
      intent.renew();
      onDecided(result);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('excuse.decide')}>
      <Stack spacing={1.5}>
        <RadioGroup row value={decision} aria-label="Decision"
          onChange={(e) => { intent.renew(); setDecision(e.target.value as 'APPROVED' | 'REJECTED'); }}>
          <FormControlLabel value="APPROVED" control={<Radio />} label="Approve" />
          <FormControlLabel value="REJECTED" control={<Radio />} label="Do not approve" />
        </RadioGroup>
        <TextField label="Effect on attendance count (from policy, optional)" value={effect} inputProps={{ maxLength: 100 }}
          onChange={(e) => { intent.renew(); setEffect(e.target.value); }} />
        <TextField label="Reason" required multiline minRows={2} value={reason} inputProps={{ maxLength: 2000 }}
          onChange={(e) => { intent.renew(); setReason(e.target.value); }} />
        {action.error && <CaseworkError error={action.error} />}
        <Box>
          <Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>
            {t('excuse.decide')}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

export function ExcuseReview({ outcome, onChange }: { outcome: CaseworkExcuseOutcome; onChange: (o: CaseworkExcuseOutcome) => void }) {
  const [deciding, setDeciding] = useState(false);
  return (
    <Stack spacing={2}>
      <LiveRegion><ExcuseOutcomeSummary outcome={outcome} /></LiveRegion>
      <EvidenceView key={`${outcome.id}:${outcome.decision_version}`} excuseId={outcome.id} />
      {deciding ? (
        <DecideExcuseForm outcome={outcome} onDecided={(o) => { onChange(o); setDeciding(false); }} />
      ) : (
        <Box>
          <Button variant="outlined" onClick={() => setDeciding(true)} sx={{ minHeight: 48 }}>{t('excuse.decide')}</Button>
        </Box>
      )}
    </Stack>
  );
}
