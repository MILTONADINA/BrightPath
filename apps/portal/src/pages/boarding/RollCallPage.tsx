/**
 * Roll-call screen (US-06.4, FR-004): open the roll for a dormitory and day,
 * mark each learner from "Unmarked", submit against the pinned version, and
 * review both versions on a stale-roster conflict. Online only: nothing is
 * saved on this device; paper roll books stay authoritative during an outage.
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOpenRollCall } from '@/hooks/useBoarding/use-roll-call';
import { useCustodyDormitories } from '@/hooks/useBoarding/use-custody-dashboard';
import { msg } from '@/components/boarding/custody/custody-messages';
import { classifyCustodyError, readErrorKind } from '@/components/boarding/custody/custody-request';
import {
  CustodyDenied,
  CustodyErrorRetry,
  CustodyUnavailable,
  NotConfirmedAlert,
  OnlineOnlyBanner,
  SafeguardingNotice,
} from '@/components/boarding/custody/CustodyStates';
import { DormitoryPicker } from '@/components/boarding/custody/DormitoryPicker';
import { RollCallSheet } from '@/components/boarding/custody/RollCallSheet';
import { useAttemptIntent } from '@/components/boarding/custody/use-attempt-intent';
import { useOnlineStatus } from '@/components/boarding/custody/use-online-status';

function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export default function RollCallPage() {
  const [params, setParams] = useSearchParams();
  const dormitoryId = params.get('dormitory') ?? '';
  const rollCallId = params.get('id');
  const online = useOnlineStatus();
  const open = useOpenRollCall();
  // FR-010: when the dormitory read is denied or not enabled for this release,
  // no "open roll call" control is offered (the picker shows the state).
  const dormitories = useCustodyDormitories();
  const readBlocked = Boolean(dormitories.error) && readErrorKind(dormitories.error) !== 'error';
  const attempt = useAttemptIntent();
  const [rollDate, setRollDate] = useState(today);
  const [openError, setOpenError] = useState<{ kind: string; error: unknown } | null>(null);

  const openRoll = () => {
    if (!dormitoryId || !rollDate || !online || open.isPending) return;
    const input = { dormitory_id: dormitoryId, roll_date: rollDate };
    const intent = attempt.intentFor(JSON.stringify(input));
    setOpenError(null);
    open.mutate(
      { input, intent },
      {
        onSuccess: (header) => {
          attempt.clear();
          setParams({ dormitory: dormitoryId, id: header.id }, { replace: true });
        },
        onError: (error) => {
          const { kind } = classifyCustodyError(error);
          if (kind !== 'not_confirmed') attempt.clear();
          setOpenError({ kind, error });
        },
      },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 } }}>
      <Box>
        <Typography variant="h4" component="h1">
          {msg('rollCall.title')}
        </Typography>
        <Typography color="text.secondary">{msg('rollCall.subtitle')}</Typography>
      </Box>
      <SafeguardingNotice />
      <OnlineOnlyBanner online={online} />
      <DormitoryPicker
        value={dormitoryId}
        onChange={(id) => setParams(id ? { dormitory: id } : {}, { replace: true })}
      />
      {dormitoryId && !rollCallId && !readBlocked ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <TextField
            type="date"
            label={msg('rollCall.date')}
            value={rollDate}
            onChange={(event) => setRollDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <Button
            variant="contained"
            onClick={openRoll}
            disabled={!online || !rollDate || open.isPending}
            sx={{ minHeight: 48 }}
          >
            {msg('rollCall.open')}
          </Button>
        </Stack>
      ) : null}
      <div aria-live="polite">
        {openError?.kind === 'not_confirmed' ? (
          <NotConfirmedAlert onRetry={openRoll} disabled={!online || open.isPending} />
        ) : null}
        {openError?.kind === 'denied' ? <CustodyDenied /> : null}
        {openError?.kind === 'unavailable' ? <CustodyUnavailable /> : null}
        {openError?.kind === 'refused' ? <CustodyErrorRetry error={openError.error} onRetry={openRoll} /> : null}
      </div>
      {rollCallId ? <RollCallSheet key={rollCallId} rollCallId={rollCallId} online={online} /> : null}
    </Box>
  );
}
