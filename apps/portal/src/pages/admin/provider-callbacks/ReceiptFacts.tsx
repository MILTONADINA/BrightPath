import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableRow from "@mui/material/TableRow";
import { receiptAge, type CallbackReceipt } from "./provider-callbacks-api";

export function ReceiptFacts({ receipt }: { receipt: CallbackReceipt }) {
  const outcome = Object.keys(receipt.retained_result ?? {}).length
    ? Object.entries(receipt.retained_result)
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(", ")
    : "None recorded";
  const rows: Array<[string, string]> = [
    ["Event state", receipt.state],
    ["Age", receiptAge(receipt.received_at)],
    ["Received", new Date(receipt.received_at).toLocaleString()],
    ["Outcome", outcome],
    ["Provider operation", receipt.provider_operation],
    ["Environment", receipt.environment],
    ["Duplicates acknowledged", String(receipt.duplicate_count)],
    ["Open reconciliations", String(receipt.open_reconciliations)],
    ["Version", String(receipt.version)],
  ];
  return (
    <Table size="small" aria-label="Receipt details">
      <TableBody>
        {rows.map(([label, value]) => (
          <TableRow key={label}>
            <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
              {label}
            </TableCell>
            <TableCell>{value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
