import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { fetchAssetValuation } from "@/lib/api/assetStockModel";
import { LoadingRows, QueryError, UnknownValuation } from "./AssetStockStates";

const REASON_TEXT: Record<string, string> = {
  UNVERSIONED: "This category has no published policy version.",
  NO_VERSION_IN_FORCE: "No policy version is in force on this date.",
  ACCOUNTING_POLICY_UNAVAILABLE: "No approved accounting policy (method, rate and useful life) exists yet.",
  ACCOUNTING_VERSION_NOT_IN_FORCE: "The linked accounting policy is not in force on this date.",
  ACCOUNTING_METHOD_UNDECIDED: "The depreciation method is not approved yet, so no value is calculated.",
};

function todayLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Valuation on a chosen date (GET /assets/:id/valuation?asOf=). A missing
 * policy shows "Unknown - policy missing" with its reason, never zero; the
 * value is read-only and comes only from the approved policy and sources.
 */
export function ValuationTab({ assetId }: { assetId: string }) {
  const [asOf, setAsOf] = useState(todayLocal());
  const query = useQuery({
    queryKey: ["asset-valuation", assetId, asOf],
    queryFn: () => fetchAssetValuation(assetId, asOf),
    enabled: /^\d{4}-\d{2}-\d{2}$/.test(asOf),
    retry: false,
  });

  return (
    <Box>
      <TextField
        type="date"
        size="small"
        label="Valuation date"
        value={asOf}
        onChange={(e) => setAsOf(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ mb: 2 }}
      />
      {query.isPending ? (
        <LoadingRows rows={2} label="Loading valuation" />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={() => void query.refetch()} what="the valuation" />
      ) : "status" in query.data ? (
        <Box role="status">
          <UnknownValuation />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            {REASON_TEXT[query.data.reason] ?? "No approved policy applies."}
          </Typography>
        </Box>
      ) : (
        <Box>
          <Typography variant="h5" component="p" aria-label={`Carrying value ${query.data.amount} ${query.data.currency}`}>
            {query.data.amount} {query.data.currency}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Policy version {query.data.policyVersion}
          </Typography>
          <List dense aria-label="Valuation sources">
            {query.data.sources.map((s) => (
              <ListItem key={`${s.kind}-${s.ref}`}>
                <ListItemText primary={s.kind} secondary={s.ref} />
              </ListItem>
            ))}
          </List>
        </Box>
      )}
    </Box>
  );
}
