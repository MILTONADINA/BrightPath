/**
 * US-58.1 stock advisories (FR-009): read-only list of threshold crossings
 * from `GET /assets/stores/advisories`. An advisory never places an order or
 * creates a charge; this panel has no ordering action at all.
 */
import { useInfiniteQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { asjErrorMessage, fetchAsjAdvisories, formatAsjQuantity, isAsjDisabled } from "@/lib/api/asset-journeys";

interface Props { organizationId: string }

export const ADVISORY_NOTICE = "Advisory only, no order placed. Nothing was ordered or charged.";

export default function AdvisoriesPanel({ organizationId }: Props) {
  const query = useInfiniteQuery({
    queryKey: ["asset-journeys", "advisories", organizationId],
    queryFn: ({ pageParam }) => fetchAsjAdvisories({ organizationId, limit: 25, cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : undefined),
    enabled: Boolean(organizationId),
  });

  if (query.isLoading) {
    return (
      <Stack spacing={1} aria-busy="true" aria-label="Loading stock advisories">
        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rectangular" height={40} />)}
      </Stack>
    );
  }
  if (query.isError) {
    if (isAsjDisabled(query.error)) {
      return <Alert severity="info">Stock advisories are not enabled for your school.</Alert>;
    }
    return (
      <Alert severity="error" action={<Button color="inherit" onClick={() => { void query.refetch(); }}>Retry</Button>}>
        Stock advisories could not load. {asjErrorMessage(query.error)}
      </Alert>
    );
  }

  const rows = query.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Stack spacing={2}>
      <Alert severity="info" icon={false}>{ADVISORY_NOTICE}</Alert>
      {rows.length === 0 ? (
        <Typography color="text.secondary">No stock item has crossed its replenishment threshold.</Typography>
      ) : (
        <Table size="small" aria-label="Stock advisories">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Stock item</TableCell>
              <TableCell scope="col">Observed</TableCell>
              <TableCell scope="col">Threshold</TableCell>
              <TableCell scope="col">Source version</TableCell>
              <TableCell scope="col">Raised</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell sx={{ overflowWrap: "anywhere" }}>{a.item_id}</TableCell>
                <TableCell>{formatAsjQuantity(a.observed, a.unit)}</TableCell>
                <TableCell>{formatAsjQuantity(a.threshold, a.unit)}</TableCell>
                <TableCell sx={{ overflowWrap: "anywhere" }}>{a.source_version}</TableCell>
                <TableCell>{a.created_at ? new Date(a.created_at).toLocaleString() : "Not recorded"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {query.hasNextPage && (
        <Button onClick={() => { void query.fetchNextPage(); }} disabled={query.isFetchingNextPage} sx={{ alignSelf: "flex-start" }}>
          {query.isFetchingNextPage ? "Loading…" : "Load more advisories"}
        </Button>
      )}
    </Stack>
  );
}
