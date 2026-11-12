/**
 * One purpose's controls (FR-007, US-47.4). Each card issues exactly one PUT
 * to its own purpose path; nothing here can grant, copy or imply another
 * purpose. Channel and frequency have no default: BrightPath invents no policy
 * value, so the alumnus must choose them before opting in.
 *
 * Consent is per (purpose, channel). With no read route the current choice is
 * "not known" until a change made here is confirmed by the server, and that
 * knowledge lives only in memory for this session (nothing is cached).
 */

import * as React from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import DoNotDisturbOnOutlinedIcon from '@mui/icons-material/DoNotDisturbOnOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import NightsStayOutlinedIcon from '@mui/icons-material/NightsStayOutlined';
import {
  ALUMNI_COMMUNICATION_CHANNELS,
  ALUMNI_FREQUENCY_PERIODS,
  ALUMNI_MAX_PER_PERIOD_MAX,
  ALUMNI_MAX_PER_PERIOD_MIN,
  ALUMNI_PAID_CHANNELS,
  changeAlumniPurposeConsent,
  consentMatches,
  type AlumniCommunicationChannel,
  type AlumniCommunicationPurpose,
  type AlumniConsentChange,
  type AlumniFrequencyPeriod,
} from '@/lib/api/alumni-consents';
import {
  CHANNEL_LABELS,
  CHOOSE_BEFORE_SAVE,
  EMERGENCY_QUIET_HOURS_NOTE,
  INDETERMINATE_NOTICE,
  PAID_CHANNEL_NOTE,
  PERIOD_LABELS,
  PURPOSE_DESCRIPTIONS,
  PURPOSE_LABELS,
  SEPARATE_NOTE,
  STATE_NOT_KNOWN,
  grantedText,
  withdrawnText,
  type PrefMessage,
} from './preferences-copy';
import { classifyPreferenceError, useConsentIntent } from './preferences-state';
import { WithdrawConsentDialog } from './WithdrawConsentDialog';

const TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

type Known = { granted: true; max: number; period: AlumniFrequencyPeriod } | { granted: false };

export type PanelDenial = 'absent' | 'no_relationship';

function StatusLine({ text, known }: { text: string; known: Known | undefined }) {
  const Icon = !known ? HelpOutlineIcon : known.granted ? CheckCircleOutlineIcon : DoNotDisturbOnOutlinedIcon;
  return (
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }} role="status">
      <Icon aria-hidden fontSize="small" sx={{ mt: 0.25 }} />
      <Typography variant="body2">{text}</Typography>
    </Box>
  );
}

export function PurposePreferenceCard({
  purpose,
  online,
  onDenied,
}: {
  purpose: AlumniCommunicationPurpose;
  online: boolean;
  onDenied: (denial: PanelDenial) => void;
}) {
  const [channel, setChannel] = React.useState<AlumniCommunicationChannel | ''>('');
  const [max, setMax] = React.useState('');
  const [period, setPeriod] = React.useState<AlumniFrequencyPeriod | ''>('');
  const [known, setKnown] = React.useState<Partial<Record<AlumniCommunicationChannel, Known>>>({});
  const [notice, setNotice] = React.useState<PrefMessage | null>(null);
  const [confirming, setConfirming] = React.useState(false);
  const { intentFor, renew } = useConsentIntent();
  const label = PURPOSE_LABELS[purpose];

  const maxNum = Number(max);
  const maxOk =
    max.trim() !== '' && Number.isInteger(maxNum) && maxNum >= ALUMNI_MAX_PER_PERIOD_MIN && maxNum <= ALUMNI_MAX_PER_PERIOD_MAX;
  const canGrant = online && channel !== '' && maxOk && period !== '';
  const canWithdraw = online && channel !== '';

  const mutation = useMutation({
    mutationFn: (change: AlumniConsentChange) =>
      changeAlumniPurposeConsent(purpose, change, intentFor(`${purpose}|${JSON.stringify(change)}`)),
    onSuccess: (result, change) => {
      renew();
      if (!consentMatches(result, purpose, change.channel)) {
        setNotice(INDETERMINATE_NOTICE);
        return;
      }
      const c = result.consent;
      if (c.withdrawn_at === null && change.granted) {
        setKnown((k) => ({ ...k, [change.channel]: { granted: true, max: c.max_per_period, period: c.period as AlumniFrequencyPeriod } }));
        setNotice({ tone: 'success', text: grantedText(purpose, change.channel, c.max_per_period, c.period as AlumniFrequencyPeriod) });
      } else if (c.withdrawn_at !== null && !change.granted) {
        setKnown((k) => ({ ...k, [change.channel]: { granted: false } }));
        setNotice({ tone: 'success', text: withdrawnText(result.replayed ? null : result.queued_affected) });
      } else {
        setNotice(INDETERMINATE_NOTICE);
      }
    },
    onError: (error, change) => {
      const failure = classifyPreferenceError(error);
      if (failure.kind === 'absent' || failure.kind === 'no_relationship') {
        onDenied(failure.kind);
        return;
      }
      if (failure.kind === 'nothing_to_withdraw') {
        renew();
        setKnown((k) => ({ ...k, [change.channel]: { granted: false } }));
      }
      if (failure.kind === 'conflict') renew();
      // offline / indeterminate keep the intent: the same retry replays.
      setNotice(failure.message);
    },
  });

  const edit = (fn: () => void) => {
    fn();
    setNotice(null);
  };

  const current = channel === '' ? undefined : known[channel];
  const statusText =
    channel === '' || !current
      ? STATE_NOT_KNOWN
      : current.granted
        ? grantedText(purpose, channel, current.max, current.period)
        : withdrawnText(null);

  const grant = () => {
    if (!canGrant) return;
    mutation.mutate({ granted: true, channel: channel as AlumniCommunicationChannel, max_per_period: maxNum, period: period as AlumniFrequencyPeriod });
  };
  const confirmWithdraw = () => {
    setConfirming(false);
    if (!canWithdraw) return;
    mutation.mutate({ granted: false, channel: channel as AlumniCommunicationChannel });
  };

  const headingId = `pref-${purpose}-heading`;
  return (
    <Paper variant="outlined" component="section" aria-labelledby={headingId} sx={{ p: 2 }} data-testid={`pref-${purpose}`}>
      <Stack spacing={1.5}>
        <Typography id={headingId} variant="h6" component="h3">
          {label}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {PURPOSE_DESCRIPTIONS[purpose]} {SEPARATE_NOTE}
        </Typography>
        <StatusLine text={statusText} known={current} />
        {purpose === 'EMERGENCY' && (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
            <NightsStayOutlinedIcon aria-hidden fontSize="small" sx={{ mt: 0.25 }} />
            <Typography variant="body2">{EMERGENCY_QUIET_HOURS_NOTE}</Typography>
          </Box>
        )}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            id={`pref-${purpose}-channel`}
            select
            label="Channel"
            value={channel}
            onChange={(e) => edit(() => setChannel(e.target.value as AlumniCommunicationChannel | ''))}
            slotProps={{ select: { native: true }, input: { sx: TARGET_SX } }}
            sx={{ minWidth: 160 }}
          >
            <option value="">Choose a channel</option>
            {ALUMNI_COMMUNICATION_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {CHANNEL_LABELS[c]}
              </option>
            ))}
          </TextField>
          <TextField
            id={`pref-${purpose}-max`}
            label="At most (times)"
            type="number"
            value={max}
            onChange={(e) => edit(() => setMax(e.target.value))}
            helperText={`${ALUMNI_MAX_PER_PERIOD_MIN} to ${ALUMNI_MAX_PER_PERIOD_MAX}`}
            slotProps={{ htmlInput: { min: ALUMNI_MAX_PER_PERIOD_MIN, max: ALUMNI_MAX_PER_PERIOD_MAX, step: 1 }, input: { sx: TARGET_SX } }}
            sx={{ minWidth: 140 }}
          />
          <TextField
            id={`pref-${purpose}-period`}
            select
            label="Per"
            value={period}
            onChange={(e) => edit(() => setPeriod(e.target.value as AlumniFrequencyPeriod | ''))}
            slotProps={{ select: { native: true }, input: { sx: TARGET_SX } }}
            sx={{ minWidth: 140 }}
          >
            <option value="">Choose a period</option>
            {ALUMNI_FREQUENCY_PERIODS.map((p) => (
              <option key={p} value={p}>
                {PERIOD_LABELS[p]}
              </option>
            ))}
          </TextField>
        </Stack>
        {channel !== '' && ALUMNI_PAID_CHANNELS.includes(channel) && (
          <Typography variant="body2" color="text.secondary">
            {PAID_CHANNEL_NOTE}
          </Typography>
        )}
        {!canGrant && online && (
          <Typography variant="caption" color="text.secondary">
            {CHOOSE_BEFORE_SAVE}
          </Typography>
        )}
        {mutation.isPending && (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }} role="status" data-testid={`pref-${purpose}-saving`}>
            <CircularProgress size={20} aria-hidden />
            <Typography variant="body2">Saving your choice...</Typography>
          </Box>
        )}
        {notice && (
          <Alert severity={notice.tone} role={notice.tone === 'error' ? 'alert' : 'status'} data-testid={`pref-${purpose}-notice`}>
            {notice.text}
          </Alert>
        )}
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button variant="contained" onClick={grant} disabled={!canGrant || mutation.isPending} sx={TARGET_SX}>
            Opt in to {label}
          </Button>
          <Button
            variant="outlined"
            color="error"
            onClick={() => setConfirming(true)}
            disabled={!canWithdraw || mutation.isPending}
            sx={TARGET_SX}
          >
            Withdraw {label}
          </Button>
        </Stack>
      </Stack>
      {channel !== '' && (
        <WithdrawConsentDialog
          open={confirming}
          purpose={purpose}
          channel={channel}
          onCancel={() => setConfirming(false)}
          onConfirm={confirmWithdraw}
        />
      )}
    </Paper>
  );
}
