import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { fetchAcquisitions, type AcquisitionRecord } from "@/lib/api/assetEvidence";
import { EmptyState, LoadingRows, QueryError } from "./AssetStockStates";

/** Exact money with its own currency; a missing currency is "unknown", never assumed. */
function Money({ amount, currency }: AcquisitionRecord["purchase"]) {
  if (amount === null) return <Typography variant="body2" color="text.secondary">Not recorded</Typography>;
  const text = currency ? `${amount} ${currency}` : `${amount} (currency unknown)`;
  return <span aria-label={text}>{text}</span>;
}

/**
 * Evidence references: an asset's append-only acquisition records
 * (GET /assets/:id/acquisitions). Evidence is a private file referenced by id
 * (FR-005); the portal shows the id only and never a link, because the file
 * lifecycle is disabled until OWNER-FILE-001 ships it.
 */
export function EvidenceTab({ assetId }: { assetId: string }) {
  const query = useInfiniteQuery({
    queryKey: ["asset-acquisitions", assetId],
    queryFn: ({ pageParam }) =>
      fetchAcquisitions(assetId, { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  if (query.isPending) return <LoadingRows label="Loading acquisition records" />;
  if (query.isError) {
    return <QueryError error={query.error} onRetry={() => void query.refetch()} what="the acquisition records" />;
  }
  if (rows.length === 0) return <EmptyState message="No acquisition records for this asset" />;
  return (
    <Box>
      <TableContainer>
        <Table size="small" aria-label="Acquisition records">
          <TableHead>
            <TableRow>
              <TableCell>Acquired</TableCell>
              <TableCell>Reference</TableCell>
              <TableCell>Supplier</TableCell>
              <TableCell align="right">Purchase money</TableCell>
              <TableCell>Warranty until</TableCell>
              <TableCell>Evidence</TableCell>
              <TableCell>Source</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.acquired_on ?? "Unknown"}</TableCell>
                <TableCell>{r.acquisition_ref ?? "-"}</TableCell>
                <TableCell>{r.supplier ?? "-"}</TableCell>
                <TableCell align="right">
                  <Money amount={r.purchase.amount} currency={r.purchase.currency} />
                </TableCell>
                <TableCell>{r.warranty_expiry ?? "-"}</TableCell>
                <TableCell>
                  {r.evidence ? (
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`Private file ${r.evidence.file_id.slice(0, 8)}`}
                      aria-label={`Private evidence file ${r.evidence.file_id}`}
                      title={r.evidence.file_id}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      None attached
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={r.source === "BACKFILL" ? "Migrated" : "Registration"}
                    color={r.source === "BACKFILL" ? "default" : "info"}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
        Evidence files are private and shown by reference only. Amounts are never converted between currencies.
      </Typography>
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          Load more
        </Button>
      ) : null}
    </Box>
  );
}
