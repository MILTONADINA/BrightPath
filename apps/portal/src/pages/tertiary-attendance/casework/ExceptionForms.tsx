/**
 * US-86.7 academic exception request, decision and summary. Reason, evidence
 * and expiry are required; requester and approver are shown separately with
 * an expiry countdown (updated once a minute, no network polling). The
 * backend enforces the exact capability, scope and separation of duties; the
 * screen explains those denials in plain words.
 */
import { useEffect, useState, type FormEvent } from 'react';
import { Box, Button, FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography } from '@mui/material';
import { caseworkApi, type CaseworkExceptionView } from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkError,
  StatusLabel,
  type StatusTone,
} from './CaseworkStates';
import { isUuid, useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { t } from './casework-messages';

const STATE_TONE: Record<string, StatusTone> = { REQUESTED: 'pending', APPROVED: 'ok', REJECTED: 'denied' };
const STATE_LABEL: Record<string, string> = { REQUESTED: 'Waiting for approval', APPROVED: 'Approved', REJECTED: 'Not approved' };

function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function formatRemaining(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} day${days === 1 ? '' : 's'} ${hours} hour${hours === 1 ? '' : 's'}`;
  if (hours > 0) return `${hours} hour${hours === 1 ? '' : 's'} ${mins} minute${mins === 1 ? '' : 's'}`;
  return `${Math.max(mins, 1)} minute${mins === 1 ? '' : 's'}`;
}

export function ExceptionSummary({ exception }: { exception: CaseworkExceptionView }) {
  const now = useMinuteClock();
  const remaining = new Date(exception.expires_at).getTime() - now;
  const expired = remaining <= 0;
  return (
    <Stack spacing={1} data-testid="exception-summary">
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <StatusLabel tone={STATE_TONE[exception.state] ?? 'info'}
          label={t('exception.state', { state: STATE_LABEL[exception.state] ?? exception.state })} />
        <StatusLabel tone={expired ? 'denied' : 'pending'}
          label={expired ? t('exception.expired') : t('exception.expires_in', { time: formatRemaining(remaining) })} />
      </Stack>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'max-content 1fr' }, columnGap: 2, rowGap: 0.5 }}>
        <Typography component="dt" variant="body2" fontWeight={600}>Requester</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="exception-requester">
          {t('exception.requester', { id: exception.requested_by })}
        </Typography>
        <Typography component="dt" variant="body2" fontWeight={600}>Approver</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }} data-testid="exception-approver">
          {exception.approved_by ? t('exception.approver', { id: exception.approved_by }) : t('exception.approver.none')}
        </Typography>
        <Typography component="dt" variant="body2" fontWeight={600}>Exam</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{exception.exam_ref} (version {exception.exam_version})</Typography>
        <Typography component="dt" variant="body2" fontWeight={600}>Rule version</Typography>
        <Typography component="dd" variant="body2" sx={{ m: 0 }}>{exception.rule_id}</Typography>
        {exception.supersedes_id && (
          <>
            <Typography component="dt" variant="body2" fontWeight={600}>Replaces</Typography>
            <Typography component="dd" variant="body2" sx={{ m: 0 }}>{exception.supersedes_id}</Typography>
          </>
        )}
      </Box>
    </Stack>
  );
}

export function RequestExceptionForm({ onDone }: { onDone: (e: CaseworkExceptionView) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkExceptionView>();
  const [f, setF] = useState({
    learnerId: '', examRef: '', examVersion: '', ruleId: '', policyId: '', reason: '', evidence: '', expiresAt: '', supersedesId: '',
  });
  const set = (k: keyof typeof f) => (v: string) => { intent.renew(); setF((p) => ({ ...p, [k]: v })); };

  const evidence = f.evidence.split('\n').map((s) => s.trim()).filter(Boolean);
  const expiryMs = f.expiresAt ? new Date(f.expiresAt).getTime() : NaN;
  const expiryValid = Number.isFinite(expiryMs) && expiryMs > Date.now();
  const version = Number(f.examVersion);
  const valid =
    isUuid(f.learnerId) && isUuid(f.examRef) && isUuid(f.ruleId) && isUuid(f.policyId) &&
    Number.isInteger(version) && version >= 1 && f.reason.trim().length > 0 && f.reason.length <= 2000 &&
    evidence.length >= 1 && evidence.length <= 20 && evidence.every((s) => s.length <= 500) && expiryValid &&
    (f.supersedesId === '' || isUuid(f.supersedesId));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() =>
      caseworkApi.requestException(intent.current(), {
        learner_id: f.learnerId.trim(), exam_ref: f.examRef.trim(), exam_version: version, rule_id: f.ruleId.trim(),
        exception_policy_id: f.policyId.trim(), reason: f.reason.trim(), evidence_refs: evidence,
        expires_at: new Date(expiryMs).toISOString(),
        ...(f.supersedesId ? { supersedes_id: f.supersedesId.trim() } : {}),
      }),
    );
    if (result) { intent.renew(); onDone(result); }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('exception.request')}>
      <Stack spacing={1.5}>
        <TextField label="Learner reference" required value={f.learnerId} onChange={(e) => set('learnerId')(e.target.value)} />
        <TextField label="Exam reference" required value={f.examRef} onChange={(e) => set('examRef')(e.target.value)} />
        <TextField label="Exam version" required type="number" inputProps={{ min: 1 }} value={f.examVersion} onChange={(e) => set('examVersion')(e.target.value)} />
        <TextField label="Eligibility rule version" required value={f.ruleId} onChange={(e) => set('ruleId')(e.target.value)} />
        <TextField label="Approved exception policy version" required value={f.policyId} onChange={(e) => set('policyId')(e.target.value)} />
        <TextField label="Reason" required multiline minRows={2} inputProps={{ maxLength: 2000 }} value={f.reason} onChange={(e) => set('reason')(e.target.value)} />
        <TextField label="Evidence references (one per line, at least one)" required multiline minRows={2} value={f.evidence}
          onChange={(e) => set('evidence')(e.target.value)} />
        <TextField label="Expires at" required type="datetime-local" InputLabelProps={{ shrink: true }} value={f.expiresAt}
          error={f.expiresAt !== '' && !expiryValid}
          helperText={f.expiresAt !== '' && !expiryValid ? 'Choose a time in the future. An exception never lasts indefinitely.' : 'An exception never lasts indefinitely.'}
          onChange={(e) => set('expiresAt')(e.target.value)} />
        <TextField label="Replaces exception (optional)" value={f.supersedesId} onChange={(e) => set('supersedesId')(e.target.value)} />
        {action.error && <CaseworkError error={action.error} />}
        <Box><Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>{t('exception.request')}</Button></Box>
      </Stack>
    </Box>
  );
}

export function DecideExceptionForm({ exceptionId, onDone }: { exceptionId?: string; onDone: (e: CaseworkExceptionView) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkExceptionView>();
  const [id, setId] = useState(exceptionId ?? '');
  const [outcome, setOutcome] = useState<'APPROVED' | 'REJECTED' | ''>('');
  const [reason, setReason] = useState('');
  const valid = isUuid(id) && outcome !== '' && reason.trim().length > 0 && reason.length <= 2000;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() => caseworkApi.decideException(intent.current(), id.trim(), { outcome, reason: reason.trim() }));
    if (result) { intent.renew(); onDone(result); }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('exception.decide')}>
      <Stack spacing={1.5}>
        <TextField label="Exception reference" required value={id} onChange={(e) => { intent.renew(); setId(e.target.value); }} />
        <RadioGroup row value={outcome} aria-label="Decision" onChange={(e) => { intent.renew(); setOutcome(e.target.value as 'APPROVED' | 'REJECTED'); }}>
          <FormControlLabel value="APPROVED" control={<Radio />} label="Approve" />
          <FormControlLabel value="REJECTED" control={<Radio />} label="Do not approve" />
        </RadioGroup>
        <TextField label="Reason" required multiline minRows={2} inputProps={{ maxLength: 2000 }} value={reason}
          onChange={(e) => { intent.renew(); setReason(e.target.value); }} />
        <Typography variant="body2" color="text.secondary">
          You can only decide an exception someone else requested. A job title alone does not give approval authority.
        </Typography>
        {action.error && <CaseworkError error={action.error} />}
        <Box><Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>{t('exception.decide')}</Button></Box>
      </Stack>
    </Box>
  );
}
