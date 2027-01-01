/**
 * J095 "New team" (feature-03 FR-024): the create form of the Team membership
 * tab. The server alone decides who may create; a refusal shows its message.
 * Name, sport and season are typed; the coach is picked by name from the
 * staff of the acting school, so no reference is a typed identifier.
 *
 * The form keeps one intent id per content: a second-factor step, a lost
 * response, trimmed whitespace or an undone edit still answers with the first
 * team, and different content gets a new id (AC-D.4).
 */
import { useMemo, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Failure } from './RecordStates';
import { callOperation } from './recordApi';
import { SearchChoiceField } from './SearchChoiceField';

const trimmed = (value: string) => value.trim();

interface NewTeam {
  name: string;
  sport: string;
  season?: string;
  coach_id?: string;
  intent_id: string;
}

export function NewTeamDialog({
  open,
  online,
  onClose,
}: {
  open: boolean;
  online: boolean;
  onClose: () => void;
}) {
  const [name, setName] = useState('');
  const [sport, setSport] = useState('');
  const [season, setSeason] = useState('');
  const [coachId, setCoachId] = useState('');
  const queryClient = useQueryClient();
  const createTeam = useMutation({
    mutationFn: (data: NewTeam) =>
      callOperation('ActivitiesSportsController_createSportsTeam', { data }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['record-choices', 'team'] });
      setName('');
      setSport('');
      setSeason('');
      setCoachId('');
      onClose();
    },
  });

  // One intent id per content signature. The map lives as long as this page,
  // so a retry, a step-up or an undone edit reuses the id of the content it
  // already sent; a signature never seen before gets a fresh id. A school
  // switch remounts the page, which starts a new map.
  const intents = useRef(new Map<string, string>());
  const signature = useMemo(
    () => JSON.stringify([trimmed(name), trimmed(sport), trimmed(season), coachId]),
    [name, sport, season, coachId],
  );
  const intentIdFor = (): string => {
    const known = intents.current.get(signature);
    if (known) return known;
    const fresh = crypto.randomUUID();
    intents.current.set(signature, fresh);
    return fresh;
  };

  const incomplete = !trimmed(name) || !trimmed(sport);
  const submit = () => {
    if (incomplete || !online) return;
    createTeam.mutate({
      name: trimmed(name),
      sport: trimmed(sport),
      season: trimmed(season) || undefined,
      coach_id: coachId || undefined,
      intent_id: intentIdFor(),
    });
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>New team</DialogTitle>
      <DialogContent>
        {createTeam.isError && <Failure error={createTeam.error} />}
        <TextField
          autoFocus
          margin="dense"
          label="Name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          fullWidth
          required
        />
        <TextField
          margin="dense"
          label="Sport"
          value={sport}
          onChange={(event) => setSport(event.target.value)}
          fullWidth
          required
        />
        <TextField
          margin="dense"
          label="Season"
          value={season}
          onChange={(event) => setSeason(event.target.value)}
          fullWidth
          helperText="Optional, for example the season this team plays in."
        />
        <SearchChoiceField label="Coach" kind="staff" value={coachId} onChange={setCoachId} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!online || incomplete || createTeam.isPending}>
          Create team
        </Button>
      </DialogActions>
    </Dialog>
  );
}
