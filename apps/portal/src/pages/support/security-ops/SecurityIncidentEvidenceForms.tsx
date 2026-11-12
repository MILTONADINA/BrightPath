import { useState, type ChangeEvent } from 'react';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import {
  useAppendSecurityIncidentEvidence,
  useChangeSecurityIncidentActor,
} from '@/hooks/useSecurityOperations';
import {
  UUID_PATTERN,
  classifySecurityOpsFailure,
  newSecurityOpsIntentId,
} from './security-ops-shared';
import { SecurityOpsRefusal } from './SecurityOpsStates';

/**
 * US-33.3 evidence writes for a CURRENT incident actor:
 * - FR-006: a correction appends evidence version N+1 with a reason; the
 *   original is never erased.
 * - FR-005: a holder of security.incident.review adds or ends a handler or
 *   reviewer in the same school. The server decides; the portal only asks.
 * Neither form offers any risk, danger, label or external-report field (FR-004).
 */
function splitNames(text: string): string[] {
  return text
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .slice(0, 20);
}

function useIntent() {
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  return { intentId, renew: () => setIntentId(newSecurityOpsIntentId()) };
}

export function SecurityIncidentEvidenceForms({
  incidentId,
  onAccessEnded,
}: {
  incidentId: string;
  onAccessEnded: () => void;
}) {
  const append = useAppendSecurityIncidentEvidence();
  const actor = useChangeSecurityIncidentActor();
  const evidenceIntent = useIntent();
  const actorIntent = useIntent();
  const [description, setDescription] = useState('');
  const [persons, setPersons] = useState('');
  const [witnesses, setWitnesses] = useState('');
  const [reason, setReason] = useState('');
  const [evidenceFailure, setEvidenceFailure] = useState<unknown>(null);
  const [principalId, setPrincipalId] = useState('');
  const [role, setRole] = useState<'handler' | 'reviewer'>('handler');
  const [action, setAction] = useState<'add' | 'end'>('add');
  const [actorFailure, setActorFailure] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const onFailure = (setter: (e: unknown) => void) => (err: unknown) => {
    if (classifySecurityOpsFailure(err) === 'access_ended') onAccessEnded();
    setter(err);
  };

  const edit = (setter: (v: string) => void, renew: () => void) => (e: ChangeEvent<HTMLInputElement>) => {
    setter(e.target.value);
    renew();
    setNotice(null);
  };

  const canAppend = description.trim() !== '' && reason.trim() !== '' && !append.isPending;
  const sendEvidence = () => {
    if (!canAppend) return;
    const body: Record<string, unknown> = { description: description.trim(), reason: reason.trim() };
    const p = splitNames(persons);
    const w = splitNames(witnesses);
    if (p.length) body.persons_involved = p;
    if (w.length) body.witnesses = w;
    append.mutate(
      { recordId: incidentId, intentId: evidenceIntent.intentId, body },
      {
        onSuccess: (res) => {
          setDescription('');
          setPersons('');
          setWitnesses('');
          setReason('');
          setEvidenceFailure(null);
          evidenceIntent.renew();
          setNotice(`Evidence version ${res.version} added. Earlier versions are kept.`);
        },
        onError: onFailure(setEvidenceFailure),
      },
    );
  };

  const principalValid = UUID_PATTERN.test(principalId.trim());
  const canChangeActor = principalValid && !actor.isPending;
  const sendActor = () => {
    if (!canChangeActor) return;
    actor.mutate(
      { recordId: incidentId, intentId: actorIntent.intentId, body: { principal_id: principalId.trim(), role, action } },
      {
        onSuccess: () => {
          setPrincipalId('');
          setActorFailure(null);
          actorIntent.renew();
          setNotice(action === 'add' ? 'Actor added.' : "Actor's access ended.");
        },
        onError: onFailure(setActorFailure),
      },
    );
  };

  return (
    <Stack spacing={2} sx={{ mt: 3 }}>
      {notice && <Alert severity="info">{notice}</Alert>}
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          Add an evidence version
        </Typography>
        <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); sendEvidence(); }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField id="evidence-description" label="Description" value={description} required multiline minRows={3}
              onChange={edit(setDescription, evidenceIntent.renew)} inputProps={{ maxLength: 4000 }} fullWidth />
            <TextField id="evidence-persons" label="Persons involved (one per line)" value={persons} multiline
              onChange={edit(setPersons, evidenceIntent.renew)} fullWidth />
            <TextField id="evidence-witnesses" label="Witnesses (one per line)" value={witnesses} multiline
              onChange={edit(setWitnesses, evidenceIntent.renew)} fullWidth />
            <TextField id="evidence-reason" label="Reason for this version" value={reason} required
              onChange={edit(setReason, evidenceIntent.renew)} inputProps={{ maxLength: 500 }} fullWidth />
            <Box>
              <Button type="submit" variant="contained" disabled={!canAppend} sx={{ minHeight: 48 }}>
                {append.isPending ? 'Saving' : 'Add version'}
              </Button>
            </Box>
          </Stack>
        </Box>
        <SecurityOpsRefusal error={evidenceFailure} onRetry={canAppend ? sendEvidence : undefined} />
      </Paper>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>
          Add or end an incident actor
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Only current actors read the evidence. Ending an actor ends their access at once.
        </Typography>
        <Box component="form" noValidate onSubmit={(e) => { e.preventDefault(); sendActor(); }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField id="actor-principal" label="Staff member ID" value={principalId} required
              error={principalId !== '' && !principalValid}
              helperText={principalId !== '' && !principalValid ? 'Enter a valid staff member ID.' : ' '}
              onChange={edit(setPrincipalId, actorIntent.renew)} fullWidth />
            <TextField id="actor-role" select label="Role" value={role}
              onChange={(e) => { setRole(e.target.value as 'handler' | 'reviewer'); actorIntent.renew(); }}>
              <MenuItem value="handler">Handler</MenuItem>
              <MenuItem value="reviewer">Reviewer</MenuItem>
            </TextField>
            <TextField id="actor-action" select label="Change" value={action}
              onChange={(e) => { setAction(e.target.value as 'add' | 'end'); actorIntent.renew(); }}>
              <MenuItem value="add">Add as actor</MenuItem>
              <MenuItem value="end">End access</MenuItem>
            </TextField>
            <Box>
              <Button type="submit" variant="contained" disabled={!canChangeActor} sx={{ minHeight: 48 }}>
                {actor.isPending ? 'Saving' : 'Save actor change'}
              </Button>
            </Box>
          </Stack>
        </Box>
        <SecurityOpsRefusal error={actorFailure} onRetry={canChangeActor ? sendActor : undefined} />
      </Paper>
    </Stack>
  );
}

export default SecurityIncidentEvidenceForms;
