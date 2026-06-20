import Box from "@mui/material/Box";
import { RefundsManager } from "@/components/payments/RefundsManager";

export default function RefundsPage() {
  return (
    <Box sx={{ maxWidth: "lg", mx: "auto", px: 2, py: 3 }}>
      <RefundsManager />
    </Box>
  );
}
