/**
 * Feature 80 posture view: two-person key rotation.
 * POST /security/keys/rotate creates a PENDING_APPROVAL request; a different
 * operator applies it with POST /security/keys/rotations/:id/approve. Both
 * carry intent_id plus an equal Idempotency-Key; the intent is kept on failure
 * (a retry cannot add a second request) and renewed only on success. Both are
 * online-only and disabled offline. No field accepts key material.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import {
  FINGERPRINT_PREFIX_PATTERN,
  KEY_ID_PATTERN,
  KEY_PURPOSES,
  UUID_PATTERN,
  approveRotation,
  asPostureError,
  newIntentId,
  requestRotation,
  type KeyPurpose,
  type KeyRotation,
} from './security-posture-api';
import { COPY, PURPOSE_LABELS, mutationMessage } from './security-posture-model';
import { Mono } from './SecurityPostureParts';

interface Props {
  online: boolean;
  /** Re-reads the posture once after a mutation settles (throttle-aware). */
  onSettled: () => void;
}

function RequestForm({ online, onSettled }: Props) {
  const [purpose, setPurpose] = useState<KeyPurpose>('BFF_SESSION_CUSTODY');
  const [keyId, setKeyId] = useState('');
  const [fingerprint, setFingerprint] = useState('');
  const [touched, setTouched] = useState(false);
  const [intentId, setIntentId] = useState(newIntentId);
  const [created, setCreated] = useState<KeyRotation | null>(null);

  // A changed body is a new intent; an unchanged retry reuses the same intent.
  const edit = <T,>(setter: (value: T) => void) => (value: T) => {
    setIntentId(newIntentId());
    setter(value);
  };
  const keyIdValid = KEY_ID_PATTERN.test(keyId);
  const fingerprintValid = FINGERPRINT_PREFIX_PATTERN.test(fingerprint);

  const mutation = useMutation({
    mutationFn: () =>
      requestRotation({ intent_id: intentId, purpose, requested_key_id: keyId, fingerprint_prefix: fingerprint }),
    onSuccess: (rotation) => {
      setCreated(rotation);
      setIntentId(newIntentId());
      setKeyId('');
      setFingerprint('');
      setTouched(false);
    },
    onSettled,
    // Online-only: never pause offline and resume (replay) on reconnect.
    networkMode: 'always',
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!online || !keyIdValid || !fingerprintValid) return;
    mutation.mutate();
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="posture-rotate-heading">
      <Typography id="posture-rotate-heading" component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {COPY.rotateTitle}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
        {COPY.rotateHelp}
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 480 }}>
        <TextField
          select
          label={COPY.fields.purpose}
          value={purpose}
          onChange={(e) => edit(setPurpose)(e.target.value as KeyPurpose)}
          disabled={!online}
        >
          {KEY_PURPOSES.map((p) => (
            <MenuItem key={p} value={p}>
              {PURPOSE_LABELS[p]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label={COPY.fields.newKeyId}
          value={keyId}
          onChange={(e) => edit(setKeyId)(e.target.value.trim())}
          error={touched && !keyIdValid}
          helperText={touched && !keyIdValid ? COPY.keyIdInvalid : ' '}
          disabled={!online}
          autoComplete="off"
          slotProps={{ htmlInput: { maxLength: 64, spellCheck: false } }}
        />
        <TextField
          label={COPY.fields.fingerprintPrefix}
          value={fingerprint}
          onChange={(e) => edit(setFingerprint)(e.target.value.trim().toLowerCase())}
          error={touched && !fingerprintValid}
          helperText={touched && !fingerprintValid ? COPY.fingerprintInvalid : ' '}
          disabled={!online}
          autoComplete="off"
          slotProps={{ htmlInput: { maxLength: 12, spellCheck: false } }}
        />
        <Box>
          <Button type="submit" variant="contained" disabled={!online || mutation.isPending}>
            {COPY.rotateSubmit}
          </Button>
        </Box>
        {mutation.isError && <Alert severity="error">{mutationMessage(asPostureError(mutation.error))}</Alert>}
        {created && !mutation.isError && (
          <Alert severity="info" role="status">
            {COPY.rotatePending} <Mono>{created.id}</Mono>
          </Alert>
        )}
      </Stack>
    </Box>
  );
}

function ApproveForm({ online, onSettled }: Props) {
  const [rotationId, setRotationId] = useState('');
  const [touched, setTouched] = useState(false);
  const [intentId, setIntentId] = useState(newIntentId);
  const [approved, setApproved] = useState(false);
  const idValid = UUID_PATTERN.test(rotationId);

  const mutation = useMutation({
    mutationFn: () => approveRotation(rotationId, intentId),
    onSuccess: () => {
      setApproved(true);
      setIntentId(newIntentId());
      setRotationId('');
      setTouched(false);
    },
    onSettled,
    networkMode: 'always',
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setApproved(false);
    if (!online || !idValid) return;
    mutation.mutate();
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="posture-approve-heading">
      <Typography id="posture-approve-heading" component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
        {COPY.approveTitle}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
        {COPY.approveHelp}
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 480 }}>
        <TextField
          label={COPY.fields.rotationId}
          value={rotationId}
          onChange={(e) => {
            // A new target is a new intent; the same target keeps its intent for retries.
            const next = e.target.value.trim();
            if (next !== rotationId) setIntentId(newIntentId());
            setRotationId(next);
          }}
          error={touched && !idValid}
          helperText={touched && !idValid ? COPY.rotationIdInvalid : ' '}
          disabled={!online}
          autoComplete="off"
          slotProps={{ htmlInput: { maxLength: 36, spellCheck: false } }}
        />
        <Box>
          <Button type="submit" variant="contained" color="secondary" disabled={!online || mutation.isPending}>
            {COPY.approveSubmit}
          </Button>
        </Box>
        {mutation.isError && <Alert severity="error">{mutationMessage(asPostureError(mutation.error))}</Alert>}
        {approved && !mutation.isError && (
          <Alert severity="success" role="status">
            {COPY.approveDone}
          </Alert>
        )}
      </Stack>
    </Box>
  );
}

export function KeyRotationPanel(props: Props) {
  return (
    <Paper component="section" aria-labelledby="posture-rotation-heading" variant="outlined" sx={{ p: 2 }}>
      <Typography id="posture-rotation-heading" component="h2" variant="h6" sx={{ mb: 1 }}>
        {COPY.rotationHeading}
      </Typography>
      <Stack spacing={3} direction={{ xs: 'column', md: 'row' }} sx={{ '& > *': { flex: 1 } }}>
        <RequestForm {...props} />
        <ApproveForm {...props} />
      </Stack>
    </Paper>
  );
}
