import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import {
  CATALOGUE_REASON_MAX,
  RESEARCH_FAMILY_LABELS,
  withdrawResearchFamily,
  type ResearchActivation,
} from '@/lib/api/university/research-families';
import { useIntentWrite } from './useIntentWrite';

const when = (iso: string) => new Date(iso).toLocaleString();

interface Props {
  school: string;
  activation: ResearchActivation;
  online: boolean;
  onDone: () => void;
}

export function ActivationItem({ school, activation, online, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { busy, failure, submit } = useIntentWrite(() => {
    setOpen(false);
    onDone();
  });
  const name = `${RESEARCH_FAMILY_LABELS[activation.family] ?? activation.family} ${activation.profile_version}`;

  const confirm = () => {
    const body = { reason: reason.trim() };
    void submit(JSON.stringify(body), (intent_id) => withdrawResearchFamily(school, activation.id, { ...body, intent_id }));
  };

  return (
    <ListItem divider alignItems="flex-start">
      <Stack spacing={1} sx={{ width: '100%' }}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Typography variant="subtitle1" component="h3">{name}</Typography>
          {activation.live ? (
            <Chip icon={<CheckCircleIcon />} label="Live" color="success" variant="outlined" />
          ) : (
            <Chip icon={<BlockIcon />} label="Withdrawn" variant="outlined" />
          )}
        </Stack>
        <Typography variant="body2">
          Activated {when(activation.activated_at)}. Reason: {activation.reason ?? 'not recorded'}
        </Typography>
        {activation.revoked_at && (
          <Typography variant="body2">
            Withdrawn {when(activation.revoked_at)}. Reason: {activation.revoke_reason ?? 'not recorded'}
          </Typography>
        )}
        {activation.live && !open && (
          <Button onClick={() => setOpen(true)} disabled={!online} aria-label={`Withdraw ${name}`} sx={{ minHeight: 48, alignSelf: 'flex-start' }}>
            Withdraw
          </Button>
        )}
        {activation.live && open && (
          <Stack spacing={1}>
            <TextField label="Reason for withdrawal" value={reason} onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: CATALOGUE_REASON_MAX }} />
            {failure && <Alert severity="error" role="alert">{failure}</Alert>}
            <Stack direction="row" spacing={1}>
              <Button variant="contained" color="error" onClick={confirm} disabled={!reason.trim() || busy || !online} sx={{ minHeight: 48 }}>
                {busy ? 'Withdrawing…' : 'Confirm withdrawal'}
              </Button>
              <Button onClick={() => setOpen(false)} disabled={busy} sx={{ minHeight: 48 }}>Cancel</Button>
            </Stack>
          </Stack>
        )}
      </Stack>
    </ListItem>
  );
}
