import Box from "@mui/material/Box";
import { PaymentReversalApprovals } from "@/components/finance/PaymentReversalApprovals";

export default function PaymentReversalApprovalsPage() {
  return (
    <Box sx={{ maxWidth: "lg", mx: "auto", px: 2, py: 3 }}>
      <PaymentReversalApprovals />
    </Box>
  );
}
