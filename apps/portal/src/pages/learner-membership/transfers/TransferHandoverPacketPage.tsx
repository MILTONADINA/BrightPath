/**
 * Handover packet (FR-019; US-22.7, BP-EXPORT-001). Offers only the fields the server
 * publishes as approved for the minimum packet; financial, clinical, conduct, guardian and
 * payer data have no field here and cannot be added. Issuing needs the recipient
 * confirmation, the basis, an expiry and an acknowledged irreversible-download warning.
 * Unrelated debt or library custody never blocks or enters the packet. Issued once per
 * intent; a lost answer is retried online under the same intent (FR-006).
 */
import { useState, type FormEvent } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  TRANSFER_REF_PATTERN, TRANSFER_UUID_PATTERN, getTransfer, issueHandoverPacket,
  type TransferExportBody, type TransferExportResult,
} from '@/lib/api/learner-membership/transfers';
import { availableTransferActions, formatTransferInstant } from './transfer-stage-model';
import { transferDetailPath } from './transfer-routes';
import { TRANSFER_REF_HELP } from './TransferActionForms';
import {
  TRANSFER_UNSAVED_COPY,
  TransferEmpty,
  TransferFailureView,
  TransferHeldRequestNotice,
  TransferLoading,
  TransferOfflineBanner,
} from './TransferStateViews';
import { WRAP_ANYWHERE_SX } from './TransferStateViews.helpers';
import { useIntentAction, useTransferLoad } from './useTransferRequest';

export const HANDOVER_SHARE_WARNING =
  'These details will be shared with the school you named. Once downloaded they cannot be taken back.';
const FIELD_LABELS: Record<string, string> = { full_name: 'Full name', date_of_birth: 'Date of birth', last_level_code: 'Last level or class' };
const fieldLabel = (key: string) => FIELD_LABELS[key] ?? key.replace(/[_.-]+/g, ' ');
const NOT_FOUND = { response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } };
type Key = 'fields' | 'recipient' | 'basis' | 'expiry' | 'ack';

function IssuedPacket({ result }: { result: TransferExportResult }) {
  return (
    <Box component="section" aria-labelledby="issued-packet-heading">
      <Alert severity="success" role="status" data-state="issued" sx={{ my: 2 }}>
        <AlertTitle id="issued-packet-heading">Handover packet issued</AlertTitle>
        The transfer is not complete yet: the effective handover and the destination enrolment are still to be recorded.
      </Alert>
      <Alert severity="warning" role="note" sx={{ mb: 2 }}>{result.irreversible_download_warning || HANDOVER_SHARE_WARNING}</Alert>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { sm: 'max-content 1fr' }, gap: 1 }}>
        {result.packet.fields.map((field) => (
          <Box key={field} sx={{ display: 'contents' }}>
            <Typography component="dt" sx={{ fontWeight: 600 }}>{fieldLabel(field)}</Typography>
            <Typography component="dd" sx={{ m: 0, ...WRAP_ANYWHERE_SX }} dir="auto">
              {result.packet.values ? result.packet.values[field] ?? 'Not held' : 'Sent to the recipient only'}
            </Typography>
          </Box>
        ))}
        <Typography component="dt" sx={{ fontWeight: 600 }}>Expires</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{formatTransferInstant(result.packet.expires_at)}</Typography>
      </Box>
    </Box>
  );
}

export function TransferHandoverPacketPage() {
  const { transferId = '' } = useParams<{ transferId: string }>();
  const online = useOnlineStatus();
  const load = useTransferLoad(`handover|${transferId}`, () =>
    TRANSFER_UUID_PATTERN.test(transferId) ? getTransfer(transferId) : Promise.reject(NOT_FOUND),
  );
  const [fields, setFields] = useState<string[]>([]);
  const [recipient, setRecipient] = useState('');
  const [basis, setBasis] = useState('');
  const [expiry, setExpiry] = useState('');
  const [ack, setAck] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const action = useIntentAction((body: TransferExportBody, intentId: string) => issueHandoverPacket(transferId, body, intentId));
  const frozen = action.locked || action.status === 'sending';
  const saga = load.data;
  const approved = saga?.approved_packet_fields ?? [];
  const allowed = saga ? availableTransferActions(saga.direction, saga.state).exportPacket : false;

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (action.locked) return void action.retry();
    const expiresAt = expiry ? new Date(expiry) : null;
    const next: Partial<Record<Key, string>> = {
      fields: fields.length > 0 && fields.every((f) => approved.includes(f)) ? undefined : 'Choose at least one approved field.',
      recipient: TRANSFER_REF_PATTERN.test(recipient.trim()) ? undefined : `Enter the recipient confirmation reference. ${TRANSFER_REF_HELP}`,
      basis: TRANSFER_REF_PATTERN.test(basis.trim()) ? undefined : `Enter the basis reference. ${TRANSFER_REF_HELP}`,
      expiry: expiresAt && !Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() > Date.now() ? undefined : 'Choose an expiry in the future.',
      ack: ack ? undefined : 'Confirm that you understand the details cannot be taken back.',
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || !expiresAt) return;
    void action.submit({
      fields: approved.filter((f) => fields.includes(f)),
      recipient_confirmation_ref: recipient.trim(),
      basis_ref: basis.trim(),
      expires_at: expiresAt.toISOString(),
      irreversible_download_acknowledged: true,
    });
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">Handover packet</Typography>
      <Link component={RouterLink} to={transferDetailPath(transferId)}>Back to the transfer</Link>
      <Box sx={{ mt: 2 }}><TransferOfflineBanner online={online} /></Box>
      {load.status === 'loading' ? <TransferLoading label="Loading the approved packet fields…" /> : null}
      {load.status === 'failed' ? <TransferFailureView failure={load.failure} onRetry={load.reload} /> : null}
      {action.status === 'succeeded' && action.result ? <IssuedPacket result={action.result} /> : null}

      {saga && action.status !== 'succeeded' && !allowed ? (
        <TransferEmpty title="A packet cannot be issued in this state">
          The packet is issued only after the destination accepts the transfer. Return to the transfer to see its stages.
        </TransferEmpty>
      ) : null}
      {saga && action.status !== 'succeeded' && allowed && approved.length === 0 ? (
        <TransferEmpty title="No packet fields are approved yet">
          The school has not approved which details may be shared, so no packet can be issued. Nothing was shared.
        </TransferEmpty>
      ) : null}

      {saga && action.status !== 'succeeded' && allowed && approved.length > 0 ? (
        <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'grid', gap: 2, maxWidth: 640, mt: 2 }}>
          <Typography variant="body2">
            Only the approved minimum details are listed. Fees, library items, health, conduct and family details are never part of a packet. {TRANSFER_UNSAVED_COPY}
          </Typography>
          <FormControl component="fieldset" required error={Boolean(errors.fields)} disabled={frozen}>
            <FormLabel component="legend">Details to share</FormLabel>
            <FormGroup>
              {approved.map((field) => (
                <FormControlLabel key={field} label={fieldLabel(field)} control={
                  <Checkbox checked={fields.includes(field)}
                    onChange={(e) => setFields((prev) => (e.target.checked ? [...prev, field] : prev.filter((f) => f !== field)))} />
                } />
              ))}
            </FormGroup>
            {errors.fields ? <FormHelperText role="alert">{errors.fields}</FormHelperText> : null}
          </FormControl>
          <TextField label="Recipient confirmation reference" value={recipient} onChange={(e) => setRecipient(e.target.value)} required
            disabled={frozen} error={Boolean(errors.recipient)}
            helperText={errors.recipient ?? `Where the receiving school's identity was confirmed. ${TRANSFER_REF_HELP}`}
            slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }} />
          <TextField label="Basis reference" value={basis} onChange={(e) => setBasis(e.target.value)} required disabled={frozen}
            error={Boolean(errors.basis)} helperText={errors.basis ?? `The consent or legal basis for sharing. ${TRANSFER_REF_HELP}`}
            slotProps={{ htmlInput: { maxLength: 200, autoComplete: 'off', dir: 'auto' } }} />
          <TextField label="Expires at" type="datetime-local" value={expiry} onChange={(e) => setExpiry(e.target.value)} required
            disabled={frozen} error={Boolean(errors.expiry)}
            helperText={errors.expiry ?? 'In this device\'s time zone. After this the recipient can no longer open the packet.'}
            slotProps={{ inputLabel: { shrink: true } }} />
          <Alert severity="warning" role="note">{HANDOVER_SHARE_WARNING}</Alert>
          <FormControl error={Boolean(errors.ack)} disabled={frozen}>
            <FormControlLabel control={<Checkbox checked={ack} onChange={(e) => setAck(e.target.checked)} />}
              label="I understand that once the recipient downloads these details they cannot be taken back." />
            {errors.ack ? <FormHelperText role="alert">{errors.ack}</FormHelperText> : null}
          </FormControl>
          {action.failure ? (
            <TransferFailureView failure={action.failure} onRetry={action.locked ? () => void action.retry() : undefined}
              retryLabel="Retry the same request" onDiscard={action.locked ? action.discard : undefined} />
          ) : null}
          {action.locked ? <TransferHeldRequestNotice /> : null}
          <Box>
            <Button type="submit" variant="contained" disabled={!online || action.status === 'sending'} sx={{ minHeight: 48 }}>
              {action.status === 'sending' ? 'Sending…' : action.locked ? 'Retry the same request' : 'Issue handover packet'}
            </Button>
            {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

export default TransferHandoverPacketPage;
