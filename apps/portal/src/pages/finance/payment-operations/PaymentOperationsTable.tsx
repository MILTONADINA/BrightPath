import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import {
  OPERATION_TYPE_LABELS,
  isUnknownOutcome,
  type PaymentOperation,
} from "./payment-operations-api";
import { formatOperationAmount } from "./payment-operations-money";
import { PaymentOperationStateChip } from "./PaymentOperationStateChip";

/**
 * Read-only operation rows. Release 1 admits no provider operation, so no row
 * carries a retry, approve, reconcile or initiation control. An unknown
 * outcome says "Checking with the provider" in place of any retry
 * (INV-TRUTH-015); amounts are never totalled (one currency per row).
 */
function NextStep({ operation }: { operation: PaymentOperation }) {
  if (isUnknownOutcome(operation.state)) {
    return (
      <Box
        sx={{ display: "flex", alignItems: "center", gap: 0.75 }}
        data-testid={`payment-operation-checking-${operation.id}`}
      >
        <HelpOutlineIcon fontSize="small" aria-hidden />
        <Typography variant="body2">Checking with the provider</Typography>
      </Box>
    );
  }
  return (
    <Typography variant="body2" color="text.secondary">
      No action available
    </Typography>
  );
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString();
}

export function PaymentOperationsTable({ items }: { items: PaymentOperation[] }) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Payment operations">
        <TableHead>
          <TableRow>
            <TableCell>Operation</TableCell>
            <TableCell>Amount</TableCell>
            <TableCell>State</TableCell>
            <TableCell>Next step</TableCell>
            <TableCell>Last updated</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {items.map((operation) => (
            <TableRow key={operation.id} data-testid={`payment-operation-row-${operation.id}`}>
              <TableCell>
                <Typography variant="body2" sx={{ fontWeight: 500 }}>
                  {OPERATION_TYPE_LABELS[operation.operation]}
                </Typography>
              </TableCell>
              <TableCell sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                {formatOperationAmount(operation.amount_minor, operation.currency)}
              </TableCell>
              <TableCell>
                <PaymentOperationStateChip state={operation.state} />
              </TableCell>
              <TableCell>
                <NextStep operation={operation} />
              </TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{formatTimestamp(operation.updated_at)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
