import Box from "@mui/material/Box";
import { RefundRequestForm } from "@/components/payments/RefundRequestForm";
import { RefundsManager } from "@/components/payments/RefundsManager";

export default function RefundsPage() {
  return (
    <Box sx={{ maxWidth: "lg", mx: "auto", px: 2, py: 3 }}>
      <RefundRequestForm />
      <RefundsManager />
    </Box>
  );
}
