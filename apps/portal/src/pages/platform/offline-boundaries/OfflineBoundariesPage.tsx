/**
 * Feature 27 (J166): platform operators publish and withdraw offline versions.
 * The operation is chosen from the server's closed list; the backend is the
 * authority for who may do it.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import {
  listOfflineOperations,
  listOfflineVersions,
  loadFailureText,
  publishOfflineVersion,
  withdrawOfflineVersion,
  type OfflineVersion,
} from "./offlineBoundariesApi";
import { PublishForm } from "./PublishForm";
import { VersionList } from "./VersionList";
import { WithdrawDialog } from "./WithdrawDialog";

const KEY = ["platform", "offline-boundaries"] as const;

export default function OfflineBoundariesPage() {
  const queryClient = useQueryClient();
  const [cursors, setCursors] = useState<string[]>([]);
  const [withdrawing, setWithdrawing] = useState<OfflineVersion | null>(null);
  const cursor = cursors[cursors.length - 1];

  const options = useQuery({ queryKey: [...KEY, "options"], queryFn: listOfflineOperations, retry: false });
  const versions = useQuery({
    queryKey: [...KEY, "versions", cursor ?? null],
    queryFn: () => listOfflineVersions(cursor),
    retry: false,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const publish = useMutation({ mutationFn: publishOfflineVersion, onSettled: refresh });
  const withdraw = useMutation({
    mutationFn: withdrawOfflineVersion,
    onSettled: () => {
      setWithdrawing(null);
      return refresh();
    },
  });

  const failure = versions.error ?? options.error;
  if (failure) {
    return (
      <Alert
        severity="error"
        action={
          <Button sx={{ minHeight: 48 }} onClick={() => void refresh()}>
            Retry
          </Button>
        }
      >
        {loadFailureText(failure)}
      </Alert>
    );
  }
  if (!versions.data || !options.data) {
    return (
      <Box role="status" aria-label="Loading offline versions" sx={{ textAlign: "center", paddingBlock: 8 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  const next = versions.data.next_cursor;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3, paddingInline: { xs: 1, md: 2 } }}>
      <Box component="header">
        <Typography variant="h4" component="h1">
          Offline versions
        </Typography>
        <Typography color="text.secondary">
          Nothing works offline unless a published version names it. Money, permission, publication and erasure
          operations can never be named.
        </Typography>
      </Box>
      {(publish.isError || withdraw.isError) && (
        <Alert severity="error">The change was not saved. Try again.</Alert>
      )}
      <PublishForm operations={options.data} busy={publish.isPending} onPublish={(id) => publish.mutate(id)} />
      <VersionList versions={versions.data.items} operations={options.data} onWithdraw={setWithdrawing} />
      <Box sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
        <Button sx={{ minHeight: 48 }} disabled={cursors.length === 0} onClick={() => setCursors([])}>
          First page
        </Button>
        <Button sx={{ minHeight: 48 }} disabled={!next} onClick={() => next && setCursors((c) => [...c, next])}>
          Next page
        </Button>
      </Box>
      <WithdrawDialog
        open={withdrawing !== null}
        busy={withdraw.isPending}
        onCancel={() => setWithdrawing(null)}
        onConfirm={() => withdrawing && withdraw.mutate(withdrawing.id)}
      />
    </Box>
  );
}
