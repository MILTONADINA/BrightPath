/**
 * FR-001 / US-49.1 administrator form: activate a metric definition. Every
 * element is required by the server; the form does not pre-block a missing
 * element so the server's typed ALUMNI.METRIC.NOT_MEASURED denial (with the
 * list of missing elements) is what the administrator sees. Nothing is
 * collected until activation succeeds.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMutation } from '@tanstack/react-query';
import {
  activateAlumniMetric,
  classifyAlumniOutcomesError,
  METRIC_DEFINITION_ELEMENTS,
  missingElementsOf,
  newIntentId,
  type AlumniActivateMetricInput,
  type MetricActivation,
  type MetricDefinitionElement,
} from '@/lib/api/alumni-outcomes';
import { ELEMENT_LABELS, nameElements } from './OutcomeStates.helpers';

type Fields = Record<MetricDefinitionElement | 'name', string>;
const EMPTY = Object.fromEntries(['name', ...METRIC_DEFINITION_ELEMENTS].map((k) => [k, ''])) as Fields;

function toInput(fields: Fields): AlumniActivateMetricInput {
  const input: AlumniActivateMetricInput = { name: fields.name.trim() };
  for (const key of METRIC_DEFINITION_ELEMENTS) {
    const value = fields[key].trim();
    if (!value) continue;
    if (key === 'min_cohort') {
      const n = Number(value);
      if (Number.isInteger(n)) input.min_cohort = n;
    } else {
      input[key] = value;
    }
  }
  return input;
}

export function MetricActivationForm({
  orgId,
  onActivated,
}: {
  orgId: string;
  onActivated: (activation: MetricActivation, name: string) => void;
}) {
  const [fields, setFields] = useState<Fields>(EMPTY);
  const intent = useRef<string | null>(null);
  const activate = useMutation({
    mutationFn: (input: AlumniActivateMetricInput) => {
      intent.current ??= newIntentId();
      return activateAlumniMetric(orgId, intent.current, input);
    },
    onSuccess: (res, input) => {
      intent.current = null;
      setFields(EMPTY);
      onActivated(res, input.name);
    },
  });
  const set = (key: keyof Fields, value: string) => {
    intent.current = null; // a changed definition is a new intent
    setFields((f) => ({ ...f, [key]: value }));
  };
  const error = activate.error ? classifyAlumniOutcomesError(activate.error) : null;
  const missing = error?.kind === 'NOT_MEASURED' ? missingElementsOf(error) : [];

  return (
    <Box component="form" aria-label="Activate a metric definition" noValidate
      onSubmit={(e) => { e.preventDefault(); if (fields.name.trim()) activate.mutate(toInput(fields)); }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="body2" color="text.secondary">
        A metric is collected only when every element below is approved. A missing element denies activation.
      </Typography>
      <TextField size="small" label="Measure name" required value={fields.name}
        inputProps={{ maxLength: 200 }} onChange={(e) => set('name', e.target.value)} />
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        {METRIC_DEFINITION_ELEMENTS.map((key) => (
          <TextField key={key} size="small" label={ELEMENT_LABELS[key]} value={fields[key]}
            type={key === 'min_cohort' ? 'number' : 'text'}
            inputProps={key === 'min_cohort' ? { min: 10, step: 1 } : { maxLength: 500 }}
            onChange={(e) => set(key, e.target.value)} />
        ))}
      </Box>
      <Box>
        <Button type="submit" variant="contained" disabled={activate.isPending || !fields.name.trim()} sx={{ minHeight: 36 }}>
          {activate.isPending ? 'Activating…' : 'Activate metric'}
        </Button>
      </Box>
      {error?.kind === 'NOT_MEASURED' && (
        <Alert severity="warning" role="alert">
          Not activated: nothing will be collected.
          {missing.length > 0 && ` Missing: ${nameElements(missing)}.`}
        </Alert>
      )}
      {error && error.kind !== 'NOT_MEASURED' && (
        <Alert severity="error" role="alert">
          {error.kind === 'OFFLINE'
            ? 'You are offline. Nothing was sent and nothing is saved locally.'
            : error.kind === 'DENIED'
              ? 'Your role cannot activate metrics.'
              : error.kind === 'DISABLED'
                ? 'Metric activation is not available in this release.'
                : 'Activation was not confirmed. Retry; the same request will be replayed.'}
        </Alert>
      )}
    </Box>
  );
}
