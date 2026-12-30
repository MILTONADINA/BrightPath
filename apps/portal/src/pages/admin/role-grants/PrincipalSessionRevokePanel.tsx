/**
 * List A BP-SESSION-REVOKE-001 scope (b): the school administrator ends every
 * session of one named person of the current school (SUBSET_REVIEW_V2 line 50).
 * POST /security/sessions/:userId/revoke-all (security-write.controller.ts):
 * the backend checks the caller's administrator role and resolves the target
 * inside the caller's tenant and school scope; nothing here is authority.
 *
 * Presentation gate: a school administrator whose fresh capability projection
 * admits BP-SESSION-REVOKE-001. The person is chosen from the server's staff
 * lookup (never typed), the caller is never offered, and the effect is
 * confirmed before it is sent. The outcome shown is the server's count.
 */
import { useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField,
  Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { fetchGrantCandidates, grantError } from './grants-api';
import { revokeAllSessionsOf } from './session-revoke-api';

export function PrincipalSessionRevokePanel({ school }: { school: string }) {
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState('');
  const [confirming, setConfirming] = useState(false);
  const people = useQuery({
    queryKey: ['session-revoke-people', profile?.tenant_id, school, search],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page: 1, limit: 25 }),
    retry: false,
  });
  const candidates = (people.data?.data ?? []).filter((person) => person.id !== profile?.id);
  const chosen = candidates.find((person) => person.id === target);
  const name = chosen?.display_name || target;
  const revoke = useMutation({ mutationFn: revokeAllSessionsOf, retry: false });
  const draft = { search, target };
  const markSaved = useUnsavedDraft(draft, revoke.isPending);
  const send = () => {
    setConfirming(false);
    revoke.mutate(target, { onSuccess: () => markSaved(draft) });
  };

  return <Box component="section" aria-labelledby="session-revoke-title">
    <Stack spacing={2}>
      <Typography id="session-revoke-title" variant="h5" component="h2">Sign a person out everywhere</Typography>
      <Typography>Ends every active session of one person at this school. Their account, grants and records are unchanged; they can sign in again.</Typography>
      <TextField label="Find a person to sign out" value={search} slotProps={{ htmlInput: { maxLength: 100 } }}
        onChange={(event) => { setSearch(event.target.value); setTarget(''); revoke.reset(); }} />
      {people.isError && <Alert severity="error">Staff lookup failed. {grantError(people.error)}</Alert>}
      <TextField select label="Person to sign out" value={target} SelectProps={{ native: true }}
        slotProps={{ inputLabel: { shrink: true } }} onChange={(event) => { setTarget(event.target.value); revoke.reset(); }}>
        <option value="">Choose a person</option>
        {candidates.map((person) => <option key={person.id} value={person.id}>{person.display_name || person.id}</option>)}
      </TextField>
      <Box><Button variant="outlined" color="error" disabled={!chosen || revoke.isPending} onClick={() => setConfirming(true)}>
        Sign out of all sessions
      </Button></Box>
      <Box aria-live="polite">
        {revoke.isPending && <Typography role="status">Ending sessions…</Typography>}
        {revoke.isSuccess && <Alert severity="success">
          {revoke.data === null ? `Sessions of ${name} ended.` : `Sessions of ${name} ended: ${revoke.data} active session${revoke.data === 1 ? '' : 's'} signed out.`}
        </Alert>}
        {revoke.isError && <Alert severity="error">Sessions were not confirmed as ended. {grantError(revoke.error)}</Alert>}
      </Box>
    </Stack>
    <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="session-revoke-confirm">
      <DialogTitle id="session-revoke-confirm">Sign {name} out everywhere?</DialogTitle>
      <DialogContent><Typography>Every active session of {name} ends at its next request. Nothing else about the account changes.</Typography></DialogContent>
      <DialogActions>
        <Button autoFocus onClick={() => setConfirming(false)}>Cancel</Button>
        <Button color="error" onClick={send}>Confirm sign-out</Button>
      </DialogActions>
    </Dialog>
  </Box>;
}
