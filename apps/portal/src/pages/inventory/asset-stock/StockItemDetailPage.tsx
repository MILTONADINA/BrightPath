import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { fetchStockBalance } from "@/lib/api/assetStockModel";
import { LoadingRows, OnlineOnlyBanner, QueryError } from "./AssetStockStates";
import { StockBalanceCard } from "./StockBalanceCard";
import { StockRecordPanel, type StockTabKey } from "./StockRecordTabs";
import { RecordCountDialog } from "./RecordCountDialog";

const TABS: { key: StockTabKey; label: string }[] = [
  { key: "movements", label: "Movements" },
  { key: "reservations", label: "Reservations" },
  { key: "counts", label: "Counts & Variances" },
];

/**
 * Feature 59 US-59.4 stock item detail: the derived balance card with units,
 * then the movement ledger, reservations and counts/variances as separate tabs.
 * "Record count" opens a variance and never edits the balance.
 */
export default function StockItemDetailPage() {
  const { itemId = "" } = useParams<{ itemId: string }>();
  const [tab, setTab] = useState<StockTabKey>("movements");
  const [counting, setCounting] = useState(false);
  const balance = useQuery({
    queryKey: ["stock-balance", itemId],
    queryFn: () => fetchStockBalance(itemId),
    enabled: itemId !== "",
    retry: false,
  });

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Stack direction="row" sx={{ mb: 2, justifyContent: "space-between", alignItems: "center" }}>
        <Typography variant="h4" component="h1">
          Stock item
        </Typography>
        <Button variant="outlined" onClick={() => setCounting(true)} disabled={!balance.data}>
          Record count
        </Button>
      </Stack>
      <OnlineOnlyBanner />
      {balance.isPending ? (
        <LoadingRows rows={2} label="Loading balance" />
      ) : balance.isError ? (
        <QueryError error={balance.error} onRetry={() => void balance.refetch()} what="the balance" />
      ) : (
        <StockBalanceCard balance={balance.data} />
      )}
      <Paper>
        <Tabs
          value={tab}
          onChange={(_, value: StockTabKey) => setTab(value)}
          aria-label="Stock records"
          variant="scrollable"
        >
          {TABS.map((t) => (
            <Tab key={t.key} value={t.key} label={t.label} id={`stock-tab-${t.key}`} aria-controls={`stock-panel-${t.key}`} />
          ))}
        </Tabs>
        <Box role="tabpanel" id={`stock-panel-${tab}`} aria-labelledby={`stock-tab-${tab}`} sx={{ p: 2 }}>
          <StockRecordPanel itemId={itemId} tab={tab} />
        </Box>
      </Paper>
      {counting && balance.data ? (
        <RecordCountDialog itemId={itemId} unit={balance.data.unit} onClose={() => setCounting(false)} />
      ) : null}
    </Box>
  );
}
