/**
 * Feature 86 appeal path: file an appeal against a target decision version
 * (eligibility, excuse, exception decision or notice) and record an appeal
 * outcome. The reviewer is never the original decider (enforced by the
 * backend and explained here in plain words).
 */
import { useState, type FormEvent } from 'react';
import {
  Box, Button, FormControlLabel, MenuItem, Radio, RadioGroup, Stack, TextField, Typography,
} from '@mui/material';
import {
  caseworkApi,
  CASEWORK_APPEAL_TARGETS,
  type CaseworkAppealTarget,
  type CaseworkAppealView,
} from '@/lib/api/tertiary-attendance-casework-api';
import {
  CaseworkError,
  StatusLabel,
} from './CaseworkStates';
import { isUuid, useCaseworkAction, useCaseworkIntent } from './CaseworkStates.helpers';
import { t } from './casework-messages';

const TARGET_LABEL: Record<CaseworkAppealTarget, string> = {
  ELIGIBILITY_DECISION: 'Exam eligibility decision',
  EXCUSE_DECISION: 'Excuse decision',
  EXCEPTION_DECISION: 'Exception decision',
  NOTICE: 'Advisory notice',
};
const OUTCOME_LABEL: Record<string, string> = { UPHELD: 'Upheld', NOT_UPHELD: 'Not upheld' };

export function AppealSummary({ appeal }: { appeal: CaseworkAppealView }) {
  const open = appeal.status === 'OPEN';
  return (
    <Stack spacing={0.5} data-testid="appeal-summary">
      <StatusLabel tone={open ? 'pending' : 'ok'} label={t('appeal.status', { status: open ? 'Open' : 'Decided' })} />
      <Typography variant="body2">
        Against: {TARGET_LABEL[appeal.target_kind as CaseworkAppealTarget] ?? appeal.target_kind} {appeal.target_id} (version {appeal.base_version})
      </Typography>
      {appeal.outcome && (
        <Typography variant="body2">Outcome: {OUTCOME_LABEL[appeal.outcome] ?? appeal.outcome} (version {appeal.outcome_version})</Typography>
      )}
      {open && <Typography variant="body2" color="text.secondary">{t('appeal.open_note')}</Typography>}
    </Stack>
  );
}

export function FileAppealForm({ onDone }: { onDone: (a: CaseworkAppealView) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkAppealView>();
  const [kind, setKind] = useState<CaseworkAppealTarget | ''>('');
  const [targetId, setTargetId] = useState('');
  const [baseVersion, setBaseVersion] = useState('');
  const [reasons, setReasons] = useState('');
  const version = Number(baseVersion);
  const valid = kind !== '' && isUuid(targetId) && Number.isInteger(version) && version >= 1 &&
    reasons.trim().length > 0 && reasons.length <= 4000;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() =>
      caseworkApi.fileAppeal(intent.current(), { target_kind: kind, target_id: targetId.trim(), base_version: version, reasons: reasons.trim() }),
    );
    if (result) { intent.renew(); onDone(result); }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('appeal.file')}>
      <Stack spacing={1.5}>
        <TextField select label="What is being appealed" required value={kind}
          onChange={(e) => { intent.renew(); setKind(e.target.value as CaseworkAppealTarget); }}>
          {CASEWORK_APPEAL_TARGETS.map((k) => <MenuItem key={k} value={k}>{TARGET_LABEL[k]}</MenuItem>)}
        </TextField>
        <TextField label="Decision reference" required value={targetId} onChange={(e) => { intent.renew(); setTargetId(e.target.value); }} />
        <TextField label="Decision version being appealed" required type="number" inputProps={{ min: 1 }} value={baseVersion}
          onChange={(e) => { intent.renew(); setBaseVersion(e.target.value); }} />
        <TextField label="Grounds for appeal" required multiline minRows={3} inputProps={{ maxLength: 4000 }} value={reasons}
          onChange={(e) => { intent.renew(); setReasons(e.target.value); }} />
        {action.error && <CaseworkError error={action.error} />}
        <Box><Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>{t('appeal.file')}</Button></Box>
      </Stack>
    </Box>
  );
}

export function DecideAppealForm({ appeal, onDone }: { appeal?: CaseworkAppealView | null; onDone: (a: CaseworkAppealView) => void }) {
  const intent = useCaseworkIntent();
  const action = useCaseworkAction<CaseworkAppealView>();
  const [appealId, setAppealId] = useState(appeal?.id ?? '');
  const [baseVersion, setBaseVersion] = useState(appeal ? String(appeal.outcome_version) : '0');
  const [outcome, setOutcome] = useState<'UPHELD' | 'NOT_UPHELD' | ''>('');
  const [reasons, setReasons] = useState('');
  const version = Number(baseVersion);
  const valid = isUuid(appealId) && Number.isInteger(version) && version >= 0 && outcome !== '' &&
    reasons.trim().length > 0 && reasons.length <= 4000;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid || action.pending) return;
    const result = await action.run(() =>
      caseworkApi.decideAppeal(intent.current(), appealId.trim(), { outcome, base_version: version, reasons: reasons.trim() }),
    );
    if (result) { intent.renew(); onDone(result); }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-label={t('appeal.decide')}>
      <Stack spacing={1.5}>
        <TextField label="Appeal reference" required value={appealId} onChange={(e) => { intent.renew(); setAppealId(e.target.value); }} />
        <TextField label="Current appeal outcome version (0 if none yet)" required type="number" inputProps={{ min: 0 }}
          value={baseVersion} onChange={(e) => { intent.renew(); setBaseVersion(e.target.value); }} />
        <RadioGroup row value={outcome} aria-label="Appeal outcome"
          onChange={(e) => { intent.renew(); setOutcome(e.target.value as 'UPHELD' | 'NOT_UPHELD'); }}>
          <FormControlLabel value="UPHELD" control={<Radio />} label="Uphold" />
          <FormControlLabel value="NOT_UPHELD" control={<Radio />} label="Do not uphold" />
        </RadioGroup>
        <TextField label="Reasons" required multiline minRows={3} inputProps={{ maxLength: 4000 }} value={reasons}
          onChange={(e) => { intent.renew(); setReasons(e.target.value); }} />
        <Typography variant="body2" color="text.secondary">
          You can't review an appeal against a decision you made or are otherwise involved in.
        </Typography>
        {action.error && <CaseworkError error={action.error} />}
        <Box><Button type="submit" variant="contained" disabled={!valid || action.pending} sx={{ minHeight: 48 }}>{t('appeal.decide')}</Button></Box>
      </Stack>
    </Box>
  );
}
