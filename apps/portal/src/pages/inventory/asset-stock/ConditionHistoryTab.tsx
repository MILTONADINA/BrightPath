import { useMemo, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { appendConditionEvent, CONDITION_STALE, fetchConditionHistory } from "@/lib/api/assetEvidence";
import { errorCode, newIntentId } from "@/lib/api/assetStockModel";
import { DeniedState, EmptyState, LoadingRows, QueryError } from "./AssetStockStates";
import { deniedKind } from "./AssetStockStates.helpers";

function RecordConditionDialog({
  assetId,
  baseVersion,
  onClose,
}: {
  assetId: string;
  baseVersion: number;
  onClose: () => void;
}) {
  const client = useQueryClient();
  // One intent per dialog: a retry of the same submit never appends twice.
  const [intentId] = useState(newIntentId);
  const [condition, setCondition] = useState("");
  const [location, setLocation] = useState("");
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      appendConditionEvent(assetId, {
        intent_id: intentId,
        baseVersion,
        ...(condition.trim() ? { condition: condition.trim() } : {}),
        ...(location.trim() ? { location: location.trim() } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["asset-condition-history", assetId] });
      void client.invalidateQueries({ queryKey: ["asset-detail", assetId] });
      onClose();
    },
  });
  const code = mutation.isError ? errorCode(mutation.error) : null;
  const denied = mutation.isError ? deniedKind(mutation.error) : null;
  const nothing = !condition.trim() && !location.trim();

  return (
    <Dialog open onClose={onClose} aria-labelledby="record-condition-title" fullWidth maxWidth="sm">
      <DialogTitle id="record-condition-title">Record condition or location</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Alert severity="info" variant="outlined">
            This adds version {baseVersion + 1}. Earlier versions are kept and never changed.
          </Alert>
          <TextField
            label="Condition"
            value={condition}
            onChange={(e) => setCondition(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 50 } }}
            helperText="Leave empty to keep the current condition"
          />
          <TextField
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 255 } }}
            helperText="Leave empty to keep the current location"
          />
          <TextField
            label="Reason (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          {code === CONDITION_STALE ? (
            <Alert severity="warning" role="alert">
              This asset changed while you were working. Close this window and reload to see the latest version.
            </Alert>
          ) : denied ? (
            <DeniedState kind={denied} />
          ) : mutation.isError ? (
            <Alert severity="error" role="alert">
              We could not save this change. Check your connection and try again.
            </Alert>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={() => mutation.mutate()}
          disabled={nothing || mutation.isPending || code === CONDITION_STALE}
        >
          Save version
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * Versioned condition and location (GET /assets/:id/condition-history),
 * newest first. A change appends a new version on the version the user saw
 * (POST /assets/:id/condition-events); a stale version is refused, never
 * merged. The asset edit form cannot change condition or location (FR-004).
 */
export function ConditionHistoryTab({ assetId }: { assetId: string }) {
  const [open, setOpen] = useState(false);
  const query = useInfiniteQuery({
    queryKey: ["asset-condition-history", assetId],
    queryFn: ({ pageParam }) =>
      fetchConditionHistory(assetId, { limit: 50, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const versions = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const current = query.data?.pages[0]?.current_version ?? 0;

  if (query.isPending) return <LoadingRows label="Loading condition and location history" />;
  if (query.isError) {
    return (
      <QueryError error={query.error} onRetry={() => void query.refetch()} what="the condition and location history" />
    );
  }
  return (
    <Box>
      <Stack direction="row" sx={{ mb: 2, justifyContent: "space-between", alignItems: "center" }}>
        <Chip size="small" variant="outlined" label={`Current version ${current}`} />
        <Button variant="outlined" onClick={() => setOpen(true)}>
          Record condition or location
        </Button>
      </Stack>
      {versions.length === 0 ? (
        <EmptyState message="No condition or location recorded for this asset" />
      ) : (
        <List aria-label="Condition and location history" dense>
          {versions.map((v) => (
            <ListItem key={v.id} divider>
              <ListItemText
                primary={
                  <Box component="span" sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <Chip
                      size="small"
                      label={v.event_type === "OPENING" ? "Opening" : "Changed"}
                      color={v.event_type === "OPENING" ? "default" : "info"}
                    />
                    <span>Version {v.version_no}</span>
                    <span>Condition: {v.condition ?? "Unknown"}</span>
                    <span>Location: {v.location ?? "Unknown"}</span>
                  </Box>
                }
                secondary={`${v.reason ? `${v.reason} - ` : ""}${new Date(v.created_at).toLocaleString()}`}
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
      {open ? <RecordConditionDialog assetId={assetId} baseVersion={current} onClose={() => setOpen(false)} /> : null}
    </Box>
  );
}
