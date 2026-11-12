/**
 * FR-009: reconciliation of a possible prior wire effect stays available
 * while new effects are denied. A read only: it never retries or creates an
 * attempt. An INDETERMINATE attempt is resolved by reconciling its original
 * intent, never by starting another one.
 */
import { useState, type FormEvent, type ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  classifyAlumniInternationalError,
  reconcileAlumniWire,
  UUID_PATTERN,
  type AlumniWireAttempt,
} from '@/lib/api/alumni-international';
import { InternationalStatePanel } from './InternationalStatePanel';
import { failureViewState } from './international-scope';
import { WIRE_STATE_LABEL, wireAmountLabel, wireReasonLabel } from './international-labels';

interface Props {
  organizationId: string;
  isOnline: boolean;
}

function AttemptResult({ attempt }: { attempt: AlumniWireAttempt }) {
  return (
    <Box data-testid="wire-attempt" component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 1, m: 0 }}>
      <dt>Intent</dt>
      <dd style={{ margin: 0 }}>{attempt.intent_id}</dd>
      <dt>State</dt>
      <dd style={{ margin: 0 }}>{WIRE_STATE_LABEL[attempt.state] ?? attempt.state}</dd>
      <dt>Amount</dt>
      <dd style={{ margin: 0 }}>{wireAmountLabel(attempt.amount_minor, attempt.currency)}</dd>
      <dt>Reconciliation</dt>
      <dd style={{ margin: 0 }}>
        {attempt.reconciliation_open
          ? 'Open: do not start a new transfer; reconcile this intent'
          : 'Closed'}
        {attempt.reconciliation_ref ? ` (reference ${attempt.reconciliation_ref})` : ''}
      </dd>
      <dt>Reasons</dt>
      <dd style={{ margin: 0 }}>
        {attempt.denial_reasons.length === 0 ? (
          'None recorded'
        ) : (
          <Box component="ul" sx={{ m: 0, pl: 2 }}>
            {attempt.denial_reasons.map((r) => <li key={r}>{wireReasonLabel(r)}</li>)}
          </Box>
        )}
      </dd>
    </Box>
  );
}

export function WireReconciliationLookup({ organizationId, isOnline }: Props) {
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const query = useQuery({
    queryKey: ['alumni-wire-reconcile', organizationId, submitted],
    queryFn: () =>
      reconcileAlumniWire({ organization_id: organizationId, intent_id: submitted as string }),
    enabled: isOnline && !!submitted,
    retry: false,
    gcTime: 0,
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const value = input.trim();
    if (!UUID_PATTERN.test(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (value === submitted) void query.refetch();
    else setSubmitted(value);
  };

  let result: ReactElement | null = null;
  if (!isOnline) result = <InternationalStatePanel state="offline" subject="wire attempts" />;
  else if (submitted && query.isLoading) result = <InternationalStatePanel state="loading" subject="the wire attempt" />;
  else if (submitted && query.error) {
    const failure = classifyAlumniInternationalError(query.error);
    result =
      failure.kind === 'not_found' ? (
        <Alert severity="info" role="status" data-testid="wire-not-found">
          No wire attempt with this intent ID exists for this school.
        </Alert>
      ) : (
        <InternationalStatePanel state={failureViewState(failure)} subject="wire attempts" onRetry={() => void query.refetch()} />
      );
  } else if (query.data) result = <AttemptResult attempt={query.data} />;

  return (
    <Box component="section" aria-labelledby="reconcile-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="reconcile-heading" variant="h6" component="h2">
        Look up an earlier transfer attempt
      </Typography>
      <Alert severity="info">
        <AlertTitle>Reconciliation stays available</AlertTitle>
        If an earlier attempt may have taken effect, look it up by its intent ID. This never starts
        or repeats a transfer.
      </Alert>
      <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <TextField
          id="wire-intent-id"
          label="Wire intent ID"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          error={invalid}
          helperText={invalid ? 'Enter the intent ID in UUID form.' : 'The intent ID recorded with the attempt.'}
          inputProps={{ 'aria-describedby': 'wire-intent-id-helper-text', spellCheck: false }}
          disabled={!isOnline}
          sx={{ minWidth: 320 }}
        />
        <Button type="submit" variant="outlined" disabled={!isOnline} sx={{ minHeight: 44, mt: 1 }}>
          Look up attempt
        </Button>
      </Box>
      <Box aria-live="polite">{result}</Box>
    </Box>
  );
}
