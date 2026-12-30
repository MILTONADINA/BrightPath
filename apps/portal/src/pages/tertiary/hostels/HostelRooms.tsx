import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { LoadError } from '@/components/school-record/LoadError';
import { actionFailure } from '@/lib/api/school-record-errors';
import { addRoom, setRoomAvailable, type HostelRoom } from '@/lib/api/tertiary-accommodation';
import { useHostelAction, useRooms } from './useHostelAction';

export function HostelRooms({ hostelId, canManage }: { hostelId: string; canManage: boolean }) {
  const rooms = useRooms(hostelId);
  const [number, setNumber] = useState('');
  const [capacity, setCapacity] = useState('');
  const action = useHostelAction(() => {
    setNumber('');
    setCapacity('');
  });
  const rows: HostelRoom[] = rooms.data?.pages.flatMap((page) => page.data) ?? [];
  const ready = Boolean(number.trim() && Number(capacity) >= 1);

  return (
    <Box
      component="section"
      aria-label="Rooms"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      <Typography variant="h6" component="h2">
        Rooms
      </Typography>
      {rooms.isError && <LoadError error={rooms.error} retry={() => void rooms.refetch()} />}
      {action.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(action.error)}
        </Alert>
      )}
      {rooms.isSuccess && rows.length === 0 && (
        <Typography>This hostel has no rooms yet.</Typography>
      )}
      {rows.map((room) => (
        <Box key={room.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {room.is_available ? (
            <CheckCircleIcon aria-hidden="true" />
          ) : (
            <BlockIcon aria-hidden="true" />
          )}
          <Typography>
            Room {room.room_number}, {room.capacity} beds, {room.is_available ? 'open' : 'closed'}
          </Typography>
          {canManage && (
            <Button
              sx={{ ml: 'auto', minHeight: 48 }}
              disabled={action.isPending}
              onClick={() =>
                action.mutate(() => setRoomAvailable(hostelId, room.id, !room.is_available))
              }
            >
              {room.is_available ? 'Close' : 'Reopen'}
            </Button>
          )}
        </Box>
      ))}
      {rooms.hasNextPage && (
        <Button onClick={() => void rooms.fetchNextPage()} sx={{ minHeight: 48 }}>
          More rooms
        </Button>
      )}
      {canManage && (
        <Box
          component="form"
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}
          onSubmit={(event) => {
            event.preventDefault();
            if (ready) action.mutate(() => addRoom(hostelId, number.trim(), Number(capacity)));
          }}
        >
          <TextField
            label="Room number"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
          />
          <TextField
            label="Beds"
            type="number"
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
          />
          <Button
            type="submit"
            variant="outlined"
            disabled={!ready || action.isPending}
            sx={{ minHeight: 48 }}
          >
            Add room
          </Button>
        </Box>
      )}
    </Box>
  );
}
