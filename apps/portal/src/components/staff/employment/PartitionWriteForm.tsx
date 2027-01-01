/** Feature 17 CAP-PARTITION-WRITE: record one partition's typed values. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { writeStaffPartition } from '@/lib/api/hr-employment-acts';
import type { StaffDataPartition } from '@/lib/api/hr-employments';
import { classifyEmploymentError, type EmploymentError } from './employmentErrors';
import { EmploymentErrorAlert } from './EmploymentStatePanels';
import { PARTITION_FIELDS, readValues, words } from './partitionFields';
import { useDraftIntent } from './useDraftIntent';

export interface PartitionWriteFormProps {
  employmentId: string;
  partition: StaffDataPartition;
  online: boolean;
}

export function PartitionWriteForm({ employmentId, partition, online }: PartitionWriteFormProps) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<EmploymentError | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const intent = useDraftIntent();

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const read = readValues(partition, draft);
    setErrors(read.errors);
    if (Object.keys(read.errors).length > 0 || !online) return;
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const id = intent.intentFor({ employmentId, partition, values: read.values });
      await writeStaffPartition(employmentId, partition, id, read.values);
      setSaved(true);
      setDraft({});
      intent.reset();
    } catch (e: unknown) {
      setError(classifyEmploymentError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(e) => void save(e)} aria-label="Record values" sx={{ display: 'grid', gap: 1.5 }}>
      {error && <EmploymentErrorAlert error={error} />}
      {saved && <Alert severity="success">Recorded.</Alert>}
      {PARTITION_FIELDS[partition].map((field) => (
        <TextField
          key={field.name}
          label={field.label}
          select={!!field.options}
          type={field.type === 'date' ? 'date' : 'text'}
          required={!field.optional}
          value={draft[field.name] ?? ''}
          onChange={(e) => setDraft((d) => ({ ...d, [field.name]: e.target.value }))}
          error={!!errors[field.name]}
          helperText={errors[field.name]}
          slotProps={{
            inputLabel: field.type === 'date' ? { shrink: true } : undefined,
            htmlInput: field.maxLength ? { maxLength: field.maxLength } : undefined,
          }}
        >
          {field.options?.map((option) => (
            <MenuItem key={option} value={option}>{words(option)}</MenuItem>
          ))}
        </TextField>
      ))}
      <Box>
        <Button type="submit" variant="contained" disabled={busy || !online} sx={{ minHeight: 48 }}>
          Record
        </Button>
      </Box>
    </Box>
  );
}
