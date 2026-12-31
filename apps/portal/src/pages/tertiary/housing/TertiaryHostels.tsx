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
  CHANGES,
  HOSTELS,
  OPTIONS,
  useAct,
  usePages,
  useRead,
  type Change,
  type Hostel,
  type Options,
  type Room,
} from './housing-api';

export default function TertiaryHostels() {
  const { user, profile } = useAuth();
  return user ? <Hostels key={`${user.id}:${profile?.tenant_id}`} /> : null;
}

function Hostels() {
  const hostels = usePages<Hostel>(HOSTELS);
  const options = useRead<Options>(OPTIONS);
  const changes = usePages<Change>(CHANGES);
  const reload = () => {
    hostels.reload();
    changes.reload();
  };
  const { act, busy, refusal } = useAct(reload);
  const [open, setOpen] = useState('');
  const can = options.data;
  const error = hostels.error || options.error;

  return (
    <Stack component="main" spacing={2} sx={{ maxWidth: 820, mx: 'auto', p: 3 }}>
      <Typography component="h1" variant="h4">
        Hostels and rooms
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {refusal && <Alert severity="warning">{refusal}</Alert>}
      {!error && (!hostels.data || !can) && <CircularProgress aria-label="Loading hostels" />}
      {hostels.data?.length === 0 && <Typography>No hostel is recorded yet.</Typography>}
      {hostels.data?.map((hostel) => {
        const state = hostel.awaiting_approval ? 'Draft' : hostel.is_active ? 'Open' : 'Closed';
        const url = `${HOSTELS}/${encodeURIComponent(hostel.id)}`;
        return (
          <Paper key={hostel.id} variant="outlined" sx={{ p: 2 }}>
            <Typography variant="h6">{hostel.hostel_name}</Typography>
            <Typography>{`${state}. ${hostel.total_rooms} rooms, ${hostel.total_capacity} places.`}</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Button onClick={() => setOpen(open === hostel.id ? '' : hostel.id)}>Rooms</Button>
              {can?.can_approve && hostel.awaiting_approval && (
                <Button
                  disabled={busy}
                  onClick={() => void act(`${url}/approve`, { version: hostel.version })}
                >
                  Approve
                </Button>
              )}
              {can?.can_draft && (
                <Button
                  disabled={busy}
                  onClick={() => {
                    const kind = hostel.is_active ? 'retire' : 'reopen';
                    void (hostel.awaiting_approval
                      ? act(`${url}/${kind}`)
                      : act(`${url}/changes`, { kind }));
                  }}
                >
                  {hostel.is_active ? 'Close hostel' : 'Reopen hostel'}
                </Button>
              )}
            </Stack>
            {open === hostel.id && can && (
              <Rooms url={url} draft={!!hostel.awaiting_approval} can={can} changed={reload} />
            )}
          </Paper>
        );
      })}
      {hostels.more && <Button onClick={hostels.more}>More hostels</Button>}
      {changes.data?.map((change) => (
        <Paper key={change.id} variant="outlined" sx={{ p: 2 }}>
          <Typography>{`Waiting: ${change.hostel_name}, ${change.summary}.`}</Typography>
          {can?.can_approve && (
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Button
                disabled={busy}
                onClick={() =>
                  void act(`${CHANGES}/${encodeURIComponent(change.id)}/approve`, {
                    version: change.version,
                  })
                }
              >
                Approve change
              </Button>
              <Button
                disabled={busy}
                onClick={() => void act(`${CHANGES}/${encodeURIComponent(change.id)}/reject`)}
              >
                Reject change
              </Button>
            </Stack>
          )}
        </Paper>
      ))}
      {changes.more && <Button onClick={changes.more}>More waiting changes</Button>}
      {can?.can_draft && <NewHostel schools={can.schools} saved={hostels.reload} />}
    </Stack>
  );
}

function Rooms({
  url,
  draft,
  can,
  changed,
}: {
  url: string;
  draft: boolean;
  can: Options;
  changed: () => void;
}) {
  const rooms = useRead<{ data: Room[] }>(`${url}/rooms?limit=100`);
  const { act, busy, refusal } = useAct(() => {
    rooms.reload();
    changed();
  });
  const [number, setNumber] = useState('');
  const [places, setPlaces] = useState('');
  return (
    <Stack spacing={1} sx={{ mt: 2 }}>
      {(rooms.error || refusal) && <Alert severity="warning">{rooms.error || refusal}</Alert>}
      {rooms.data?.data.map((room) => (
        <Stack key={room.id} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Typography>{`Room ${room.room_number}: ${room.capacity} places${room.is_available ? '' : ', closed'}`}</Typography>
          {can.can_draft && (
            <Button
              size="small"
              disabled={busy}
              onClick={() => {
                const step = room.is_available ? 'close' : 'reopen';
                void (draft
                  ? act(`${url}/rooms/${encodeURIComponent(room.id)}/${step}`)
                  : act(`${url}/changes`, { kind: `room_${step}`, room_id: room.id }));
              }}
            >
              {room.is_available ? 'Close room' : 'Reopen room'}
            </Button>
          )}
        </Stack>
      ))}
      {can.can_draft && (
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            label="Room number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
          <TextField
            size="small"
            label="Places"
            type="number"
            value={places}
            onChange={(e) => setPlaces(e.target.value)}
          />
          <Button
            disabled={busy || !number.trim() || !(Number(places) > 0)}
            onClick={() => {
              const room = { room_number: number, capacity: Number(places) };
              void (draft
                ? act(`${url}/rooms`, room)
                : act(`${url}/changes`, { kind: 'room_add', ...room }));
            }}
          >
            Add room
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

function NewHostel({ schools, saved }: { schools: Options['schools']; saved: () => void }) {
  const { act, busy, refusal } = useAct(saved);
  const [school, setSchool] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">
        Record a new hostel
      </Typography>
      {refusal && <Alert severity="warning">{refusal}</Alert>}
      <TextField
        select
        label="Institution"
        value={school}
        onChange={(e) => setSchool(e.target.value)}
      >
        {schools.map((s) => (
          <MenuItem key={s.id} value={s.id}>
            {s.label}
          </MenuItem>
        ))}
      </TextField>
      <TextField label="Hostel name" value={name} onChange={(e) => setName(e.target.value)} />
      <TextField label="Short code" value={code} onChange={(e) => setCode(e.target.value)} />
      <Button
        variant="contained"
        disabled={busy || !school || !name.trim() || !code.trim()}
        onClick={() =>
          void act(HOSTELS, { organization_id: school, hostel_name: name, hostel_code: code })
        }
      >
        Save draft hostel
      </Button>
    </Stack>
  );
}
