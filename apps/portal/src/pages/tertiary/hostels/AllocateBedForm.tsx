import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { LoadError } from '@/components/school-record/LoadError';
import { actionFailure } from '@/lib/api/school-record-errors';
import { allocateBed, type HostelRoom } from '@/lib/api/tertiary-accommodation';
import { useHostelAction, type useAllocationOptions } from './useHostelAction';

export function AllocateBedForm({
  rooms,
  options,
}: {
  rooms: HostelRoom[];
  options: ReturnType<typeof useAllocationOptions>;
}) {
  const [room, setRoom] = useState('');
  const [semester, setSemester] = useState('');
  const [learner, setLearner] = useState('');
  const [bed, setBed] = useState('');
  const allocate = useHostelAction(() => {
    setLearner('');
    setBed('');
  });
  const semesters = options.data?.pages[0]?.semesters ?? [];
  const learners = options.data?.pages.flatMap((page) => page.data) ?? [];
  const ready = Boolean(room && semester && learner && bed.trim());
  const item = (value: string, label: string) => (
    <MenuItem key={value} value={value} sx={{ minHeight: 48 }}>
      {label}
    </MenuItem>
  );

  if (options.isError)
    return <LoadError error={options.error} retry={() => void options.refetch()} />;
  return (
    <Box
      component="form"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        allocate.mutate(() =>
          allocateBed({
            room_id: room,
            bed_number: bed.trim(),
            semester_id: semester,
            student_program_enrollment_id: learner,
          })
        );
      }}
    >
      <TextField select label="Room" value={room} onChange={(event) => setRoom(event.target.value)}>
        {rooms
          .filter((row) => row.is_available)
          .map((row) => item(row.id, `Room ${row.room_number}`))}
      </TextField>
      <TextField
        select
        label="Semester"
        value={semester}
        onChange={(event) => setSemester(event.target.value)}
      >
        {semesters.map((row) => item(row.id, `${row.semester_name} (from ${row.start_date})`))}
      </TextField>
      <TextField
        select
        label="Learner"
        value={learner}
        onChange={(event) => setLearner(event.target.value)}
      >
        {learners.map((row) =>
          item(
            row.student_program_enrollment_id,
            `${row.learner_name} (${row.registration_number})`
          )
        )}
      </TextField>
      {options.hasNextPage && (
        <Button onClick={() => void options.fetchNextPage()} sx={{ minHeight: 48 }}>
          More learners
        </Button>
      )}
      <TextField label="Bed number" value={bed} onChange={(event) => setBed(event.target.value)} />
      {allocate.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(allocate.error)}
        </Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={!ready || allocate.isPending}
        sx={{ minHeight: 48 }}
      >
        Allocate bed
      </Button>
    </Box>
  );
}
