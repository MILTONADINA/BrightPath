/**
 * The parts both authority draft forms share: which regulator or accreditor
 * (picked from the recorded ones, or new), and the source document. A new
 * subject gets its id here; nobody types one.
 */
import { useState } from 'react';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useIntentId } from '@/pages/tertiary/staff/staff-intent';

export interface Subject {
  id: string;
  name: string;
  latest: number;
}

/** One entry per subject, with its latest version number. */
export function subjectsOf(rows: { id: string; name: string; version_no: number }[]): Subject[] {
  const found = new Map<string, Subject>();
  for (const row of rows) {
    const known = found.get(row.id);
    if (!known || known.latest < row.version_no) {
      found.set(row.id, { id: row.id, name: row.name, latest: row.version_no });
    }
  }
  return [...found.values()];
}

export function useSubject(organizationId: string, subjects: Subject[]) {
  const [chosenId, setChosenId] = useState('');
  const [newName, setNewName] = useState('');
  const chosen = subjects.find((subject) => subject.id === chosenId) ?? null;
  const fresh = useIntentId(JSON.stringify([organizationId, newName]));
  return {
    chosenId: chosen?.id ?? '',
    setChosenId,
    newName,
    setNewName,
    isNew: chosen === null,
    id: chosen?.id ?? fresh.intentId,
    name: chosen?.name ?? newName,
    latest: chosen?.latest ?? 0,
  };
}

export function SubjectFields({
  kind,
  subjects,
  subject,
}: {
  kind: 'Regulator' | 'Accreditor';
  subjects: Subject[];
  subject: ReturnType<typeof useSubject>;
}) {
  return (
    <>
      {subjects.length > 0 && (
        <TextField
          select
          label={`${kind} to record`}
          value={subject.chosenId}
          onChange={(event) => subject.setChosenId(event.target.value)}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">A new {kind.toLowerCase()}</MenuItem>
          {subjects.map((known) => (
            <MenuItem key={known.id} value={known.id}>
              {known.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {subject.isNew && (
        <TextField
          required
          label={`${kind} name`}
          value={subject.newName}
          onChange={(event) => subject.setNewName(event.target.value)}
        />
      )}
    </>
  );
}

export interface SourceDocument {
  ref: string;
  date: string;
}

export function SourceFields({
  value,
  onChange,
}: {
  value: SourceDocument;
  onChange: (value: SourceDocument) => void;
}) {
  return (
    <>
      <TextField
        required
        label="Document reference"
        value={value.ref}
        onChange={(event) => onChange({ ...value, ref: event.target.value })}
      />
      <TextField
        required
        type="date"
        label="Document date"
        value={value.date}
        onChange={(event) => onChange({ ...value, date: event.target.value })}
        slotProps={{ inputLabel: { shrink: true } }}
      />
    </>
  );
}
