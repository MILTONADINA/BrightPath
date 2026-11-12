/**
 * US-58.5 as-of register. Disposed and missing rows are kept with state
 * chips; a disposed asset is never labelled available; missing source
 * fields are listed per row instead of being shown as zero.
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { RegisterRow, RegisterState } from '@/lib/api/asset-journeys-aftercare';

export const REGISTER_STATE_CHIP: Record<
  RegisterState,
  { label: string; color: 'success' | 'error' | 'warning' | 'default' }
> = {
  ACTIVE: { label: 'In register', color: 'success' },
  DISPOSED: { label: 'Disposed — not available', color: 'default' },
  MISSING: { label: 'Missing', color: 'error' },
  OUT_OF_SERVICE: { label: 'Out of service', color: 'warning' },
};

const FIELD_LABEL: Record<string, string> = {
  purchase_date: 'acquisition date',
  purchase_price: 'cost',
  purchase_currency: 'currency',
};

export function RegisterTable({ rows }: { rows: RegisterRow[] }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label="As-of asset register">
        <TableHead>
          <TableRow>
            <TableCell>Code</TableCell>
            <TableCell>Name</TableCell>
            <TableCell>State</TableCell>
            <TableCell>Condition</TableCell>
            <TableCell align="right">Recorded cost</TableCell>
            <TableCell align="right">Custody version</TableCell>
            <TableCell>Missing source values</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => {
            const chip = REGISTER_STATE_CHIP[r.state] ?? { label: r.state, color: 'default' as const };
            return (
              <TableRow key={r.id} data-testid={`register-row-${r.id}`}>
                <TableCell>{r.assetCode}</TableCell>
                <TableCell>{r.assetName}</TableCell>
                <TableCell>
                  <Chip size="small" label={chip.label} color={chip.color} />
                </TableCell>
                <TableCell>{r.condition ?? '—'}</TableCell>
                <TableCell align="right">
                  {r.purchaseCost ? `${r.purchaseCost.amount} ${r.purchaseCost.currency}` : 'Not recorded'}
                </TableCell>
                <TableCell align="right">{r.custodyVersion}</TableCell>
                <TableCell>
                  {r.missing.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">None</Typography>
                  ) : (
                    r.missing.map((f) => FIELD_LABEL[f] ?? f).join(', ')
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}
