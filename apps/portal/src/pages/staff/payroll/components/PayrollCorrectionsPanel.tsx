/**
 * Corrections panel (US-29.6; FR-007, FR-008). A correction appends a new
 * version linked to the prior one; settled history is never edited. The panel
 * shows every linked version and the exact remaining payable headroom the
 * server reports. The delta is an exact signed decimal string, never a number.
 */
import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { usePayrollCopy, type PayrollCopyKey } from '../payrollCopy';
import { keepsIntent, parsePayrollError, type PayrollError } from '../payrollErrors';
import { approvePayrollCorrection, correctPayrollRun } from '../payrollApi';
import { usePayrollIntent } from '../payrollHooks';
import { PAYROLL_DELTA_PATTERN, formatPayrollMoney } from '../payrollMoney';
import {
  PAYROLL_CORRECTION_KINDS,
  type PayrollCorrectionKind,
  type PayrollCorrectionResponse,
  type PayrollHeadroom,
  type PayrollRunVersion,
} from '../payrollTypes';
import { PayrollErrorState, PayrollMoney } from './PayrollStates';

function mergeVersion(list: PayrollRunVersion[], next: PayrollRunVersion): PayrollRunVersion[] {
  const key = (v: PayrollRunVersion) => `${v.runId}:${v.version}:${v.correctionId ?? ''}`;
  const rest = list.filter((v) => key(v) !== key(next));
  return [...rest, next].sort((a, b) => a.version - b.version);
}

export function PayrollCorrectionsPanel(props: { runId: string; initialVersions?: PayrollRunVersion[] | null }) {
  const { runId, initialVersions } = props;
  const t = usePayrollCopy();
  const [versions, setVersions] = useState<PayrollRunVersion[]>(() => [...(initialVersions ?? [])]);
  const [headroom, setHeadroom] = useState<PayrollHeadroom | null>(null);
  const [kind, setKind] = useState<PayrollCorrectionKind>('LATE_RETURN');
  const [delta, setDelta] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PayrollError | null>(null);
  const { intentId, renew } = usePayrollIntent();
  const approvalIntents = useRef(new Map<string, string>());
  const deltaValid = PAYROLL_DELTA_PATTERN.test(delta.trim());

  // A changed body is a new intent: reusing an id with another body is refused.
  useEffect(() => {
    renew();
  }, [kind, delta, renew]);

  const apply = (response: PayrollCorrectionResponse) => {
    setVersions((list) => mergeVersion(list, response.version));
    setHeadroom(response.headroom);
  };

  const call = async (action: () => Promise<void>, onRefused: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      const parsed = parsePayrollError(err, navigator.onLine);
      if (!keepsIntent(parsed)) onRefused();
      setError(parsed);
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    call(async () => {
      apply(await correctPayrollRun({ runId, intentId, kind, deltaNet: delta.trim() }));
      setDelta('');
    }, renew);

  const approve = (correctionId: string) =>
    call(async () => {
      const intents = approvalIntents.current;
      if (!intents.has(correctionId)) intents.set(correctionId, crypto.randomUUID());
      apply(await approvePayrollCorrection(runId, correctionId, intents.get(correctionId) as string));
      intents.delete(correctionId);
    }, () => approvalIntents.current.delete(correctionId));

  return (
    <Box data-testid="payroll-corrections">
      <Typography variant="body2" sx={{ mb: 2 }}>{t('payroll.corr.history')}</Typography>
      <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); if (deltaValid) void submit(); }}
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start', mb: 2 }}>
        <FormControl size="small" sx={{ minInlineSize: 200 }}>
          <InputLabel id="payroll-corr-kind">{t('payroll.corr.kind')}</InputLabel>
          <Select labelId="payroll-corr-kind" label={t('payroll.corr.kind')} value={kind}
            onChange={(e) => setKind(e.target.value as PayrollCorrectionKind)}>
            {PAYROLL_CORRECTION_KINDS.map((k) => (
              <MenuItem key={k} value={k}>{t(`payroll.corr.kind.${k}` as PayrollCopyKey)}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          size="small"
          label={t('payroll.corr.delta')}
          value={delta}
          onChange={(e) => setDelta(e.target.value)}
          error={delta !== '' && !deltaValid}
          helperText={delta !== '' && !deltaValid ? t('payroll.corr.deltaInvalid') : t('payroll.corr.deltaHelp')}
          slotProps={{ htmlInput: { inputMode: 'decimal', dir: 'ltr' } }}
        />
        <Button type="submit" variant="outlined" disabled={!deltaValid || busy}>{t('payroll.corr.submit')}</Button>
      </Box>
      {error && error.kind !== 'self_approval' ? <Box sx={{ mb: 2 }}><PayrollErrorState error={error} save /></Box> : null}

      <Typography variant="subtitle1" component="h3">{t('payroll.corr.headroom')}</Typography>
      {headroom ? (
        <Box component="dl" data-testid="payroll-headroom"
          aria-label={`${t('payroll.corr.remaining')}: ${formatPayrollMoney(headroom.remaining, headroom.currency).text}`}
          sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0, mb: 2 }}>
          <Box component="dt">{t('payroll.corr.approvedNet')}</Box>
          <Box component="dd" sx={{ m: 0 }}><PayrollMoney amount={headroom.approvedNet} currency={headroom.currency} /></Box>
          <Box component="dt">{t('payroll.corr.committed')}</Box>
          <Box component="dd" sx={{ m: 0 }}><PayrollMoney amount={headroom.committed} currency={headroom.currency} /></Box>
          <Box component="dt" sx={{ fontWeight: 600 }}>{t('payroll.corr.remaining')}</Box>
          <Box component="dd" sx={{ m: 0, fontWeight: 600 }}><PayrollMoney amount={headroom.remaining} currency={headroom.currency} /></Box>
          <Box component="dt">{t('payroll.corr.released')}</Box>
          <Box component="dd" sx={{ m: 0 }}><PayrollMoney amount={headroom.returnedReleased} currency={headroom.currency} /></Box>
        </Box>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('payroll.corr.headroomUnknown')}</Typography>
      )}

      <Typography variant="subtitle1" component="h3">{t('payroll.corr.versions')}</Typography>
      {versions.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{t('payroll.corr.noVersions')}</Typography>
      ) : (
        <List dense aria-label={t('payroll.corr.versions')} data-testid="payroll-versions">
          {versions.map((v) => (
            <ListItem key={`${v.runId}:${v.version}:${v.correctionId ?? 'original'}`}
              secondaryAction={v.status === 'PENDING' && v.correctionId ? (
                <Button size="small" disabled={busy} onClick={() => void approve(v.correctionId as string)}>
                  {t('payroll.corr.approve')}
                </Button>
              ) : undefined}>
              <Typography variant="body2">
                {t('payroll.corr.versionLine', {
                  version: v.version,
                  status: v.correctionId ? (v.status ?? t('payroll.notAvailable')) : t('payroll.corr.original'),
                  net: `${formatPayrollMoney(v.approvedNet, v.currency).negative ? '−' : ''}${formatPayrollMoney(v.approvedNet, v.currency).text}`,
                })}
              </Typography>
            </ListItem>
          ))}
        </List>
      )}
      {error?.kind === 'self_approval' ? (
        <Alert severity="info" sx={{ mt: 1 }}>{t('payroll.corr.selfApproval')}</Alert>
      ) : null}
    </Box>
  );
}
