import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { describeAuthorityError } from "./networkAuthorityApi";

/** Loading, error, denied and empty states; status is always given as text. */
export function AuthorityQueryState({
  isLoading,
  error,
  isEmpty,
  emptyText,
}: {
  isLoading: boolean;
  error: unknown;
  isEmpty: boolean;
  emptyText: string;
}) {
  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, py: 3 }} role="status">
        <CircularProgress size={20} aria-hidden />
        <Typography>Loading…</Typography>
      </Box>
    );
  }
  if (error) {
    const { denied, message } = describeAuthorityError(error);
    return (
      <Alert severity={denied ? "warning" : "error"} sx={{ my: 2 }}>
        {denied ? "Access denied. " : "Error. "}
        {message}
      </Alert>
    );
  }
  if (isEmpty) {
    return (
      <Typography sx={{ py: 3 }} color="text.secondary">
        {emptyText}
      </Typography>
    );
  }
  return null;
}

/** These screens need current server state; nothing here works offline (LB-18). */
export function OnlineOnlyNote() {
  return (
    <Alert severity="info" sx={{ mb: 2 }}>
      Online only. Changes take effect on the server immediately and are not saved offline.
    </Alert>
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLeafId(value: string): boolean {
  return UUID.test(value);
}

/** The school (leaf organization) the screen acts for; the server re-checks it. */
export function LeafScopeField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const invalid = value.length > 0 && !isLeafId(value);
  return (
    <TextField
      label="School (organization id)"
      value={value}
      onChange={(event) => onChange(event.target.value.trim())}
      error={invalid}
      helperText={invalid ? "Enter a valid school id." : "Only schools you are authorized for return data."}
      size="small"
      sx={{ minWidth: 360, mb: 2 }}
    />
  );
}
