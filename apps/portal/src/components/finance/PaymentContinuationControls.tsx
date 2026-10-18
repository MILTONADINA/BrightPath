import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

interface PaymentContinuationControlsProps {
  fetchNextPage: () => unknown;
  hasNextPage?: boolean;
  isFetchingNextPage: boolean;
  loadMoreError: unknown;
  loadButtonLabel?: string;
  loadingButtonLabel?: string;
  restartFromFirstPage?: () => unknown;
  snapshotConflict?: boolean;
}

export function PaymentContinuationControls({
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  loadMoreError,
  loadButtonLabel = "Load older payments",
  loadingButtonLabel = "Loading older payments…",
  restartFromFirstPage,
  snapshotConflict,
}: PaymentContinuationControlsProps) {
  if (snapshotConflict) {
    return (
      <Box
        role="alert"
        sx={{ alignItems: "center", bgcolor: "warning.lighter", borderRadius: 1, color: "warning.dark", display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "space-between", mt: 2, p: 2 }}
      >
        <Box component="span">
          Payments changed while older rows were loading. Restart to avoid showing a mixed snapshot.
        </Box>
        <Button variant="outlined" onClick={() => void restartFromFirstPage?.()}>
          Restart from first page
        </Button>
      </Box>
    );
  }

  if (loadMoreError) {
    return (
      <Box
        role="alert"
        sx={{ alignItems: "center", bgcolor: "error.lighter", borderRadius: 1, color: "error.main", display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "space-between", mt: 2, p: 2 }}
      >
        <Box component="span">
          Could not load older payments. The payments already loaded are still available.
        </Box>
        <Button variant="outlined" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Retrying…" : "Retry loading older payments"}
        </Button>
      </Box>
    );
  }

  if (!hasNextPage) return null;
  return (
    <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
      <Button variant="outlined" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
        {isFetchingNextPage ? loadingButtonLabel : loadButtonLabel}
      </Button>
    </Box>
  );
}
