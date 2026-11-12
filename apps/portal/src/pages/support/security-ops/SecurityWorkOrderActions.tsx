import { useState, type ChangeEvent } from 'react';
import { Box, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import {
  useAssignFacilityWorkOrder,
  useCompleteFacilityWorkOrder,
  type FacilityWorkOrder,
} from '@/hooks/useSecurityOperations';
import {
  EVIDENCE_KIND_PATTERN,
  FACILITY_WORK_ORDER_EVIDENCE_REQUIRED,
  UUID_PATTERN,
  newSecurityOpsIntentId,
  securityOpsCode,
  securityOpsDetailList,
} from './security-ops-shared';
import { SecurityOpsRefusal } from './SecurityOpsStates';

/**
 * US-33.4 work-order assign and close (FR-001, FR-002).
 * Close sends the completion evidence configured for the order's type. When
 * the server answers FACILITY.WORK_ORDER.EVIDENCE_REQUIRED, the missing kinds
 * it names are added as rows so the coordinator can supply them; the entered
 * rows are kept. Closing never records or displays a site-safety decision.
 */
type EvidenceRow = { kind: string; reference: string };

export function SecurityWorkOrderAssign({ order }: { order: FacilityWorkOrder }) {
  const assign = useAssignFacilityWorkOrder();
  const [assigneeId, setAssigneeId] = useState('');
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  const [failure, setFailure] = useState<unknown>(null);
  const valid = UUID_PATTERN.test(assigneeId.trim());
  const canSend = valid && !assign.isPending;
  const send = () => {
    if (!canSend) return;
    assign.mutate(
      { recordId: order.id, intentId, body: { assignee_id: assigneeId.trim() } },
      {
        onSuccess: () => {
          setAssigneeId('');
          setFailure(null);
          setIntentId(newSecurityOpsIntentId());
        },
        onError: setFailure,
      },
    );
  };
  return (
    <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); send(); }} sx={{ mt: 2 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField id={`assignee-${order.id}`} label="Assignee staff ID" value={assigneeId} size="small"
          error={assigneeId !== '' && !valid}
          helperText={assigneeId !== '' && !valid ? 'Enter a valid staff member ID.' : ' '}
          onChange={(e: ChangeEvent<HTMLInputElement>) => { setAssigneeId(e.target.value); setIntentId(newSecurityOpsIntentId()); }} />
        <Button type="submit" variant="outlined" disabled={!canSend} sx={{ minHeight: 48 }}>
          {assign.isPending ? 'Saving' : order.assignee_id ? 'Reassign' : 'Assign'}
        </Button>
      </Stack>
      <SecurityOpsRefusal error={failure} onRetry={canSend ? send : undefined} />
    </Box>
  );
}

export function SecurityWorkOrderClose({ order }: { order: FacilityWorkOrder }) {
  const complete = useCompleteFacilityWorkOrder();
  const [rows, setRows] = useState<EvidenceRow[]>([{ kind: '', reference: '' }]);
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  const [failure, setFailure] = useState<unknown>(null);
  const [missing, setMissing] = useState<string[]>([]);

  const update = (next: EvidenceRow[]) => {
    setRows(next);
    setIntentId(newSecurityOpsIntentId());
  };
  const filled = rows.filter((r) => r.kind.trim() !== '' || r.reference.trim() !== '');
  const rowsValid =
    filled.length > 0 &&
    filled.every((r) => EVIDENCE_KIND_PATTERN.test(r.kind.trim()) && r.reference.trim() !== '');
  const canSend = rowsValid && !complete.isPending;

  const send = () => {
    if (!canSend) return;
    const evidence = filled.map((r) => ({ kind: r.kind.trim(), reference: r.reference.trim() }));
    complete.mutate(
      { recordId: order.id, intentId, body: { evidence } },
      {
        onSuccess: () => {
          setFailure(null);
          setMissing([]);
          setIntentId(newSecurityOpsIntentId());
        },
        onError: (err) => {
          setFailure(err);
          if (securityOpsCode(err) === FACILITY_WORK_ORDER_EVIDENCE_REQUIRED) {
            const named = securityOpsDetailList(err, 'missing');
            setMissing(named);
            const have = new Set(rows.map((r) => r.kind.trim()));
            const add = named.filter((k) => !have.has(k)).map((kind) => ({ kind, reference: '' }));
            if (add.length) update([...rows.filter((r) => r.kind || r.reference), ...add]);
          }
        },
      },
    );
  };

  return (
    <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); send(); }} sx={{ mt: 2 }}
      aria-label={`Close work order ${order.title} with evidence`}>
      <Typography variant="subtitle2">Close with completion evidence</Typography>
      <Stack spacing={1} sx={{ mt: 1 }}>
        {rows.map((row, i) => (
          <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField size="small" id={`evidence-kind-${order.id}-${i}`} label="Evidence kind" value={row.kind}
              error={row.kind !== '' && !EVIDENCE_KIND_PATTERN.test(row.kind.trim())}
              onChange={(e: ChangeEvent<HTMLInputElement>) => update(rows.map((r, j) => (j === i ? { ...r, kind: e.target.value } : r)))} />
            <TextField size="small" id={`evidence-ref-${order.id}-${i}`} label="Reference" value={row.reference}
              inputProps={{ maxLength: 200 }} sx={{ flex: 1 }}
              onChange={(e: ChangeEvent<HTMLInputElement>) => update(rows.map((r, j) => (j === i ? { ...r, reference: e.target.value } : r)))} />
            <IconButton aria-label={`Remove evidence row ${i + 1}`} disabled={rows.length === 1}
              onClick={() => update(rows.filter((_, j) => j !== i))} sx={{ width: 48, height: 48 }}>
              <DeleteOutlineIcon />
            </IconButton>
          </Stack>
        ))}
        <Box>
          <Button startIcon={<AddIcon />} disabled={rows.length >= 20}
            onClick={() => update([...rows, { kind: '', reference: '' }])} sx={{ minHeight: 48 }}>
            Add evidence row
          </Button>
          <Button type="submit" variant="contained" disabled={!canSend} sx={{ minHeight: 48, ml: 1 }}>
            {complete.isPending ? 'Saving' : 'Close work order'}
          </Button>
        </Box>
      </Stack>
      <SecurityOpsRefusal
        error={failure}
        onRetry={canSend ? send : undefined}
        extra={missing.length > 0 ? <Typography component="p">Missing evidence: {missing.join(', ')}</Typography> : undefined}
      />
    </Box>
  );
}
