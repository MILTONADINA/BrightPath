/**
 * Feature 91 FR-022: the learner is chosen from one bounded, searchable page of
 * the student list; no identifier is typed. The server re-checks the school.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Button, TextField } from '@mui/material';
import type { Student } from '@/lib/api/students/core';
import { fetchStudents } from '@/lib/api/students/list';

interface LearnerPickerProps {
  organizationId: string;
  value: Student | null;
  onChange: (learner: Student | null) => void;
}

export function LearnerPicker({ organizationId, value, onChange }: LearnerPickerProps) {
  const [search, setSearch] = useState('');
  const students = useQuery({
    queryKey: ['tvet-competency', 'learners', organizationId, search],
    queryFn: () => fetchStudents({ search: search || undefined, limit: 20 }),
  });
  const options = (students.data?.students ?? []).filter((s) => s.organization_id === organizationId);

  return (
    <>
      <Autocomplete
        options={options}
        value={value}
        loading={students.isPending}
        filterOptions={(all) => all}
        getOptionLabel={(s) => `${s.first_name} ${s.last_name} (${s.admission_number})`}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onInputChange={(_event, value, reason) => {
          if (reason === 'input') setSearch(value.trim());
        }}
        onChange={(_event, student) => onChange(student)}
        noOptionsText={students.isError ? 'Learners were not loaded' : 'No learner found'}
        renderInput={(params) => <TextField {...params} label="Learner" helperText="Search by name" />}
      />
      {students.isError && (
        <Alert
          severity="error"
          action={
            <Button sx={{ minHeight: 48 }} onClick={() => void students.refetch()}>
              Retry learners
            </Button>
          }
        >
          Could not load. Try again.
        </Alert>
      )}
    </>
  );
}
