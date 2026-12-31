import { useRef, useState } from 'react';
import { Alert, Stack, Typography } from '@mui/material';

export interface SchoolReference { id: string; title: string }

function parse(text: string, school: string): SchoolReference[] {
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || !('organization_id' in value) ||
    value.organization_id !== school || !('records' in value) || !Array.isArray(value.records) ||
    !value.records.length || value.records.length > 100) throw new Error();
  const ids = new Set<string>();
  return value.records.map((record: unknown) => {
    if (!record || typeof record !== 'object' || !('id' in record) || !('title' in record) ||
      typeof record.id !== 'string' || !record.id.trim() || record.id !== record.id.trim() ||
      record.id.length > 200 || ids.has(record.id) || typeof record.title !== 'string' ||
      !record.title.trim() || record.title.length > 200) throw new Error();
    ids.add(record.id);
    return {id: record.id, title: record.title};
  });
}

export function ReferenceList({ school, onChange }: {
  school: string; onChange: (records: SchoolReference[]) => void;
}) {
  const revision = useRef(0);
  const [error, setError] = useState(false);
  async function choose(file?: File) {
    const attempt = ++revision.current;
    onChange([]);
    setError(false);
    if (!file) return;
    try {
      if (file.size > 128 * 1024) throw new Error();
      const items = parse(await file.text(), school);
      if (attempt === revision.current) onChange(items);
    } catch {
      if (attempt === revision.current) setError(true);
    }
  }
  return <Stack spacing={1}>
    <Typography>Choose the reference list supplied by your school. Only the selected references are sent, not the file.</Typography>
    <label htmlFor="policy-records">School reference list</label>
    <input id="policy-records" aria-label="School reference list" type="file" accept=".json" onChange={e => void choose(e.target.files?.[0])} />
    {error && <Alert severity="error">Invalid school reference list. Ask for this school's JSON file with organization_id and up to 100 records with id and title.</Alert>}
  </Stack>;
}
