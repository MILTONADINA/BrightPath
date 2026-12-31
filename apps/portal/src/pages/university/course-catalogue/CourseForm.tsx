/** One draft: a new course, a new version of a course, or an open draft. */
import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { CourseFields, CourseView, Department, DraftView } from '@/lib/api/university/course-catalogue';

/** What the form is working on; `null` is a new course. */
export type FormTarget =
  | { kind: 'draft'; row: DraftView }
  | { kind: 'version'; row: CourseView }
  | null;

interface Props {
  target: FormTarget;
  departments: readonly Department[];
  moreDepartments: boolean;
  busy: boolean;
  onCancel: () => void;
  onSave: (fields: CourseFields, departmentId: string) => void;
}

const NUMBERS = [
  ['credits', 'Credits', 100],
  ['lecture_hours', 'Lecture hours', 1000],
  ['lab_hours', 'Laboratory hours', 1000],
  ['tutorial_hours', 'Tutorial hours', 1000],
] as const;

export function CourseForm({ target, departments, moreDepartments, busy, onCancel, onSave }: Props) {
  const row = target?.row;
  const [departmentId, setDepartmentId] = useState(row?.department_id ?? '');
  const [code, setCode] = useState(row?.code ?? '');
  const [name, setName] = useState(row?.name ?? '');
  const [description, setDescription] = useState(row?.description ?? '');
  const [numbers, setNumbers] = useState(() =>
    NUMBERS.map(([key]) => (row ? String(row[key]) : key === 'credits' ? '' : '0')),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const [credits, lecture_hours, lab_hours, tutorial_hours] = numbers.map(Number);
    onSave(
      {
        code: code.trim(),
        name: name.trim(),
        ...(description.trim() ? { description: description.trim() } : {}),
        credits, lecture_hours, lab_hours, tutorial_hours,
      },
      departmentId,
    );
  };

  const title = !target ? 'Draft a new course'
    : target.kind === 'version' ? `New version of ${target.row.code}` : `Edit draft ${target.row.code}`;

  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6" component="h2">{title}</Typography>
      <TextField
        select
        required
        label="Department"
        value={departmentId}
        onChange={(event) => setDepartmentId(event.target.value)}
        disabled={busy || target !== null}
        helperText={moreDepartments ? `Only the first ${departments.length} departments are listed.` : undefined}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="">Select</option>
        {departments.map((department) => (
          <option key={department.id} value={department.id}>{`${department.code} ${department.name}`}</option>
        ))}
      </TextField>
      <TextField required label="Course code" value={code} disabled={busy}
        onChange={(event) => setCode(event.target.value)} slotProps={{ htmlInput: { maxLength: 32 } }} />
      <TextField required label="Course name" value={name} disabled={busy}
        onChange={(event) => setName(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
      <TextField label="Description" value={description} disabled={busy} multiline minRows={2}
        onChange={(event) => setDescription(event.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' } }}>
        {NUMBERS.map(([key, label, max], index) => (
          <TextField key={key} required type="number" label={label} value={numbers[index]} disabled={busy}
            onChange={(event) => setNumbers((held) => held.map((v, i) => (i === index ? event.target.value : v)))}
            slotProps={{ htmlInput: { min: 0, max, step: 1 } }} />
        ))}
      </Box>
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48 }}>Save draft</Button>
        {target !== null && (
          <Button onClick={onCancel} disabled={busy} sx={{ minHeight: 48 }}>Cancel</Button>
        )}
      </Box>
    </Box>
  );
}
