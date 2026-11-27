import { useMemo, type ReactNode } from "react";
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
import {
  fetchStockCounts,
  fetchStockMovements,
  fetchStockReservations,
  fetchStockVariances,
  type ItemPage,
  type PageQuery,
  type StockCount,
  type StockMovement,
  type StockReservation,
  type StockVariance,
} from "@/lib/api/assetStockModel";
import { EmptyState, LoadingRows, Quantity, QueryError } from "./AssetStockStates";

export type StockTabKey = "movements" | "reservations" | "counts";

interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "right";
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "-");

const MOVEMENT_COLUMNS: Column<StockMovement>[] = [
  { header: "Type", cell: (m) => m.movement_type.replace(/_/g, " ") },
  { header: "Bucket", cell: (m) => m.bucket.replace(/_/g, " ") },
  { header: "Quantity", align: "right", cell: (m) => <Quantity value={m.quantity} unit={m.unit} /> },
  { header: "Lot / serial / expiry", cell: (m) => [m.lot, m.serial, m.expiry].filter(Boolean).join(" / ") || "-" },
  { header: "From / to", cell: (m) => `${m.source_ref ?? "-"} / ${m.destination_ref ?? "-"}` },
  { header: "Reason", cell: (m) => m.reason },
  { header: "Time", cell: (m) => when(m.occurred_at) },
];
const RESERVATION_COLUMNS: Column<StockReservation>[] = [
  { header: "State", cell: (r) => <Chip size="small" label={r.state} /> },
  { header: "Quantity", align: "right", cell: (r) => <Quantity value={r.quantity} unit={r.unit} /> },
  { header: "Reason", cell: (r) => r.reason },
  { header: "Held at", cell: (r) => when(r.created_at) },
  { header: "Resolved at", cell: (r) => when(r.resolved_at) },
];
const COUNT_COLUMNS: Column<StockCount>[] = [
  { header: "Counted", align: "right", cell: (c) => <Quantity value={c.counted_quantity} unit={c.unit} /> },
  { header: "Ledger at count", align: "right", cell: (c) => <Quantity value={c.expected_on_hand} unit={c.unit} /> },
  { header: "Counted at", cell: (c) => when(c.counted_at) },
];
const VARIANCE_COLUMNS: Column<StockVariance>[] = [
  { header: "Variance", align: "right", cell: (v) => <Quantity value={v.variance_quantity} unit={v.unit} /> },
  {
    header: "Status",
    cell: (v) => (
      <Chip size="small" color={v.corrected ? "success" : "warning"} label={v.corrected ? "Corrected" : "Under investigation"} />
    ),
  },
  { header: "Opened", cell: (v) => when(v.created_at) },
];

function RecordList<T extends { id: string }>({
  itemId,
  kind,
  fetcher,
  columns,
  label,
  empty,
}: {
  itemId: string;
  kind: string;
  fetcher: (itemId: string, q: PageQuery) => Promise<ItemPage<T>>;
  columns: Column<T>[];
  label: string;
  empty: string;
}) {
  const query = useInfiniteQuery({
    queryKey: ["stock-records", kind, itemId],
    queryFn: ({ pageParam }) => fetcher(itemId, { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  if (query.isPending) return <LoadingRows label={`Loading ${label}`} />;
  if (query.isError) return <QueryError error={query.error} onRetry={() => void query.refetch()} what={label} />;
  if (rows.length === 0) return <EmptyState message={empty} />;
  return (
    <Box>
      <TableContainer>
        <Table size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c.header} scope="col" align={c.align}>
                  {c.header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map((c) => (
                  <TableCell key={c.header} align={c.align}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {query.hasNextPage ? (
        <Button sx={{ mt: 1 }} onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          Load more
        </Button>
      ) : null}
    </Box>
  );
}

/** Movements, reservations and counts/variances are separate records and tabs. */
export function StockRecordPanel({ itemId, tab }: { itemId: string; tab: StockTabKey }) {
  if (tab === "movements") {
    return (
      <RecordList itemId={itemId} kind="movements" fetcher={fetchStockMovements} columns={MOVEMENT_COLUMNS} label="movement ledger" empty="No movements recorded" />
    );
  }
  if (tab === "reservations") {
    return (
      <RecordList itemId={itemId} kind="reservations" fetcher={fetchStockReservations} columns={RESERVATION_COLUMNS} label="reservations" empty="No reservations" />
    );
  }
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <RecordList itemId={itemId} kind="counts" fetcher={fetchStockCounts} columns={COUNT_COLUMNS} label="physical counts" empty="No counts recorded" />
      <RecordList itemId={itemId} kind="variances" fetcher={fetchStockVariances} columns={VARIANCE_COLUMNS} label="variances" empty="No variances" />
    </Box>
  );
}
