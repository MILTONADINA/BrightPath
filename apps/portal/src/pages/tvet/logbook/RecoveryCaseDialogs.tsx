/**
 * Open and route a placement recovery case (US-92.4 unsafe activity, US-92.7
 * unsafe site / device loss). Every case has a human owner and every route is
 * a human choice from the case kind's catalogue routes; nothing is automatic.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOpenPlacementCase, useRoutePlacementCase } from '@/hooks/useTvet/logbookAttest';
import {
  PLACEMENT_CASE_OPEN_KINDS,
  type PlacementCase,
  type PlacementCaseKind,
  type PlacementCaseRoute,
} from './logbook-wire-types';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT } from './logbook-errors';
import { CASE_KIND_TEXT, CASE_ROUTE_TEXT, newIntentId } from './logbook-view-helpers';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBJECT_KINDS: PlacementCaseKind[] = ['disputed_entry', 'changed_supervisor'];

function MutationError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <Alert severity="error" role="alert" sx={{ mt: 2 }}>
      {LOGBOOK_ERROR_TEXT[classifyLogbookError(error).kind]}
    </Alert>
  );
}

interface OpenProps {
  open: boolean;
  placementId: string;
  /** null when the placement version could not be read: opening is disabled. */
  placementVersion: number | null;
  /** The signed-in staff member, who becomes the case's human owner. */
  ownerId: string | null;
  onClose: () => void;
}

export function OpenCaseDialog({ open, placementId, placementVersion, ownerId, onClose }: OpenProps) {
  const [intentId] = useState(newIntentId);
  const [kind, setKind] = useState<PlacementCaseKind | ''>('');
  const [reason, setReason] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [declared, setDeclared] = useState('');
  const openCase = useOpenPlacementCase();
  const needsSubject = kind !== '' && SUBJECT_KINDS.includes(kind);
  const declaredNum = declared === '' ? null : Number(declared);
  const declaredValid = declaredNum === null || (Number.isInteger(declaredNum) && declaredNum >= 0 && declaredNum <= 100000);
  const valid =
    kind !== '' &&
    reason.trim().length > 0 &&
    (!needsSubject || UUID.test(subjectId.trim())) &&
    declaredValid &&
    placementVersion !== null &&
    !!ownerId;

  const submit = () => {
    if (!valid || kind === '' || placementVersion === null || !ownerId) return;
    openCase.mutate(
      {
        placementId,
        intentId,
        kind,
        baseVersion: placementVersion,
        ownerId,
        reason: reason.trim(),
        subjectId: needsSubject ? subjectId.trim() : null,
        declaredUnsyncedCount: kind === 'device_loss' ? declaredNum : null,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="open-case-title" fullWidth maxWidth="sm">
      <DialogTitle id="open-case-title">Open recovery case</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {placementVersion === null && (
            <Alert severity="warning">The placement version could not be read, so a case cannot be opened.</Alert>
          )}
          <Typography variant="body2">You will be the human owner of this case.</Typography>
          <TextField select label="Case" value={kind} onChange={(e) => setKind(e.target.value as PlacementCaseKind)} required>
            {PLACEMENT_CASE_OPEN_KINDS.map((k) => (
              <MenuItem key={k} value={k}>
                {CASE_KIND_TEXT[k]}
              </MenuItem>
            ))}
          </TextField>
          {kind === 'unsafe_placement' && (
            <Alert severity="error">Stop unsafe activity first. Opening this case suspends the placement.</Alert>
          )}
          {needsSubject && (
            <TextField
              label={kind === 'disputed_entry' ? 'Open dispute id' : 'Current supervisor assignment id'}
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              required
              error={subjectId !== '' && !UUID.test(subjectId.trim())}
            />
          )}
          {kind === 'device_loss' && (
            <TextField
              label="Entries the learner declares were never synced"
              type="number"
              value={declared}
              onChange={(e) => setDeclared(e.target.value)}
              error={!declaredValid}
              helperText="Stored as the learner's claim. Nothing is reconstructed from it."
              slotProps={{ htmlInput: { min: 0, max: 100000, step: 1 } }}
            />
          )}
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
        </Stack>
        <MutationError error={openCase.error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || openCase.isPending} onClick={submit}>
          {openCase.isPending ? 'Opening…' : 'Open case'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface RouteProps {
  open: boolean;
  caseRow: PlacementCase;
  /** Routes the catalogue allows for this case kind; empty means none offered. */
  allowedRoutes: PlacementCaseRoute[];
  onClose: () => void;
}

export function RouteCaseDialog({ open, caseRow, allowedRoutes, onClose }: RouteProps) {
  const [intentId] = useState(newIntentId);
  const [route, setRoute] = useState<PlacementCaseRoute | ''>('');
  const [reason, setReason] = useState('');
  const [outcomeId, setOutcomeId] = useState('');
  const [close, setClose] = useState(false);
  const routeCase = useRoutePlacementCase();
  const needsOutcome = route === 'explicit_incomplete';
  const canClose = route === 'review' && caseRow.kind !== 'unsafe_placement';
  const valid = route !== '' && reason.trim().length > 0 && (!needsOutcome || UUID.test(outcomeId.trim()));

  const submit = () => {
    if (!valid || route === '') return;
    routeCase.mutate(
      {
        caseId: caseRow.id,
        intentId,
        baseCaseVersion: caseRow.case_version,
        route,
        reason: reason.trim(),
        outcomeId: needsOutcome ? outcomeId.trim() : null,
        close: canClose ? close : false,
      },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="route-case-title" fullWidth maxWidth="sm">
      <DialogTitle id="route-case-title">Route case: {CASE_KIND_TEXT[caseRow.kind]}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {allowedRoutes.length === 0 && (
            <Alert severity="warning">No recovery route is available for this case kind.</Alert>
          )}
          <TextField select label="Route" value={route} onChange={(e) => setRoute(e.target.value as PlacementCaseRoute)} required>
            {allowedRoutes.map((r) => (
              <MenuItem key={r} value={r}>
                {CASE_ROUTE_TEXT[r]}
              </MenuItem>
            ))}
          </TextField>
          {needsOutcome && (
            <TextField
              label="Recorded incomplete or terminated outcome id"
              value={outcomeId}
              onChange={(e) => setOutcomeId(e.target.value)}
              required
              error={outcomeId !== '' && !UUID.test(outcomeId.trim())}
            />
          )}
          {canClose && (
            <FormControlLabel
              control={<Checkbox checked={close} onChange={(e) => setClose(e.target.checked)} />}
              label="Close the case with this review"
            />
          )}
          <TextField
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={3}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
        </Stack>
        <MutationError error={routeCase.error} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!valid || routeCase.isPending} onClick={submit}>
          {routeCase.isPending ? 'Recording…' : 'Record route'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
