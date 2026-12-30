import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import HotelIcon from '@mui/icons-material/Hotel';
import { LoadError } from '@/components/school-record/LoadError';
import { actionFailure } from '@/lib/api/school-record-errors';
import {
  cancelAllocation,
  checkIn,
  checkOut,
  listAllocations,
  type HostelAllocation,
} from '@/lib/api/tertiary-accommodation';
import { AllocateBedForm } from './AllocateBedForm';
import { HOSTELS_KEY, useAllocationOptions, useHostelAction, useRooms } from './useHostelAction';

const STATUS_LABEL: Record<string, string> = {
  allocated: 'Allocated',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  cancelled: 'Cancelled',
};

export function HostelAllocations({
  hostelId,
  canAllocate,
  canRecordResidency,
}: {
  hostelId: string;
  canAllocate: boolean;
  canRecordResidency: boolean;
}) {
  const rooms = useRooms(hostelId);
  const options = useAllocationOptions(hostelId, canAllocate);
  const [date, setDate] = useState('');
  const action = useHostelAction();
  const allocations = useInfiniteQuery({
    queryKey: [...HOSTELS_KEY, 'allocations', hostelId],
    queryFn: ({ pageParam }) => listAllocations(hostelId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
  });
  const roomRows = rooms.data?.pages.flatMap((page) => page.data) ?? [];
  const learners = options.data?.pages.flatMap((page) => page.data) ?? [];
  const rows: HostelAllocation[] = allocations.data?.pages.flatMap((page) => page.data) ?? [];
  const who = (id: string) =>
    learners.find((row) => row.student_program_enrollment_id === id)?.learner_name ??
    'Learner name not loaded';
  const act = (label: string, run: () => Promise<void>, disabled = false) => (
    <Button
      onClick={() => action.mutate(run)}
      disabled={disabled || action.isPending}
      sx={{ minHeight: 48 }}
    >
      {label}
    </Button>
  );

  return (
    <Box
      component="section"
      aria-label="Allocations"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography variant="h6" component="h2">
        Allocations
      </Typography>
      {canAllocate && <AllocateBedForm rooms={roomRows} options={options} />}
      {canRecordResidency && (
        <TextField
          label="Date for check in or check out"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      )}
      {allocations.isError && (
        <LoadError error={allocations.error} retry={() => void allocations.refetch()} />
      )}
      {action.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(action.error)}
        </Alert>
      )}
      {allocations.isSuccess && rows.length === 0 && (
        <Typography>No beds are allocated in this hostel.</Typography>
      )}
      {rows.map((row) => (
        <Paper key={row.id} variant="outlined" sx={{ p: 2 }}>
          <Typography sx={{ fontWeight: 600 }}>{who(row.student_program_enrollment_id)}</Typography>
          <Typography>
            Room {roomRows.find((room) => room.id === row.room_id)?.room_number ?? 'not loaded'},
            bed {row.bed_number ?? 'not given'}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <HotelIcon aria-hidden="true" />
            <Typography>{STATUS_LABEL[row.status ?? ''] ?? 'Status not recorded'}</Typography>
            {canRecordResidency &&
              row.status === 'allocated' &&
              act('Check in', () => checkIn(row.id, date), !date)}
            {canRecordResidency &&
              row.status === 'checked_in' &&
              act('Check out', () => checkOut(row.id, date), !date)}
            {canAllocate &&
              row.status === 'allocated' &&
              act('Cancel', () => cancelAllocation(row.id))}
          </Box>
        </Paper>
      ))}
      {allocations.hasNextPage && (
        <Button onClick={() => void allocations.fetchNextPage()} sx={{ minHeight: 48 }}>
          More allocations
        </Button>
      )}
    </Box>
  );
}
