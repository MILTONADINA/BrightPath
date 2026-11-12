import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { networkAuthorityApi } from "./networkAuthorityApi";
import { AuthorityQueryState, OnlineOnlyNote } from "./AuthorityStates";

const NOT_SHOWN = "Not shown: leaves you are not authorized for";

/**
 * FR-009 group network report. The backend returns only leaves the caller is
 * explicitly authorized for; amounts are Decimal strings shown exactly as
 * returned, one line per currency, never totalled across currencies here.
 */
export default function NetworkReportsPage() {
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const after = cursors[cursors.length - 1];
  const query = useQuery({
    queryKey: ["organization", "network-reports", after],
    queryFn: () => networkAuthorityApi.networkReports({ after, limit: 25 }),
    retry: false,
  });
  const page = query.data;

  return (
    <Box component="main" sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Network reports
      </Typography>
      <OnlineOnlyNote />
      <Alert severity="info" sx={{ mb: 2 }}>
        {page?.not_shown ?? NOT_SHOWN}
      </Alert>
      <AuthorityQueryState
        isLoading={query.isLoading}
        error={query.error}
        isEmpty={!!page && page.data.length === 0}
        emptyText="No schools to show. A school appears here only after you are granted report access for it."
      />
      {page && page.data.length > 0 && (
        <TableContainer component={Paper}>
          <Table size="small" aria-label="Network report by school and currency">
            <TableHead>
              <TableRow>
                <TableCell>School</TableCell>
                <TableCell>Currency</TableCell>
                <TableCell>Invoice status</TableCell>
                <TableCell align="right">Invoices</TableCell>
                <TableCell align="right">Total</TableCell>
                <TableCell align="right">Paid</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {page.data.flatMap((leaf) =>
                leaf.lines.length === 0
                  ? [
                      <TableRow key={leaf.organization_id}>
                        <TableCell>{leaf.name}</TableCell>
                        <TableCell colSpan={5}>No invoices</TableCell>
                      </TableRow>,
                    ]
                  : leaf.lines.map((line) => (
                      <TableRow key={`${leaf.organization_id}-${line.currency ?? "none"}-${line.status}`}>
                        <TableCell>{leaf.name}</TableCell>
                        <TableCell>{line.currency ?? "No currency recorded"}</TableCell>
                        <TableCell>{line.status}</TableCell>
                        <TableCell align="right">{line.invoice_count}</TableCell>
                        <TableCell align="right">{line.total_amount}</TableCell>
                        <TableCell align="right">{line.amount_paid}</TableCell>
                      </TableRow>
                    )),
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
        <Button disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))}>
          Previous
        </Button>
        <Button
          disabled={!page?.meta.hasMore || !page.meta.nextCursor}
          onClick={() => page?.meta.nextCursor && setCursors((c) => [...c, page.meta.nextCursor as string])}
        >
          Next
        </Button>
      </Box>
    </Box>
  );
}
