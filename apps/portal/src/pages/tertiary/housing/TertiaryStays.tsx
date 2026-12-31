import { useState } from 'react';
import {
  Alert,
  Button,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  HOSTELS,
  OPTIONS,
  STAYS,
  today,
  useAct,
  usePages,
  useRead,
  type Hostel,
  type Options,
  type Room,
  type Stay,
} from './housing-api';

export default function TertiaryStays() {
  const { user, profile } = useAuth();
  return user ? <Stays key={`${user.id}:${profile?.tenant_id}`} /> : null;
}

function Stays() {
  const [after, setAfter] = useState('');
  const stays = useRead<{ data: Stay[]; meta?: { next_cursor?: string | null } }>(
    after ? `${STAYS}?after=${encodeURIComponent(after)}` : STAYS
  );
  const options = useRead<Options>(OPTIONS);
  const { act, busy, refusal } = useAct(stays.reload);
  const can = options.data;
  const error = stays.error || options.error;
  const next = stays.data?.meta?.next_cursor;

  return (
    <Stack component="main" spacing={2} sx={{ maxWidth: 820, mx: 'auto', p: 3 }}>
      <Typography component="h1" variant="h4">
        Hostel stays
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {refusal && <Alert severity="warning">{refusal}</Alert>}
      {!error && (!stays.data || !can) && <CircularProgress aria-label="Loading stays" />}
      {stays.data?.data.length === 0 && <Typography>No stay is recorded yet.</Typography>}
      {stays.data?.data.map((stay) => {
        const url = `${STAYS}/${encodeURIComponent(stay.id)}`;
        return (
          <Paper key={stay.id} variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6">{stay.learner_name}</Typography>
            <Typography>
              {`${stay.hostel_name}, room ${stay.room_number}, ${stay.stay_starts_on ?? '?'} to ${stay.stay_ends_on ?? '?'}. ${stay.awaiting_approval ? 'Draft' : stay.status.replace('_', ' ')}.`}
            </Typography>
            {can?.can_approve && (
              <Stack direction="row" spacing={1}>
                {stay.status === 'allocated' && stay.awaiting_approval && (
                  <Button
                    disabled={busy}
                    onClick={() => void act(`${url}/approve`, { version: stay.version })}
                  >
                    Approve
                  </Button>
                )}
                {stay.status === 'allocated' && !stay.awaiting_approval && (
                  <Button
                    disabled={busy}
                    onClick={() => void act(`${url}/check-in`, { check_in_date: today() })}
                  >
                    Start stay today
                  </Button>
                )}
                {stay.status === 'allocated' && (
                  <Button disabled={busy} onClick={() => void act(`${url}/cancel`)}>
                    Cancel stay
                  </Button>
                )}
                {stay.status === 'checked_in' && (
                  <Button
                    disabled={busy}
                    onClick={() => void act(`${url}/check-out`, { check_out_date: today() })}
                  >
                    End stay today
                  </Button>
                )}
              </Stack>
            )}
          </Paper>
        );
      })}
      {next && <Button onClick={() => setAfter(next)}>Next stays</Button>}
      {after && <Button onClick={() => setAfter('')}>First stays</Button>}
      {can?.can_draft && <NewStay saved={stays.reload} />}
    </Stack>
  );
}

function NewStay({ saved }: { saved: () => void }) {
  const [search, setSearch] = useState('');
  const options = useRead<Options>(
    search.trim() ? `${OPTIONS}?search=${encodeURIComponent(search.trim())}` : OPTIONS
  );
  const hostels = usePages<Hostel>(HOSTELS);
  const [learner, setLearner] = useState('');
  const [hostel, setHostel] = useState('');
  const [room, setRoom] = useState('');
  const [bed, setBed] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const rooms = useRead<{ data: Room[] }>(
    hostel ? `${HOSTELS}/${encodeURIComponent(hostel)}/rooms?limit=100` : null
  );
  const { act, busy, refusal } = useAct(saved);
  const chosen = options.data?.learners.find((l) => l.id === learner);
  // A learner stays only in a hostel of their own institution.
  const open = hostels.data?.filter((h) => h.organization_id === chosen?.school_id) ?? [];
  const date = { slotProps: { inputLabel: { shrink: true } }, type: 'date' } as const;

  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        Record a new stay
      </Typography>
      {refusal && <Alert severity="warning">{refusal}</Alert>}
      <TextField
        label="Search learners by name"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <TextField
        select
        label="Learner"
        value={chosen ? learner : ''}
        onChange={(e) => {
          setLearner(e.target.value);
          setHostel('');
          setRoom('');
        }}
      >
        {options.data?.learners.map((l) => (
          <MenuItem key={l.id} value={l.id}>
            {l.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="Hostel"
        value={hostel}
        onChange={(e) => {
          setHostel(e.target.value);
          setRoom('');
        }}
      >
        {open.map((h) => (
          <MenuItem key={h.id} value={h.id}>
            {h.hostel_name}
          </MenuItem>
        ))}
      </TextField>
      {hostels.more && <Button onClick={hostels.more}>More hostels</Button>}
      <TextField select label="Room" value={room} onChange={(e) => setRoom(e.target.value)}>
        {(hostel ? (rooms.data?.data ?? []) : []).map((r) => (
          <MenuItem key={r.id} value={r.id}>{`Room ${r.room_number}`}</MenuItem>
        ))}
      </TextField>
      <TextField label="Bed label" value={bed} onChange={(e) => setBed(e.target.value)} />
      <TextField
        {...date}
        label="First day"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
      />
      <TextField {...date} label="Last day" value={to} onChange={(e) => setTo(e.target.value)} />
      <Button
        variant="contained"
        disabled={busy || !chosen || !room || !bed.trim() || !from || !to}
        onClick={() =>
          void act(STAYS, {
            room_id: room,
            bed_number: bed,
            student_program_enrollment_id: learner,
            stay_starts_on: from,
            stay_ends_on: to,
          })
        }
      >
        Save draft stay
      </Button>
    </Stack>
  );
}
