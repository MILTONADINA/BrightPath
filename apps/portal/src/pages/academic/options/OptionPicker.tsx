import { useState, useEffect, type ReactNode } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';

export type Pair = { subject: string; other: string };
export type Item = {
  id: string;
  name: string;
  is_core?: boolean;
  year?: string;
  cohort?: string;
  version?: number;
  confirmed?: boolean;
  subjects?: string[];
  minimum?: number;
  maximum?: number;
  exclusions?: Pair[];
  prerequisites?: Pair[];
};
export type Action = (path: string, values: Record<string, unknown>) => void;
export function OptionPicker({
  kind,
  school,
  student,
  own,
  label,
  render,
}: {
  kind: string;
  school?: string;
  student?: string;
  own?: boolean;
  label: string;
  render: (item: Item) => ReactNode;
}) {
  const [offset, page] = useState(0);
  const [rows, set] = useState<Item[]>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    const query = new URLSearchParams({ kind, offset: String(offset) });
    if (school) query.set('organizationId', school);
    if (student) query.set('studentId', student);
    set(undefined);
    fail(false);
    void backendApi
      .get<Item[]>(`/subject-options${own ? '/mine' : ''}?${query}`)
      .then(({ data }) => {
        if (live) set(data);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [kind, school, student, offset, own, attempt]);
  return (
    <Stack spacing={1}>
      <Typography variant="h6" component="h2">
        {label}
      </Typography>
      {failed ? (
        <Alert severity="error">
          Unable to load {label}. <Button onClick={() => retry(attempt + 1)}>Retry</Button>
        </Alert>
      ) : !rows ? (
        <Typography role="status">Loading…</Typography>
      ) : rows.length === 0 ? (
        <Typography>
          {kind === 'groups' && !offset
            ? 'Unavailable until your school publishes an option group.'
            : 'No records on this page.'}
        </Typography>
      ) : (
        rows.map((row) => <Stack key={row.id}>{render(row)}</Stack>)
      )}
      {!!offset && <Button onClick={() => page(offset - 50)}>Previous {label}</Button>}
      {rows?.length === 50 && <Button onClick={() => page(offset + 50)}>More {label}</Button>}
    </Stack>
  );
}
export function Description({ row }: { row: Item }) {
  return <>{row.name} · v{row.version} · {row.year} · {row.cohort}</>;
}
export function Rules({ row }: { row: Item }) {
  return (
    <Stack>
      <Typography>
        Choose {row.minimum} to {row.maximum}: {row.subjects?.join(', ')}
      </Typography>
      {row.exclusions?.map((pair) => (
        <Typography key={pair.subject + ':' + pair.other}>
          {pair.subject} excludes {pair.other}
        </Typography>
      ))}
      {row.prerequisites?.map((pair) => (
        <Typography key={pair.subject + ':' + pair.other}>
          {pair.subject} requires {pair.other}
        </Typography>
      ))}
    </Stack>
  );
}
