import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { SignedInOnly } from './SignedInOnly';
import { ServerChoiceField } from './ServerChoiceField';
import type { ServerList } from './academic-choice-hooks';

export interface TransitionField {
  name: string;
  label: string;
  value: string;
  multiline?: boolean;
  options?: Array<{ value: string; label: string }>;
  /** A field that is chosen from a list the field itself reads, never typed. */
  render?: (value: string, set: (next: string) => void, disabled: boolean) => ReactNode;
  /** The server list behind `options`: adds its load error, retry and next page. */
  list?: ServerList;
}

export interface TransitionProps {
  operation: string;
  label: string;
  online: boolean;
  baseVersion: number;
  fields: TransitionField[];
  newIntent: () => string;
  save: (values: Record<string, string>, intent: string) => Promise<{ version_no: number; id: string }>;
  failure: (error: unknown) => { unknown: boolean; message: string };
  /** Called once the server has confirmed the new version. */
  onConfirmed?: (row: { version_no: number }) => void;
}

/** The entry fails closed; once opened, a revoked operation keeps its draft but cannot submit. */
export function VersionTransitionAction(props: TransitionProps) {
  return (
    <SignedInOnly>
      <AdmittedTransitionAction {...props} />
    </SignedInOnly>
  );
}

function AdmittedTransitionAction(props: TransitionProps) {
  const admitted = useIsOperationAdmitted(props.operation);
  const [opened, setOpened] = useState(false);
  if (!opened) return admitted ? (
    <Button disabled={!props.online} onClick={() => setOpened(true)}>{props.label}</Button>
  ) : null;
  return <TransitionForm {...props} admitted={admitted} />;
}

function TransitionForm({ label, online, baseVersion, fields, newIntent, save, failure, onConfirmed, admitted }:
  TransitionProps & { admitted: boolean }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, f.value])));
  const [intent, setIntent] = useState(newIntent);
  const [pending, setPending] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ version_no: number; id: string } | null>(null);
  const markSaved = useUnsavedDraft(values, pending || unconfirmed);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!online || !admitted || pending || result) return;
    const submitted = { ...values };
    setPending(true);
    setError(null);
    try {
      const row = await save(submitted, intent);
      markSaved(submitted);
      setUnconfirmed(false);
      setResult(row);
      onConfirmed?.(row);
    } catch (cause) {
      const outcome = failure(cause);
      setUnconfirmed(outcome.unknown);
      setError(outcome.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Box component="form" aria-label={label} onSubmit={(event) => { void submit(event); }} sx={{ my: 2, minWidth: 220, maxWidth: 560 }}>
      <Stack spacing={2}>
        <Typography component="h3" variant="subtitle1">{label} — reviewed version {baseVersion}</Typography>
        <Typography variant="body2">A new version is appended. Historical references are kept.</Typography>
        {fields.map((field) => {
          const locked = pending || unconfirmed || Boolean(result);
          const change = (value: string) => {
            setValues({ ...values, [field.name]: value });
            setIntent(newIntent());
          };
          if (field.render) return <Box key={field.name}>{field.render(values[field.name], change, locked)}</Box>;
          return field.list ? (
            <ServerChoiceField key={field.name} label={field.label} value={values[field.name]} onChange={change}
              list={{ ...field.list, choices: field.options ?? [] }} emptyText="" disabled={locked} />
          ) : (
            <TextField key={field.name} label={field.label} value={values[field.name]}
              multiline={field.multiline} minRows={field.multiline ? 3 : undefined}
              select={Boolean(field.options)} disabled={locked}
              onChange={(event) => change(event.target.value)}>
              {field.options?.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </TextField>
          );
        })}
        {!admitted && <Alert severity="warning">This operation is no longer admitted. Your draft is kept.</Alert>}
        {error && <Alert severity={unconfirmed ? 'warning' : 'error'}>{error}</Alert>}
        {result ? (
          <Alert severity="success" role="status">
            {label}: version {result.version_no} confirmed ({result.id}). Original version {baseVersion} kept in history.
            <Box component="dl" aria-label="Confirmed version" sx={{ overflowWrap: 'anywhere' }}>
              {Object.entries(result).map(([name, value]) => (
                <Box component="div" key={name}>
                  <Typography component="dt" variant="caption">{name}</Typography>
                  <Typography component="dd" variant="body2" sx={{ ml: 0 }}>
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Alert>
        ) : (
          <Button type="submit" variant="contained" disabled={!online || !admitted || pending}>
            {pending ? 'Saving…' : unconfirmed ? `Check ${label}` : `Confirm ${label}`}
          </Button>
        )}
      </Stack>
    </Box>
  );
}
