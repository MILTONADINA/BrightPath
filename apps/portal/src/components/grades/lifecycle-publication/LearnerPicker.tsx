/**
 * FR-021-AC-004 — choose a learner of the school to open their grade history.
 * The text typed only searches; the value is always a student the server
 * listed, never a typed identifier.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import { fetchStudents } from '@/lib/api/students/list';
import type { Student } from '@/lib/api/students/core';

const PICKER_PAGE_SIZE = 20;

const nameOf = (s: Student) => `${s.first_name} ${s.last_name} (${s.admission_number})`;

export function LearnerPicker({ onPick }: { onPick: (learnerId: string) => void }) {
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['students', 'learner-picker', search],
    queryFn: () => fetchStudents({ search: search || undefined, limit: PICKER_PAGE_SIZE }),
  });

  return (
    <Autocomplete
      sx={{ minWidth: 320, mb: 2 }}
      options={query.data?.students ?? []}
      // The server searches; the options it returns are shown as they are.
      filterOptions={(options) => options}
      getOptionLabel={nameOf}
      isOptionEqualToValue={(option, value) => option.id === value.id}
      loading={query.isPending}
      onInputChange={(_, value, reason) => {
        if (reason === 'input') setSearch(value);
      }}
      onChange={(_, student) => {
        if (student) onPick(student.id);
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          label="Find a learner"
          error={query.isError}
          helperText={query.isError ? 'Learners could not be loaded.' : 'Search by name or admission number'}
        />
      )}
    />
  );
}
