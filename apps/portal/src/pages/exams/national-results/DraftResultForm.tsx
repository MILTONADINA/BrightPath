import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { draftExamResult, type DraftExamResult } from '@/lib/api/national-exam-results';
import { actionFailure } from '@/lib/api/school-record-errors';

export interface Choice {
  id: string;
  label: string;
}

const EMPTY = {
  action: 'RECORD',
  studentId: '',
  subjectId: '',
  year: '',
  meanScore: '',
  grade: '',
  points: '',
};

export function DraftResultForm({
  organizationId,
  learners,
  subjects,
}: {
  organizationId: string;
  learners: Choice[];
  subjects: Choice[];
}) {
  const client = useQueryClient();
  const [form, setForm] = useState(EMPTY);
  // One intent per distinct form content: a repeated submit is applied once.
  const intent = useRef<string | null>(null);
  const set = (name: keyof typeof EMPTY) => (event: { target: { value: string } }) => {
    intent.current = null;
    setForm((current) => ({ ...current, [name]: event.target.value }));
  };
  const save = useMutation({
    mutationFn: () => {
      intent.current ??= crypto.randomUUID();
      const body: DraftExamResult = {
        organizationId,
        action: form.action === 'WITHDRAW' ? 'WITHDRAW' : 'RECORD',
        studentId: form.studentId,
        subjectId: form.subjectId,
        year: Number(form.year),
        ...(form.meanScore ? { meanScore: Number(form.meanScore) } : {}),
        ...(form.grade.trim() ? { grade: form.grade.trim() } : {}),
        ...(form.points ? { points: Number(form.points) } : {}),
      };
      return draftExamResult(body, intent.current);
    },
    onSuccess: () => {
      intent.current = null;
      setForm(EMPTY);
      return client.invalidateQueries({ queryKey: ['national-exam-results', organizationId] });
    },
  });
  const ready = Boolean(form.studentId && form.subjectId && /^\d{4}$/.test(form.year));
  const select = (name: 'studentId' | 'subjectId', label: string, choices: Choice[]) => (
    <TextField select label={label} value={form[name]} onChange={set(name)} required>
      {choices.map((choice) => (
        <MenuItem key={choice.id} value={choice.id} sx={{ minHeight: 48 }}>
          {choice.label}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Box
      component="form"
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) save.mutate();
      }}
    >
      <TextField select label="Change" value={form.action} onChange={set('action')}>
        <MenuItem value="RECORD" sx={{ minHeight: 48 }}>
          Record a result
        </MenuItem>
        <MenuItem value="WITHDRAW" sx={{ minHeight: 48 }}>
          Withdraw a result
        </MenuItem>
      </TextField>
      {select('studentId', 'Learner', learners)}
      {select('subjectId', 'Subject', subjects)}
      <TextField label="Year" type="number" value={form.year} onChange={set('year')} required />
      <TextField
        label="Mean score"
        type="number"
        value={form.meanScore}
        onChange={set('meanScore')}
      />
      <TextField
        label="Grade"
        value={form.grade}
        onChange={set('grade')}
        slotProps={{ htmlInput: { maxLength: 16 } }}
      />
      <TextField label="Points" type="number" value={form.points} onChange={set('points')} />
      {save.isError && (
        <Alert severity="error" role="alert">
          {actionFailure(save.error)}
        </Alert>
      )}
      {save.isSuccess && (
        <Alert severity="success">Draft saved. A named approver publishes it.</Alert>
      )}
      <Button
        type="submit"
        variant="contained"
        disabled={!ready || save.isPending}
        sx={{ minHeight: 48 }}
      >
        Save draft
      </Button>
    </Box>
  );
}
