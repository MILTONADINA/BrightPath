import { PaymentHistoryView } from '@/components/finance/PaymentHistoryView';
import Box from "@mui/material/Box";

export default function PaymentHistoryPage() {
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <PaymentHistoryView />
    </Box>
  );
}
