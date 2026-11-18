import { useMemo } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Typography from "@mui/material/Typography";
import { fetchCustodyHistory } from "@/lib/api/assetStockModel";
import { EmptyState, LoadingRows, QueryError } from "./AssetStockStates";

/**
 * Append-only custody timeline (GET /assets/:id/custody-history). Each handover
 * shows a RELEASED leg at the source school and a RECEIVED leg at the
 * destination. The legal owner comes from ownership transactions, so it is
 * shown separately and never inferred from who holds the asset.
 */
export function CustodyTab({ assetId }: { assetId: string }) {
  const query = useInfiniteQuery({
    queryKey: ["asset-custody-history", assetId],
    queryFn: ({ pageParam }) =>
      fetchCustodyHistory(assetId, { limit: 50, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const events = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const owner = query.data?.pages[0]?.legal_owner_organization_id ?? null;

  if (query.isPending) return <LoadingRows label="Loading custody history" />;
  if (query.isError) {
    return <QueryError error={query.error} onRetry={() => void query.refetch()} what="the custody history" />;
  }
  return (
    <Box>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Legal owner:{" "}
        <strong>{owner ? owner.slice(0, 8) : "Unknown"}</strong>
        <Typography component="span" variant="body2" color="text.secondary">
          {" "}
          (changes only through an approved ownership transfer)
        </Typography>
      </Typography>
      {events.length === 0 ? (
        <EmptyState message="No custody handovers recorded for this asset" />
      ) : (
        <List aria-label="Custody timeline" dense>
          {events.map((e) => (
            <ListItem key={e.id} divider>
              <ListItemText
                primary={
                  <Box component="span" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                    <Chip
                      size="small"
                      label={e.event_type === "RELEASED" ? "Released" : "Received"}
                      color={e.event_type === "RECEIVED" ? "success" : "default"}
                    />
                    <span>Version {e.version_no}</span>
                  </Box>
                }
                secondary={`School ${e.organization_id.slice(0, 8)} - ${new Date(e.created_at).toLocaleString()}`}
              />
            </ListItem>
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
