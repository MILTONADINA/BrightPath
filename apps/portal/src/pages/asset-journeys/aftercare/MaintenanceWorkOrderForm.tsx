/** US-58.3: issue a work order with parts, cost (amount + currency) and evidence. */
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import {
  AFTERCARE_CURRENCY_PATTERN,
  AFTERCARE_MONEY_PATTERN,
  AFTERCARE_QUANTITY_PATTERN,
  AFTERCARE_UUID_PATTERN,
  issueWorkOrder,
  type WorkOrderPart,
  type WorkOrderRecord,
} from '@/lib/api/asset-journeys-aftercare';
import { MutationOutcome } from './AftercareStates';
import { useStableIntent } from './AftercareStates.helpers';

const blankPart = (): WorkOrderPart => ({ name: '', quantity: '1', unit: 'each' });

function partValid(p: WorkOrderPart): boolean {
  return (
    p.name.trim().length > 0 &&
    AFTERCARE_QUANTITY_PATTERN.test(p.quantity) &&
    !/^0(?:\.0+)?$/.test(p.quantity) &&
    p.unit.trim().length > 0
  );
}

export function MaintenanceWorkOrderForm({
  organizationId,
  faultId: initialFaultId,
  onIssued,
}: {
  organizationId: string;
  faultId: string | null;
  onIssued: (order: WorkOrderRecord) => void;
}) {
  const [faultId, setFaultId] = useState(initialFaultId ?? '');
  const [performerId, setPerformerId] = useState('');
  const [parts, setParts] = useState<WorkOrderPart[]>([]);
  const [costAmount, setCostAmount] = useState('');
  const [costCurrency, setCostCurrency] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [resolution, setResolution] = useState('');
  useEffect(() => {
    if (initialFaultId) setFaultId(initialFaultId);
  }, [initialFaultId]);

  const inputs = { faultId, performerId, parts, costAmount, costCurrency, evidenceRef, resolution };
  const { intentId, renew } = useStableIntent(JSON.stringify(inputs));
  const mutation = useMutation({
    mutationFn: () =>
      issueWorkOrder({
        organizationId,
        intent_id: intentId,
        faultId: faultId.trim(),
        performerId: performerId.trim(),
        parts: parts.map((p) => ({ name: p.name.trim(), quantity: p.quantity, unit: p.unit.trim() })),
        costAmount,
        costCurrency,
        evidenceRef: evidenceRef.trim(),
        ...(resolution.trim() ? { resolution: resolution.trim() } : {}),
      }),
    onSuccess: (order) => {
      renew();
      onIssued(order);
    },
  });

  const amountValid = AFTERCARE_MONEY_PATTERN.test(costAmount);
  const currencyValid = AFTERCARE_CURRENCY_PATTERN.test(costCurrency);
  const valid =
    AFTERCARE_UUID_PATTERN.test(faultId.trim()) &&
    AFTERCARE_UUID_PATTERN.test(performerId.trim()) &&
    parts.length <= 50 &&
    parts.every(partValid) &&
    amountValid &&
    currencyValid &&
    evidenceRef.trim().length > 0;

  const setPart = (i: number, patch: Partial<WorkOrderPart>) =>
    setParts((all) => all.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <Box
      component="form"
      aria-labelledby="asj-wo-title"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) mutation.mutate();
      }}
      sx={{ display: 'grid', gap: 2 }}
    >
      <Typography id="asj-wo-title" variant="h6" component="h3">
        Issue a work order
      </Typography>
      <TextField label="Fault id" value={faultId} onChange={(e) => setFaultId(e.target.value)} required />
      <TextField
        label="Performer id"
        value={performerId}
        onChange={(e) => setPerformerId(e.target.value)}
        helperText="The person who will do the work. They cannot accept their own work."
        required
      />
      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 1 }}>
        <Typography component="legend" variant="subtitle2">
          Parts
        </Typography>
        {parts.map((p, i) => (
          <Box key={i} sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField size="small" label={`Part ${i + 1} name`} value={p.name} onChange={(e) => setPart(i, { name: e.target.value })} />
            <TextField
              size="small"
              label={`Part ${i + 1} quantity`}
              value={p.quantity}
              error={!AFTERCARE_QUANTITY_PATTERN.test(p.quantity)}
              onChange={(e) => setPart(i, { quantity: e.target.value.trim() })}
              inputProps={{ inputMode: 'decimal' }}
            />
            <TextField size="small" label={`Part ${i + 1} unit`} value={p.unit} onChange={(e) => setPart(i, { unit: e.target.value })} />
            <IconButton
              aria-label={`Remove part ${i + 1}`}
              onClick={() => setParts((all) => all.filter((_, j) => j !== i))}
              sx={{ width: 44, height: 44 }}
            >
              <DeleteIcon />
            </IconButton>
          </Box>
        ))}
        <Box>
          <Button onClick={() => setParts((all) => [...all, blankPart()])} disabled={parts.length >= 50} sx={{ minHeight: 44 }}>
            Add part
          </Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          label="Cost amount"
          value={costAmount}
          onChange={(e) => setCostAmount(e.target.value.trim())}
          error={costAmount.length > 0 && !amountValid}
          helperText="Exact amount, up to 4 decimal places"
          inputProps={{ inputMode: 'decimal' }}
          required
        />
        <TextField
          label="Cost currency"
          value={costCurrency}
          onChange={(e) => setCostCurrency(e.target.value.toUpperCase().slice(0, 3))}
          error={costCurrency.length > 0 && !currencyValid}
          helperText="ISO-4217 code, for example KES"
          required
        />
      </Box>
      <TextField
        label="Evidence reference"
        value={evidenceRef}
        onChange={(e) => setEvidenceRef(e.target.value)}
        inputProps={{ maxLength: 200 }}
        required
      />
      <TextField
        label="Resolution note (optional)"
        value={resolution}
        onChange={(e) => setResolution(e.target.value)}
        multiline
        minRows={2}
        inputProps={{ maxLength: 2000 }}
        helperText="A resolution note never returns the asset to service; only an accepted inspection does."
      />
      <MutationOutcome error={mutation.error} />
      <Box>
        <Button type="submit" variant="contained" disabled={!valid || mutation.isPending} sx={{ minHeight: 44 }}>
          {mutation.isPending ? 'Issuing…' : 'Issue work order'}
        </Button>
      </Box>
    </Box>
  );
}
