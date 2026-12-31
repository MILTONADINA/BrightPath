/** The prerequisite kind, chosen from the school's published policy (B1229-ENR-AC7). */
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { ReadFailure } from './ReadFailure';
import { ENROL_COPY as C } from './enrol.strings';

interface Props {
  read: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  kinds: readonly string[];
  value: string;
  disabled: boolean;
  onKind: (kind: string) => void;
}

export function KindChoice({ read, kinds, value, disabled, onKind }: Props) {
  if (read.isError && kinds.length === 0) {
    return <ReadFailure error={read.error} retry={() => void read.refetch()} />;
  }
  if (kinds.length === 0) {
    return read.isPending ? (
      <Skeleton variant="rounded" height={56} aria-label={C.loading} />
    ) : (
      <Alert severity="info">{C.noPolicy}</Alert>
    );
  }
  return (
    <TextField
      select
      label={C.kind}
      helperText={C.kindHelp}
      value={kinds.includes(value) ? value : ''}
      disabled={disabled}
      onChange={(event) => onKind(event.target.value)}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    >
      <option value="">{C.choose}</option>
      {kinds.map((kind) => (
        <option key={kind} value={kind}>
          {kind}
        </option>
      ))}
    </TextField>
  );
}
