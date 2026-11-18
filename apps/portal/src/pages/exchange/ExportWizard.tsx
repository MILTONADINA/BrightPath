/**
 * FR-004 / US-74.2 export wizard: purpose, verified recipient, minimized
 * columns, irreversibility acknowledgement, then generate. Online-only: the
 * Generate button is disabled offline and nothing is queued. One intent_id per
 * wizard run, so a retry can never disclose twice. Keyboard-complete; the step
 * heading takes focus on every step change and the error summary on failure.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Button, Checkbox, FormControl, FormControlLabel, FormLabel, InputLabel, MenuItem,
  Radio, RadioGroup, Select, Step, StepLabel, Stepper, Typography,
} from '@mui/material';
import {
  createExportSnapshot, listExchangeRecipients, toExchangeProblem,
  type ExchangeProblem, type ExportDataset, type ExportSnapshot,
} from '@/lib/api/provider-data-exchange';
import { ExchangeEmpty, ExchangeLoading, ExchangeProblemAlert } from './ExchangeStates';
import {
  IRREVERSIBILITY_COPY, completenessLabel, formatSnapshotTime, purposeLabel,
} from './exchange-copy';

const STEPS = ['Purpose', 'Recipient', 'Columns', 'Confirm'] as const;
const FIELD_IDS = {
  purpose: 'exchange-purpose',
  recipient_id: 'exchange-recipient',
  columns: 'exchange-columns',
  acknowledge_irreversible: 'exchange-acknowledge',
};

interface Props {
  isOnline: boolean;
  onGenerated: (snapshot: ExportSnapshot) => void;
}

export function ExportWizard({ isOnline, onGenerated }: Props) {
  const [step, setStep] = useState(0);
  const [dataset, setDataset] = useState<ExportDataset>('students');
  const [purpose, setPurpose] = useState('');
  const [recipientId, setRecipientId] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ExchangeProblem | null>(null);
  const [result, setResult] = useState<ExportSnapshot | null>(null);
  const intentId = useRef<string>(crypto.randomUUID());
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  const recipients = useQuery({
    queryKey: ['exchange', 'recipients'],
    queryFn: () => listExchangeRecipients(),
    enabled: isOnline,
  });
  const verified = useMemo(() => {
    const now = Date.now();
    return (recipients.data?.items ?? []).filter(
      (r) => r.verification_state === 'verified' && r.expires_at !== null && Date.parse(r.expires_at) > now,
    );
  }, [recipients.data]);
  const purposes = useMemo(() => [...new Set(verified.flatMap((r) => r.purposes))].sort(), [verified]);
  const forPurpose = verified.filter((r) => r.purposes.includes(purpose));

  const stepped = useRef(false);
  useEffect(() => {
    if (stepped.current) headingRef.current?.focus();
    stepped.current = true;
  }, [step]);
  useEffect(() => { if (problem) errorRef.current?.querySelector<HTMLElement>('[role="alert"]')?.focus(); }, [problem]);

  if (recipients.isLoading) return <ExchangeLoading label="Loading verified recipients" />;
  if (recipients.error) return <ExchangeProblemAlert problem={toExchangeProblem(recipients.error)} />;
  if (verified.length === 0) {
    return <ExchangeEmpty message="No verified recipients yet. A recipient must be verified for a purpose before any export." />;
  }

  const canAdvance = [purpose !== '', recipientId !== '' && forPurpose.some((r) => r.id === recipientId), true, acknowledged][step];

  async function generate() {
    if (!isOnline || !acknowledged) return;
    setBusy(true);
    setProblem(null);
    try {
      const snapshot = await createExportSnapshot(intentId.current, {
        dataset, purpose, recipient_id: recipientId, acknowledge_irreversible: true,
      });
      setResult(snapshot);
      onGenerated(snapshot);
    } catch (error: unknown) {
      setProblem(toExchangeProblem(error));
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <Box role="status" aria-live="polite" sx={{ py: 2 }}>
        <Typography variant="h6" component="h3">Export snapshot generated</Typography>
        <Typography>Snapshot time: {formatSnapshotTime(result.created_at)}</Typography>
        <Typography>Completeness: {completenessLabel(result)}</Typography>
        <Typography>Columns: {result.columns.join(', ') || 'none'}</Typography>
        <Typography>Expires: {formatSnapshotTime(result.expires_at)}</Typography>
      </Box>
    );
  }

  return (
    <Box component="section" aria-labelledby="export-wizard-step" sx={{ py: 1 }}>
      <Stepper activeStep={step} alternativeLabel sx={{ mb: 2 }}>
        {STEPS.map((label) => (<Step key={label}><StepLabel>{label}</StepLabel></Step>))}
      </Stepper>
      <Typography id="export-wizard-step" ref={headingRef} tabIndex={-1} variant="h6" component="h3" sx={{ mb: 2 }}>
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </Typography>
      <Box ref={errorRef}>{problem && <ExchangeProblemAlert problem={problem} fieldIds={FIELD_IDS} />}</Box>

      {step === 0 && (
        <Box sx={{ display: 'grid', gap: 2, maxWidth: 420 }}>
          <FormControl fullWidth>
            <InputLabel id="exchange-dataset-label">Dataset</InputLabel>
            <Select labelId="exchange-dataset-label" label="Dataset" value={dataset}
              onChange={(e) => setDataset(e.target.value as ExportDataset)}>
              <MenuItem value="students">Students</MenuItem>
              <MenuItem value="staff">Staff</MenuItem>
            </Select>
          </FormControl>
          <FormControl fullWidth>
            <InputLabel id="exchange-purpose-label">Purpose</InputLabel>
            <Select labelId="exchange-purpose-label" id={FIELD_IDS.purpose} label="Purpose" value={purpose}
              onChange={(e) => { setPurpose(e.target.value); setRecipientId(''); }}>
              {purposes.map((p) => (<MenuItem key={p} value={p}>{purposeLabel(p)}</MenuItem>))}
            </Select>
          </FormControl>
        </Box>
      )}

      {step === 1 && (
        <FormControl id={FIELD_IDS.recipient_id}>
          <FormLabel id="exchange-recipient-label">Verified recipient for {purposeLabel(purpose)}</FormLabel>
          <RadioGroup aria-labelledby="exchange-recipient-label" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
            {forPurpose.map((r) => (
              <FormControlLabel key={r.id} value={r.id} control={<Radio />}
                label={`${r.display_name} (${r.channel.replace('_', ' ')}) — verified until ${formatSnapshotTime(r.expires_at ?? '')}`} />
            ))}
          </RadioGroup>
        </FormControl>
      )}

      {step === 2 && (
        <Box id={FIELD_IDS.columns}>
          <Typography>
            BrightPath derives the columns from the purpose you chose. Only the approved minimum for
            {' '}{purposeLabel(purpose)} leaves BrightPath; you cannot add columns. The generated snapshot lists the exact columns.
          </Typography>
        </Box>
      )}

      {step === 3 && (
        <Box>
          <Typography sx={{ mb: 1 }}>{IRREVERSIBILITY_COPY}</Typography>
          <FormControlLabel
            control={<Checkbox id={FIELD_IDS.acknowledge_irreversible} checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />}
            label="I understand that bytes already delivered cannot be recalled"
          />
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 1, mt: 3 }}>
        <Button disabled={step === 0 || busy} onClick={() => setStep((s) => s - 1)}>Back</Button>
        {step < STEPS.length - 1 ? (
          <Button variant="contained" disabled={!canAdvance} onClick={() => setStep((s) => s + 1)}>Next</Button>
        ) : (
          <Button variant="contained" disabled={!isOnline || !acknowledged || busy} onClick={() => void generate()}
            aria-describedby={!isOnline ? 'export-offline-note' : undefined}>
            {busy ? 'Generating…' : 'Generate'}
          </Button>
        )}
      </Box>
      {!isOnline && (
        <Typography id="export-offline-note" variant="body2" sx={{ mt: 1 }}>
          Generate is unavailable offline. Nothing is saved to send later.
        </Typography>
      )}
    </Box>
  );
}
