/**
 * Feature 80 posture view, US-80.2: secret inventory rows with owner and last
 * rotated. The row shape mirrors the `secret_inventory` control-plane table
 * (name, purpose, environment, owner, last_rotated_at, fingerprint_prefix);
 * there is deliberately no value field, and the view renders at most a
 * 12-character fingerprint prefix.
 *
 * The backend exposes no operator read for these rows yet (open question
 * O-80-PORTAL-1), so the page passes `rows={null}` and the panel renders an
 * explicit "unavailable, treat as unverified" state: deny by default, never a
 * hard-coded or client-side inventory.
 */
import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { COPY, fingerprintPrefix, formatDate } from './security-posture-model';
import { Mono, StatusChip } from './SecurityPostureParts';

/** One inventory row as the operator sees it. No secret value field exists. */
export interface SecretInventoryRow {
  name: string;
  purpose: string;
  environment: string;
  owner: string;
  last_rotated_at: string | null;
  fingerprint_prefix: string | null;
}

/** Projects any row-like object onto the allowlisted display fields only. */
export function toInventoryRow(source: Record<string, unknown>): SecretInventoryRow {
  const text = (key: string): string => (typeof source[key] === 'string' ? (source[key] as string) : '');
  const optional = (key: string): string | null =>
    typeof source[key] === 'string' ? (source[key] as string) : null;
  return {
    name: text('name'),
    purpose: text('purpose'),
    environment: text('environment'),
    owner: text('owner'),
    last_rotated_at: optional('last_rotated_at'),
    fingerprint_prefix: optional('fingerprint_prefix'),
  };
}

export function SecretInventoryPanel({ rows }: { rows: readonly SecretInventoryRow[] | null }) {
  let body;
  if (rows === null) body = <Alert severity="warning">{COPY.inventoryUnavailable}</Alert>;
  else if (rows.length === 0) body = <Alert severity="error">{COPY.inventoryEmpty}</Alert>;
  else
    body = (
      <TableContainer>
        <Table size="small" aria-label={COPY.tables.inventory}>
          <TableHead>
            <TableRow>
              <TableCell scope="col">{COPY.columns.secret}</TableCell>
              <TableCell scope="col">{COPY.columns.purpose}</TableCell>
              <TableCell scope="col">{COPY.columns.environment}</TableCell>
              <TableCell scope="col">{COPY.columns.owner}</TableCell>
              <TableCell scope="col">{COPY.columns.lastRotated}</TableCell>
              <TableCell scope="col">{COPY.columns.fingerprintPrefix}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={`${row.environment}:${row.name}`}>
                <TableCell component="th" scope="row">
                  <Mono>{row.name}</Mono>
                </TableCell>
                <TableCell>{row.purpose}</TableCell>
                <TableCell>{row.environment}</TableCell>
                <TableCell>{row.owner}</TableCell>
                <TableCell>
                  {row.last_rotated_at ? (
                    formatDate(row.last_rotated_at)
                  ) : (
                    <StatusChip tone="warn" label={COPY.neverRecorded} />
                  )}
                </TableCell>
                <TableCell>
                  <Mono>{fingerprintPrefix(row.fingerprint_prefix)}</Mono>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );

  return (
    <Paper component="section" aria-labelledby="posture-inventory-heading" variant="outlined" sx={{ p: 2 }}>
      <Typography id="posture-inventory-heading" component="h2" variant="h6" sx={{ mb: 1 }}>
        {COPY.inventoryTitle}
      </Typography>
      {body}
    </Paper>
  );
}
