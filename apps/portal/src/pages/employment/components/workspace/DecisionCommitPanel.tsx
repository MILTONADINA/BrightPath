/**
 * feature-16 US-16.3 — commit a high-impact decision only through the approved
 * process (FR-006, FR-007, FR-012).
 *
 * The decider chooses the kind; nothing on this form derives it from a finding
 * category, allegation, score or cost. The commit button stays disabled while
 * any gate is known to be missing: gates come from the workspace and from a 422
 * EMPLOYMENT.DECISION.GATES_MISSING answer (details.missing_gates). After a 422
 * the button stays disabled until the decider changes the draft or re-checks.
 * Committing records the decision only; it ends no employment and writes no payroll.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { DECISION_KINDS, commitDecision, newIntentId, type DecisionKind } from '../../employmentApi';
import { classifyEmploymentError, gateLabel, type EmploymentErrorKind } from '../../employmentErrors';
import { ErrorState, StatusChip } from '../PageStates';
import { ConfirmDialog } from './ConfirmDialog';
import { humanize } from './RecordListTab.helpers';
import { shortRef, type WorkspaceRecord } from './workspaceModel';

const JURISDICTION = /^[A-Z]{2}(-[A-Z0-9]{1,6})?$/;

interface Draft {
  kind: DecisionKind | '';
  basisId: string;
  jurisdiction: string;
  reasonsRef: string;
  effectiveAt: string;
}
const EMPTY: Draft = { kind: '', basisId: '', jurisdiction: '', reasonsRef: '', effectiveAt: '' };

export function DecisionCommitPanel({
  staffId,
  findings,
  proposals,
  knownMissingGates,
  online,
  onCommitted,
  onRecheck,
}: {
  staffId: string;
  findings: WorkspaceRecord[];
  proposals: WorkspaceRecord[];
  knownMissingGates: string[];
  online: boolean;
  onCommitted: () => void;
  onRecheck: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [gatesFromServer, setGatesFromServer] = useState<string[]>([]);
  const [failure, setFailure] = useState<EmploymentErrorKind | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [committed, setCommitted] = useState(false);
  const intentRef = useRef(newIntentId());

  const update = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setGatesFromServer([]);
    setFailure(null);
    intentRef.current = newIntentId();
  };

  const isRedundancy = draft.kind === 'redundancy';
  const basisOptions = isRedundancy ? proposals : findings;
  const missingGates = [...new Set([...knownMissingGates, ...gatesFromServer])];
  const complete =
    draft.kind !== '' &&
    draft.basisId !== '' &&
    JURISDICTION.test(draft.jurisdiction) &&
    draft.reasonsRef.trim().length > 0 &&
    draft.effectiveAt !== '';
  const canCommit = complete && missingGates.length === 0 && online && !busy && !committed;

  const commit = async () => {
    setConfirming(false);
    setBusy(true);
    setFailure(null);
    try {
      await commitDecision(
        staffId,
        {
          decision_kind: draft.kind as DecisionKind,
          ...(isRedundancy ? { redundancy_proposal_id: draft.basisId } : { finding_id: draft.basisId }),
          jurisdiction: draft.jurisdiction,
          reasons_ref: draft.reasonsRef.trim(),
          effective_at: new Date(draft.effectiveAt).toISOString(),
        },
        intentRef.current,
      );
      setCommitted(true);
      onCommitted();
    } catch (error) {
      const c = classifyEmploymentError(error);
      if (c.kind === 'gates') setGatesFromServer(c.missingGates);
      setFailure(c.kind);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="section" aria-labelledby="decision-commit-title" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" id="decision-commit-title" sx={{ m: 0, fontSize: '1.125rem' }}>
        Record a decision
      </Box>
      <Alert severity="info" role="note">
        Recording a decision does not end employment, record an exit or change pay. Those are separate steps with their own checks.
      </Alert>
      {committed && (
        <Box role="status" aria-live="polite" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          Decision recorded <StatusChip status="done" />
        </Box>
      )}
      {failure && failure !== 'gates' && <ErrorState kind={failure} />}
      {missingGates.length > 0 && (
        <Alert severity="warning" role="alert" data-testid="missing-gates">
          <AlertTitle>The decision cannot be recorded yet</AlertTitle>
          These required steps are not complete:
          <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
            {missingGates.map((g) => (
              <li key={g} data-gate={g}>{gateLabel(g)}</li>
            ))}
          </Box>
          <Button size="small" sx={{ mt: 1 }} onClick={() => { setGatesFromServer([]); setFailure(null); onRecheck(); }}>
            Check again
          </Button>
        </Alert>
      )}
      <TextField select id="decision-kind" label="Decision type" value={draft.kind} onChange={(e) => update({ kind: e.target.value as DecisionKind, basisId: '' })}>
        {DECISION_KINDS.map((k) => (
          <MenuItem key={k} value={k}>{humanize(k)}</MenuItem>
        ))}
      </TextField>
      <TextField
        select
        id="decision-basis"
        label={isRedundancy ? 'Redundancy proposal this rests on' : 'Finding this rests on'}
        value={draft.basisId}
        disabled={draft.kind === '' || basisOptions.length === 0}
        helperText={draft.kind !== '' && basisOptions.length === 0 ? 'None recorded on this case yet.' : undefined}
        onChange={(e) => update({ basisId: e.target.value })}
      >
        {basisOptions.map((r) => (
          <MenuItem key={r.id} value={r.id}>{shortRef(r.id)}</MenuItem>
        ))}
      </TextField>
      <TextField id="decision-jurisdiction" label="Jurisdiction code" placeholder="KE" value={draft.jurisdiction}
        helperText="Two-letter country code, optionally with a region, for example KE or NG-LA."
        onChange={(e) => update({ jurisdiction: e.target.value.toUpperCase() })} />
      <TextField id="decision-reasons" label="Reference to the written reasons" value={draft.reasonsRef}
        helperText="The reasons are kept in the case record; enter their reference only."
        slotProps={{ htmlInput: { maxLength: 200 } }}
        onChange={(e) => update({ reasonsRef: e.target.value })} />
      <TextField id="decision-effective" type="datetime-local" label="Takes effect" value={draft.effectiveAt}
        slotProps={{ inputLabel: { shrink: true } }}
        onChange={(e) => update({ effectiveAt: e.target.value })} />
      <Box>
        <Button variant="contained" disabled={!canCommit} onClick={() => setConfirming(true)} aria-describedby={missingGates.length > 0 ? 'missing-gates-hint' : undefined}>
          {busy ? 'Recording…' : 'Record decision'}
        </Button>
        {missingGates.length > 0 && (
          <Box id="missing-gates-hint" component="span" sx={{ ml: 2, color: 'text.secondary' }}>
            Disabled until the steps listed above are complete.
          </Box>
        )}
      </Box>
      <ConfirmDialog
        open={confirming}
        title="Record this decision?"
        confirmLabel="Record decision"
        onCancel={() => setConfirming(false)}
        onConfirm={() => void commit()}
      >
        You are recording a {humanize(draft.kind || null).toLowerCase()} decision as the accountable person. The affected
        employee keeps the right to appeal.
      </ConfirmDialog>
    </Box>
  );
}
