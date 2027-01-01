import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Stack,
  Typography,
} from '@mui/material';
import { errorCode } from '@/lib/api/comm-safety';
import { FieldsDialog, type Field, type FieldValues } from './FieldsDialog';
import { RefusalNotice } from './refusal';

export interface LifecycleRecord {
  id: string;
  version?: number;
  state?: string;
  values?: object;
}

export interface LifecycleAction {
  label: string;
  submitLabel?: string;
  fields: readonly Field[];
  send: (values: FieldValues, intentId: string) => Promise<unknown>;
  /** Offered only when a version is in force. */
  needsCurrent?: boolean;
}

interface Props {
  queryKey: readonly unknown[];
  loadCurrent: () => Promise<LifecycleRecord>;
  actions: readonly LifecycleAction[] | ((current: LifecycleRecord | null) => LifecycleAction[]);
}

const absent = (error: unknown) => errorCode(error) === 'RESEARCH.POLICY.NOT_AVAILABLE';

/** The version in force of one governed record, with the acts the server offers on it. */
export function LifecyclePanel({ queryKey, loadCurrent, actions }: Props) {
  const [open, setOpen] = useState<LifecycleAction | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const current = useQuery({ queryKey, queryFn: loadCurrent, retry: false, gcTime: 0 });
  const record = current.isError ? null : (current.data ?? null);
  return (
    <Box>
      {current.isPending && <CircularProgress aria-label="Loading" />}
      {current.isError &&
        (absent(current.error) ? (
          <Typography color="text.secondary">
            Nothing is in force. {errorCode(current.error) ?? ''}
          </Typography>
        ) : (
          <Stack spacing={1}>
            <Typography>Could not load.</Typography>
            <RefusalNotice error={current.error} />
            <Button sx={{ minHeight: 48 }} onClick={() => void current.refetch()}>
              Try again
            </Button>
          </Stack>
        ))}
      {done && (
        <Alert severity="success" sx={{ my: 1 }}>
          {done}
        </Alert>
      )}
      <Card variant="outlined" sx={{ mt: 1 }}>
        {record && (
          <CardContent>
            <Typography variant="subtitle1" component="h2">
              In force{record.version ? `: version ${record.version}` : ''}
            </Typography>
            {Object.entries(record.values ?? {}).map(([name, value]) => (
              <Typography key={name} variant="body2">
                {name.replace(/_/g, ' ')}: {Array.isArray(value) ? value.join(', ') : String(value)}
              </Typography>
            ))}
          </CardContent>
        )}
        <CardActions>
          {(typeof actions === 'function' ? actions(record) : actions)
            .filter((a) => !a.needsCurrent || record)
            .map((a) => (
              <Button
                key={a.label}
                sx={{ minHeight: 48 }}
                onClick={() => {
                  setDone(null);
                  setOpen(a);
                }}
              >
                {a.label}
              </Button>
            ))}
        </CardActions>
      </Card>
      {open && (
        <FieldsDialog
          title={open.label}
          submitLabel={open.submitLabel ?? open.label}
          fields={open.fields}
          invalidate={queryKey}
          onClose={() => setOpen(null)}
          onSubmit={async (values, intentId) => {
            await open.send(values, intentId);
            setDone(`${open.label}: saved.`);
          }}
        />
      )}
    </Box>
  );
}
