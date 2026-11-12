import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import type { StockBalance } from "@/lib/api/assetStockModel";
import { Quantity } from "./AssetStockStates";

const FIGURES: { key: keyof Omit<StockBalance, "item_id" | "unit">; label: string }[] = [
  { key: "on_hand", label: "On hand" },
  { key: "available", label: "Available" },
  { key: "committed", label: "Committed (held)" },
  { key: "in_transit", label: "In transit" },
  { key: "quarantined", label: "Quarantined" },
];

/**
 * Derived balance (GET /assets/stores/items/:id/balance). Every figure carries
 * the item's one unit and is read with it by screen readers. The figures are
 * projections of the ledger and are never edited here.
 */
export function StockBalanceCard({ balance }: { balance: StockBalance }) {
  return (
    <Card variant="outlined" sx={{ mb: 2 }}>
      <CardContent>
        <Typography variant="h6" component="h2" gutterBottom>
          Balance
        </Typography>
        <Box
          component="dl"
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" },
            gap: 2,
            m: 0,
          }}
        >
          {FIGURES.map((f) => (
            <Box key={f.key}>
              <Typography component="dt" variant="body2" color="text.secondary">
                {f.label}
              </Typography>
              <Typography component="dd" variant="h6" sx={{ m: 0 }}>
                <Quantity value={balance[f.key]} unit={balance.unit} />
              </Typography>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
