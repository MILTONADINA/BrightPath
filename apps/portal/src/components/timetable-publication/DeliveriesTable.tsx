/**
 * Per-recipient delivery states of a published version (FR-006, US-89.3).
 * Each recipient has an independent state; a notification is not publication
 * proof, so nothing here says or implies that a version was published because a
 * notification was sent, nor that a recipient was reached unless acknowledged.
 */
import { useMemo } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import {
  classifyTimetableFailure,
  formatSchoolTime,
  timetableFailureCopy,
  useVersionDeliveries,
} from "@/hooks/useTimetablePublication";
import { deliveryColor, deliveryLabel, shortRef } from "./labels";

export const NOT_PUBLICATION_PROOF = "Notification is not publication proof";

export interface DeliveriesTableProps {
  versionId: string | null;
  versionNo?: number | null;
  timezone: string | null;
}

export function DeliveriesTable({ versionId, versionNo, timezone }: DeliveriesTableProps) {
  const query = useVersionDeliveries(versionId ?? undefined);
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h3">
        Notification deliveries{typeof versionNo === "number" ? ` - version ${versionNo}` : ""}
      </Typography>
      <Alert severity="info" role="note">
        <strong>{NOT_PUBLICATION_PROOF}.</strong> The publication state above is the record.
        Each recipient's delivery is tracked separately; a failed delivery does not undo a
        publication, and a sent notification does not prove one.
      </Alert>

      {!versionId ? (
        <Typography color="text.secondary">
          Choose a published, superseded or withdrawn version to see its deliveries.
        </Typography>
      ) : query.isLoading ? (
        <Stack spacing={1} aria-busy="true" aria-label="Loading deliveries">
          <Skeleton variant="rectangular" height={36} />
          <Skeleton variant="rectangular" height={36} />
        </Stack>
      ) : query.isError ? (
        <Alert severity="error" role="alert"
          action={<Button color="inherit" size="small" onClick={() => void query.refetch()}>Retry</Button>}>
          {timetableFailureCopy(classifyTimetableFailure(query.error))}
        </Alert>
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" role="status">
          No notifications are recorded for this version.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Per-recipient delivery states">
            <TableHead>
              <TableRow>
                <TableCell>Recipient ref</TableCell>
                <TableCell>Delivery state</TableCell>
                <TableCell align="right">Attempts</TableCell>
                <TableCell>Last failure</TableCell>
                <TableCell>Updated</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{shortRef(row.recipient_id)}</TableCell>
                  <TableCell>
                    <Chip size="small" label={deliveryLabel(row.state)} color={deliveryColor(row.state)} />
                  </TableCell>
                  <TableCell align="right">{row.attempt_count}</TableCell>
                  <TableCell>{row.last_failure_code ? "Delivery failed" : "-"}</TableCell>
                  <TableCell>{formatSchoolTime(row.updated_at, timezone)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}
          sx={{ alignSelf: "flex-start" }}>
          {query.isFetchingNextPage ? "Loading..." : "Load more recipients"}
        </Button>
      ) : null}
    </Stack>
  );
}

export default DeliveriesTable;
