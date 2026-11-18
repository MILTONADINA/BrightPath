import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import Typography from "@mui/material/Typography";
import {
  fetchAssetMaintenance,
  type MaintenanceCompletion,
  type MaintenanceWorkOrder,
} from "@/lib/api/assetStockModel";
import { EmptyState, LoadingRows, QueryError } from "./AssetStockStates";

/** FR-015: money is shown with its currency; a missing figure is Unknown, never 0. */
export function CompletionCost({ cost }: { cost: MaintenanceCompletion["cost"] }) {
  if (cost.amount === null || cost.currency === null) {
    return <span aria-label="Cost unknown">Unknown</span>;
  }
  const text = `${cost.currency} ${cost.amount}`;
  return <span aria-label={`Cost ${text}`}>{text}</span>;
}

function CompletionRow({ c }: { c: MaintenanceCompletion }) {
  const local =
    c.performed_local_date && c.performed_local_time
      ? `${c.performed_local_date} ${c.performed_local_time} (${c.performed_timezone ?? "school time"})`
      : "Unknown school-local time";
  return (
    <Box sx={{ pl: 2, py: 1, borderLeft: 2, borderColor: c.superseded_by_completion_id ? "divider" : "success.main" }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
        <Chip
          size="small"
          label={c.supersedes_completion_id ? "Correction" : "Inspected completion"}
          color={c.superseded_by_completion_id ? "default" : "success"}
        />
        {c.superseded_by_completion_id ? <Chip size="small" variant="outlined" label="Superseded" /> : null}
        <Typography variant="body2">Version {c.work_order_version}</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary">
        Performed {local}. Cost: <CompletionCost cost={c.cost} /> (finance ref {c.finance_ref})
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Inspection {c.inspection_ref}; next due: {c.next_due_rule}
      </Typography>
      {c.findings ? <Typography variant="body2">{c.findings}</Typography> : null}
    </Box>
  );
}

function WorkOrderItem({ order }: { order: MaintenanceWorkOrder }) {
  const open = order.status !== "completed" && order.status !== "cancelled";
  return (
    <ListItem divider sx={{ display: "block" }}>
      <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 1 }}>
        <Typography variant="subtitle2">{order.title}</Typography>
        <Chip size="small" label={order.status.replace(/_/g, " ")} color={open ? "warning" : "default"} />
      </Box>
      {order.completions.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No accepted inspection yet; the asset stays out of service until one is recorded.
        </Typography>
      ) : (
        order.completions.map((c) => <CompletionRow key={c.id} c={c} />)
      )}
    </ListItem>
  );
}

/**
 * Maintenance chain for one asset (GET /assets/:id/maintenance, FR-006/US-59.3).
 * Each work order lists its completion chain oldest first; a correction is a
 * new record that supersedes an earlier one, which stays visible. States:
 * loading, empty, error with retry and denied (by backend error code).
 */
export function MaintenanceTab({ assetId }: { assetId: string }) {
  const query = useInfiniteQuery({
    queryKey: ["asset-maintenance", assetId],
    queryFn: ({ pageParam }) =>
      fetchAssetMaintenance(assetId, { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const orders = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const chainsComplete = query.data?.pages.every((p) => p.chains_complete) ?? true;

  if (query.isPending) return <LoadingRows label="Loading maintenance history" />;
  if (query.isError) {
    return <QueryError error={query.error} onRetry={() => void query.refetch()} what="the maintenance history" />;
  }
  return (
    <Box>
      {!chainsComplete ? (
        <Alert severity="info" sx={{ mb: 2 }} role="note">
          Some long correction chains are shortened here; open the work order for its full history.
        </Alert>
      ) : null}
      {orders.length === 0 ? (
        <EmptyState message="No work orders recorded for this asset" />
      ) : (
        <List aria-label="Maintenance work orders" dense>
          {orders.map((o) => (
            <WorkOrderItem key={o.id} order={o} />
          ))}
        </List>
      )}
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          Load more
        </Button>
      ) : null}
    </Box>
  );
}
